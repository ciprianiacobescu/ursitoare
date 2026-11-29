// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import type { CollectionTag, ScalarTag } from "yaml";

import { SECRET_FILES } from "../../../src/cli/init-secrets.ts";
import { FAKE_HOSTS, createTestCa, issueServerCertificate } from "./tls.ts";

const REPO_ROOT = resolve(import.meta.dirname, "..", "..", "..");

export const STACK_PROJECT: string = "ursitoare-e2e";

export const STACK_DIR: string = ".stack-e2e";

export const STACK_OUT: string = ".stack-out";

export const STACK_CONTROL_PORT: number = 39181;

export const RESERVED_HOST_PORTS: readonly number[] = [8080, 8180, 39080, 39081];

export const STACK_STATE_FILES: readonly string[] = [
  ".env",
  "secrets/",
  "users.json",
  "clients.json",
  "ca/ca.pem",
  "tls/cert.pem",
  "tls/key.pem",
];

const OVERLAY_PATH = "deploy/compose.e2e.yaml";
const ENGINE_E2E_IMAGE = "ursitoare/ursitoare:e2e";
const CA_DIR = "/etc/ursitoare-test-ca";
const CANARY_HOST = "loopback-canary.fake.test";
const REQUIRED_SERVICES: readonly string[] = [
  "ursitoare",
  "owner-job",
  "keycloak",
  "mintkey-proxy",
  "fakes",
  "runner",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function scalarTag(name: string): ScalarTag {
  return { tag: name, resolve: (value: string) => ({ [name]: parse(value) }) };
}

function collectionTag(name: string, collection: "map" | "seq"): CollectionTag {
  return { tag: name, collection, resolve: (node) => ({ [name]: node.toJSON() }) };
}

export function readOverlay(path?: string): unknown {
  const text = readFileSync(join(REPO_ROOT, path ?? OVERLAY_PATH), "utf8");
  const customTags = [
    scalarTag("!reset"),
    scalarTag("!override"),
    collectionTag("!reset", "seq"),
    collectionTag("!reset", "map"),
    collectionTag("!override", "seq"),
    collectionTag("!override", "map"),
  ];
  return parse(text, { customTags }) as unknown;
}

function mergeValue(base: unknown, overlay: unknown): unknown {
  if (isRecord(overlay) && Object.keys(overlay).length === 1) {
    if ("!override" in overlay) return overlay["!override"];
  }
  if (Array.isArray(base) && Array.isArray(overlay)) return [...base, ...overlay];
  if (isRecord(base) && isRecord(overlay)) {
    const removed = new Set<string>();
    const out: Record<string, unknown> = { ...base };
    for (const [key, value] of Object.entries(overlay)) {
      if (isRecord(value) && Object.keys(value).length === 1 && "!reset" in value) {
        removed.add(key);
      } else if (key in out) {
        out[key] = mergeValue(out[key], value);
      } else {
        out[key] = mergeValue(undefined, value);
      }
    }
    return Object.fromEntries(Object.entries(out).filter(([key]) => !removed.has(key)));
  }
  return overlay;
}

export function mergeCompose(base: unknown, overlay: unknown): unknown {
  const merged = mergeValue(base, overlay);
  return isRecord(merged) ? { ...merged, name: STACK_PROJECT } : { name: STACK_PROJECT };
}

function namesOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((entry) => String(entry));
  if (isRecord(value)) return Object.keys(value);
  return [];
}

function envValue(service: Record<string, unknown>, key: string): string | undefined {
  const environment = service.environment;
  if (isRecord(environment)) {
    const value = environment[key];
    return typeof value === "string" ? value : undefined;
  }
  if (Array.isArray(environment)) {
    for (const entry of environment) {
      if (typeof entry === "string" && entry.startsWith(`${key}=`)) return entry.slice(key.length + 1);
    }
  }
  return undefined;
}

