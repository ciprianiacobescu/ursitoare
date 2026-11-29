// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse } from "yaml";
import type { CollectionTag, ScalarTag } from "yaml";

import { SECRET_FILES } from "../../../src/cli/init-secrets.ts";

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
  _present: readonly string[],
  _volumes: readonly string[],
): { firstRun: boolean; lost: string[] } {
  throw new Error("not implemented");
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

export const OVERLAY_USERS: readonly Omit<OverlayUser, "password">[] = [];

export function readUsers(_dir: string): Readonly<Record<string, OverlayUser>> {
  throw new Error("not implemented");
}

export function readClients(_dir: string): Readonly<Record<"e2e-mcp-caller" | "e2e-plain-caller", string>> {
  throw new Error("not implemented");
}

export function prepareState(_dir: string, _random?: (n: number) => Uint8Array, _now?: Date): void {
  throw new Error("not implemented");
}

export function projectMain(
  _argv: readonly string[],
  _io: { stdin: string; stdout(text: string): void; stderr(text: string): void },
): number {
  throw new Error("not implemented");
}