function hasHost(extraHosts: unknown, host: string): boolean {
  if (isRecord(extraHosts)) return host in extraHosts;
  if (Array.isArray(extraHosts)) {
    return extraHosts.some(
      (entry) => typeof entry === "string" && (entry.startsWith(`${host}:`) || entry.startsWith(`${host}=`)),
    );
  }
  return false;
}

function publishes(service: Record<string, unknown>): boolean {
  const ports = service.ports;
  if (Array.isArray(ports)) return ports.length > 0;
  if (isRecord(ports)) return Object.keys(ports).length > 0;
  return ports !== undefined && ports !== null;
}

export function overlayProblems(config: unknown): string[] {
  const problems: string[] = [];
  const doc = isRecord(config) ? config : {};
  if (doc.name !== STACK_PROJECT) problems.push("name: project is not ursitoare-e2e");

  const services = isRecord(doc.services) ? doc.services : {};
  const service = (name: string): Record<string, unknown> | undefined => {
    const found = services[name];
    return isRecord(found) ? found : undefined;
  };
  for (const name of REQUIRED_SERVICES) {
    if (service(name) === undefined) problems.push(`services: missing ${name}`);
  }
  for (const [name, entry] of Object.entries(services)) {
    if (isRecord(entry) && publishes(entry)) problems.push(`${name}: publishes a port`);
  }

  const runner = service("runner");
  if (runner !== undefined) {
    if (envValue(runner, "E2E_PROFILE") !== "stack") problems.push("runner: E2E_PROFILE is not stack");
    if (!Array.isArray(runner.profiles) || !runner.profiles.includes("runner")) {
      problems.push("runner: profile runner is missing");
    }
  }

  const fakes = service("fakes");
  if (fakes !== undefined) {
    const networks = isRecord(fakes.networks) ? fakes.networks : {};
    const egress = networks.egress;
    const aliases = isRecord(egress) && Array.isArray(egress.aliases) ? egress.aliases : [];
    for (const host of ["tools.fake.test", "mcp.fake.test", "echo.fake.test"]) {
      if (!aliases.includes(host)) problems.push(`fakes: alias ${host} is missing on egress`);
    }
  }

  const proxy = service("mintkey-proxy");
  if (proxy !== undefined) {
    const networks = namesOf(proxy.networks).sort();
    if (networks.length !== 2 || networks[0] !== "egress" || networks[1] !== "mintkey") {
      problems.push("mintkey-proxy: networks are not exactly mintkey and egress");
    }
    if (envValue(proxy, "SSL_CERT_DIR") !== CA_DIR) {
      problems.push(`mintkey-proxy: SSL_CERT_DIR is not ${CA_DIR}`);
    }
    if (!hasHost(proxy.extra_hosts, CANARY_HOST)) {
      problems.push(`mintkey-proxy: extra_hosts lacks ${CANARY_HOST}`);
    }
  }

  for (const name of ["ursitoare", "owner-job"]) {
    const entry = service(name);
    if (entry !== undefined && entry.image !== ENGINE_E2E_IMAGE) {
      problems.push(`${name}: image is not ${ENGINE_E2E_IMAGE}`);
    }
  }

  const ownerJob = service("owner-job");
  if (ownerJob !== undefined) {
    if (envValue(ownerJob, "OWNER_JOB_TENANT_NAME") !== "E2E tenant") {
      problems.push("owner-job: OWNER_JOB_TENANT_NAME is not E2E tenant");
    }
    if (envValue(ownerJob, "OWNER_JOB_ORGANIZATION") !== "org-a") {
      problems.push("owner-job: OWNER_JOB_ORGANIZATION is not org-a");
    }
  }

  const secrets = isRecord(doc.secrets) ? doc.secrets : {};
  for (const { name } of SECRET_FILES) {
    const entry = secrets[name];
    const file = isRecord(entry) ? entry.file : undefined;
    const wanted = `.stack-e2e/secrets/${name}`;
    if (typeof file !== "string" || (file !== wanted && !file.endsWith(`/${wanted}`))) {
      problems.push(`secrets: ${name} does not read ${wanted}`);
    }
  }
  return problems;
}

export function stateProblems(
  present: readonly string[],
  volumes: readonly string[],
): { firstRun: boolean; lost: string[] } {
  if (present.length === 0 && volumes.length === 0) {
    return { firstRun: true, lost: [] };
  }
  const lost = STACK_STATE_FILES.filter((file) => !present.includes(file));
  return { firstRun: false, lost };
}

export function scriptProblems(_script: string, _steps: Readonly<Record<string, string>>): string[] {
  throw new Error("not implemented");
}

export interface OverlayUser {
  username: string;
  password: string;
  displayName: string;
  tenantName: string;
  organization: "org-a" | "org-b";
  groups: readonly string[];
  capabilities: readonly string[];
}

export const OVERLAY_USERS: readonly Omit<OverlayUser, "password">[] = [
  {
    username: "alice",
    displayName: "Alice Example",
    tenantName: "E2E tenant",
    organization: "org-a",
    groups: ["ursitoare-authors", "team-finance"],
    capabilities: ["test_flow"],
  },
  {
    username: "bob",
    displayName: "Bob Example",
    tenantName: "E2E tenant",
    organization: "org-a",
    groups: ["ursitoare-approvers", "team-finance"],
    capabilities: ["read_registry"],
  },
  {
    username: "carol",
    displayName: "Carol Example",
    tenantName: "E2E tenant",
    organization: "org-a",
    groups: ["ursitoare-admins"],
    capabilities: ["manage_users_roles"],
  },
  {
    username: "mallory",
    displayName: "Mallory Example",
    tenantName: "Tenant B",
    organization: "org-b",
    groups: ["ursitoare-authors"],
    capabilities: ["test_flow"],
  },
];

function readStateFile(dir: string, name: string): unknown {
  const path = join(dir, name);
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    throw new Error(`cannot read ${name}`);
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error(`${name} is not JSON`);
  }
}

function requireString(record: Record<string, unknown>, key: string, file: string): string {
  const value = record[key];
  if (typeof value !== "string") throw new Error(`${file} has a bad ${key}`);
  return value;
}

function requireStringList(record: Record<string, unknown>, key: string, file: string): readonly string[] {
  const value = record[key];
  if (!Array.isArray(value) || !value.every((entry) => typeof entry === "string")) {
    throw new Error(`${file} has a bad ${key}`);
  }
  return value as string[];
}

function parseUser(value: unknown, key: string): OverlayUser {
  const file = "users.json";
  if (!isRecord(value)) throw new Error(`${file} entry ${key} is not an object`);
  const organization = value.organization;
  if (organization !== "org-a" && organization !== "org-b") {
    throw new Error(`${file} entry ${key} has a bad organization`);
  }
  return {
    username: requireString(value, "username", file),
    password: requireString(value, "password", file),
    displayName: requireString(value, "displayName", file),
    tenantName: requireString(value, "tenantName", file),
    organization,
    groups: requireStringList(value, "groups", file),
    capabilities: requireStringList(value, "capabilities", file),
  };
}

export function readUsers(dir: string): Readonly<Record<string, OverlayUser>> {
  const raw = readStateFile(dir, "users.json");
  if (!isRecord(raw)) throw new Error("users.json is not an object");
  const users: Record<string, OverlayUser> = {};
  for (const [key, value] of Object.entries(raw)) {
    users[key] = parseUser(value, key);
  }
  return users;
}

export function readClients(dir: string): Readonly<Record<"e2e-mcp-caller" | "e2e-plain-caller", string>> {
  const raw = readStateFile(dir, "clients.json");
  if (!isRecord(raw)) throw new Error("clients.json is not an object");
  const mcp = raw["e2e-mcp-caller"];
  const plain = raw["e2e-plain-caller"];
  if (typeof mcp !== "string" || typeof plain !== "string") {
    throw new Error("clients.json is missing a client secret");
  }
  return { "e2e-mcp-caller": mcp, "e2e-plain-caller": plain };
}

type PathKind = "missing" | "file" | "directory";

function kindOf(path: string): PathKind {
  try {
    return statSync(path).isDirectory() ? "directory" : "file";
  } catch {
    return "missing";
  }
}

function hexOf(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("hex");
}

export function prepareState(dir: string, random?: (n: number) => Uint8Array, now?: Date): void {
  const usersPath = join(dir, "users.json");
  const clientsPath = join(dir, "clients.json");
  const caDir = join(dir, "ca");
  const tlsDir = join(dir, "tls");
  const caFile = join(caDir, "ca.pem");
  const certFile = join(tlsDir, "cert.pem");
  const keyFile = join(tlsDir, "key.pem");

  for (const path of [usersPath, clientsPath]) {
    if (kindOf(path) !== "missing") throw new Error(`refusing to overwrite ${path}`);
  }
  for (const path of [caDir, tlsDir]) {
    if (kindOf(path) === "file") throw new Error(`refusing to overwrite ${path}`);
  }
  for (const path of [caFile, certFile, keyFile]) {
    if (kindOf(path) !== "missing") throw new Error(`refusing to overwrite ${path}`);
  }

  const draw = random ?? ((n: number): Uint8Array => randomBytes(n));
  const at = now ?? new Date();

  const users: Record<string, OverlayUser> = {};
  for (const spec of OVERLAY_USERS) {
    users[spec.username] = { ...spec, password: hexOf(draw(16)) };
  }
  const clients = {
    "e2e-mcp-caller": hexOf(draw(16)),
    "e2e-plain-caller": hexOf(draw(16)),
  };

  const ca = createTestCa(at);
  const leaf = issueServerCertificate(ca, FAKE_HOSTS, at);

  mkdirSync(caDir, { recursive: true, mode: 0o700 });
  mkdirSync(tlsDir, { recursive: true, mode: 0o700 });
  writeFileSync(usersPath, `${JSON.stringify(users, null, 2)}\n`, { mode: 0o600 });
  writeFileSync(clientsPath, `${JSON.stringify(clients, null, 2)}\n`, { mode: 0o600 });
  writeFileSync(caFile, ca.certPem, { mode: 0o600 });
  writeFileSync(certFile, leaf.certPem, { mode: 0o600 });
  writeFileSync(keyFile, leaf.keyPem, { mode: 0o600 });
}

function flagValue(argv: readonly string[], name: string): string | undefined {
  const index = argv.indexOf(name);
  if (index < 0 || index + 1 >= argv.length) return undefined;
  return argv[index + 1];
}

function csv(value: string | undefined): string[] {
  if (value === undefined || value.length === 0) return [];
  return value.split(",").filter((entry) => entry.length > 0);
}

export function projectMain(
  argv: readonly string[],
  io: { stdin: string; stdout(text: string): void; stderr(text: string): void },
): number {
  const command = argv[0];
  if (command === "state") {
    const state = stateProblems(csv(flagValue(argv, "--present")), csv(flagValue(argv, "--volumes")));
    if (state.firstRun) {
      io.stdout("first-run\n");
      return 0;
    }
    if (state.lost.length === 0) {
      io.stdout("resume\n");
      return 0;
    }
    for (const file of state.lost) io.stdout(`missing ${file}\n`);
    return 2;
  }
  if (command === "prepare") {
    prepareState(flagValue(argv, "--dir") ?? STACK_DIR);
    return 0;
  }
  if (command === "check") {
    let config: unknown;
    try {
      config = JSON.parse(io.stdin) as unknown;
    } catch {
      io.stderr("check: the input is not JSON\n");
      return 1;
    }
    const problems = overlayProblems(config);
    for (const problem of problems) io.stdout(`${problem}\n`);
    return problems.length > 0 ? 1 : 0;
  }
  io.stderr("usage: project.ts state|prepare|check|steps\n");
  return 64;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  process.exitCode = projectMain(argv, {
    stdin: argv[0] === "check" ? readFileSync(0, "utf8") : "",
    stdout: (text: string) => {
      process.stdout.write(text);
    },
    stderr: (text: string) => {
      process.stderr.write(text);
    },
  });
}
