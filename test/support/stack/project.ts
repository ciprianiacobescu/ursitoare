// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import { randomBytes } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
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
    for (const host of ["tools.fake.test", "mcp.fake.test", "echo.fake.test", "llm.fake.test"]) {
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
  // `docker compose config` drops a top-level secret that no service mounts (keycloak takes its two passwords from
  // the env file), so an absent secret is a problem only when the document has no secrets map or a service mounts it.
  const mounted = (name: string): boolean =>
    Object.values(services).some(
      (entry) =>
        isRecord(entry) &&
        Array.isArray(entry.secrets) &&
        entry.secrets.some((s) => s === name || (isRecord(s) && s.source === name)),
    );
  for (const { name } of SECRET_FILES) {
    const entry = secrets[name];
    if (entry === undefined && isRecord(doc.secrets) && !mounted(name)) continue;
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

const SCRIPT_VARIABLES: readonly string[] = [
  "PROJECT",
  "COMPOSE",
  "RUNNER",
  "RUN_OUT",
  "STATE",
  "STEP_DIR",
  "STATE_FILES",
  "PATH",
  "STACK_RUN",
];
const COMPOSE_LINE =
  'COMPOSE="docker compose -p $PROJECT --project-directory deploy -f deploy/compose.yaml -f deploy/compose.e2e.yaml --env-file $STATE/.env"';
const WIPE_LINE = 'docker compose -p "$PROJECT" down -v';
const PROJECT_LABEL = "label=com.docker.compose.project=$PROJECT";
const DOCKER_WORD = /(?:^|[^\w$./-])docker\s+(\S+)(?:\s+(\S+))?/g;
const DOCKER_COMPOSE = /(?:^|[^\w$./-])docker\s+compose\b/;
const INSPECT_PIPE = /^docker inspect \$\( \$COMPOSE ps -q \) \| (?:\$COMPOSE run --rm -T runner|\$RUNNER)(?:\s|$)/;
const ENV_COMMAND = /(?:^|[;&|(]\s*|\b(?:then|do|else)\s+)(?:env|printenv|tee)(?![\w./=-])/;
const TRACE_COMMAND = /(?:^|[;&|(]\s*)set\s+-[a-z]*x|\bxtrace\b/;
const RM_COMMAND = /(?:^|[\s;&|(])rm(?:\s|$)/;
const PROJECT_FLAGS: readonly string[] = ["-p", "-f", "--project-name", "--file", "--project-directory", "--env-file"];
const UNSET_VARIABLES: readonly string[] = [
  "URSITOARE_HTTP_PORT",
  "KEYCLOAK_HTTP_PORT",
  "COMPOSE_FILE",
  "COMPOSE_PROFILES",
  "COMPOSE_PROJECT_NAME",
];

const S18_PROJECT = "S18 names a compose project";
const S18_ASSIGN = "S18 assigns a script variable";
const S18_SUBCOMMAND = "S18 $COMPOSE subcommand is not run --rm runner, ps, restart or stop";
const S18_ESCAPE = "S18 shell escape (eval, source, exec, xargs, unset, trap)";
const S18_STATE = "S18 reads a state or secret path";

interface ComposeCall {
  named: boolean;
  sub: string | undefined;
  args: string[];
}

function logicalLines(text: string): string[] {
  return text
    .replace(/[ \t]*\\\n[ \t]*/g, " ")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"));
}

function composeCalls(line: string): ComposeCall[] {
  const calls: ComposeCall[] = [];
  for (const match of line.matchAll(/\$COMPOSE(?![\w{])([^|;&)<>]*)/g)) {
    const tokens = (match[1] ?? "")
      .replace(/\s\d+$/, "")
      .split(/\s+/)
      .filter((token) => token !== "");
    let named = false;
    let index = 0;
    while (index < tokens.length && (tokens[index] ?? "").startsWith("-")) {
      const token = tokens[index] ?? "";
      if (token === "--profile") {
        index += 2;
        continue;
      }
      if (PROJECT_FLAGS.some((flag) => token === flag || token.startsWith(`${flag}=`))) named = true;
      index += 1;
    }
    calls.push({ named, sub: tokens[index], args: tokens.slice(index + 1) });
  }
  return calls;
}

function commonProblems(line: string, kind: "script" | "step", wipeAllowed: boolean): string[] {
  const out: string[] = [];
  const isWipe = kind === "script" && wipeAllowed && line === WIPE_LINE;
  const dockerCompose = DOCKER_COMPOSE.test(line);
  if (dockerCompose && !isWipe && !(kind === "script" && line === COMPOSE_LINE)) {
    out.push(`S3 docker compose outside $COMPOSE: ${line}`);
  }
  if (/\bdown\b/.test(line) && (line.includes("$COMPOSE") || dockerCompose) && !isWipe) {
    out.push(`S4 down outside the wipe command: ${line}`);
  }
  for (const match of line.matchAll(DOCKER_WORD)) {
    const sub = match[1] ?? "";
    const arg = match[2] ?? "";
    if (sub === "compose" || sub === "build" || sub === "run") continue;
    if (sub === "volume") {
      if (arg !== "ls") out.push(`S5 docker volume ${arg} is not allowed`);
      else if (!line.includes(PROJECT_LABEL)) out.push("S6 docker volume ls without the project label");
    } else if (sub === "inspect") {
      if (kind === "script") out.push("S5 docker inspect is not allowed");
      else if (!INSPECT_PIPE.test(line)) out.push("S5 docker inspect is not allowed outside a pipe into the runner");
    } else {
      out.push(`S5 docker ${sub} is not allowed`);
    }
  }
  for (const port of RESERVED_HOST_PORTS) {
    if (new RegExp(`(?<!\\d)${port}(?!\\d)`).test(line)) out.push(`S7 names reserved port ${port}`);
  }
  if (ENV_COMMAND.test(line) || TRACE_COMMAND.test(line)) {
    out.push(`S8 prints the environment or traces commands: ${line}`);
  }
  if (RM_COMMAND.test(line)) out.push(`S17 rm is used: ${line}`);
  return out;
}

function stepLineProblem(line: string): string | undefined {
  const assignment = new RegExp(
    `(?:^|[\\s;&|(])(?:export\\s+|declare\\s+(?:-\\w+\\s+)?|readonly\\s+|local\\s+)?(?:${SCRIPT_VARIABLES.join("|")})\\+?=`,
  );
  if (assignment.test(line)) return S18_ASSIGN;
  if (line.includes("docker.sock")) return "S18 names the Docker socket";
  if (/\b(?:ba|da|z|k)?sh\s+-[a-z]*c\b/.test(line)) return "S18 sh -c or bash -c";
  if (
    /(?:^|[;&|(]\s*|\b(?:then|do|else)\s+)(?:eval|source|exec|unset|trap)\b/.test(line) ||
    /(?:^|[;&|(]\s*)\.\s/.test(line) ||
    /\bxargs\b/.test(line)
  ) {
    return S18_ESCAPE;
  }
  if (line.includes("`")) return "S18 backtick substitution";
  if (/\.stack-e2e|\$\{?STATE\b|\bsecrets\//.test(line)) return S18_STATE;
  for (const match of line.matchAll(/\$\(/g)) {
    const after = line.slice((match.index ?? 0) + 2).trimStart();
    if (!/^\$COMPOSE ps(?:\s|\))/.test(after)) return "S18 substitution other than $COMPOSE ps";
  }
  const calls = composeCalls(line);
  if (calls.some((call) => call.named)) return S18_PROJECT;
  for (const call of calls) {
    const { sub, args } = call;
    let allowed = false;
    if (sub === "run") {
      allowed = args[0] === "--rm" && (args[1] === "runner" || (args[1] === "-T" && args[2] === "runner"));
    } else if (sub === "ps") {
      allowed =
        args.length === 0 ||
        (args.length === 1 && args[0] === "-q") ||
        (args.length === 2 && args[0] === "--format" && args[1] === "json");
    } else if (sub === "restart") {
      allowed = args.length === 1 && /^[a-z][a-z0-9-]*$/.test(args[0] ?? "");
    } else if (sub === "stop") {
      allowed = args.length === 0;
    }
    if (!allowed) return S18_SUBCOMMAND;
  }
  if (/(?:^|[^\w$./-])docker\s/.test(line) && !INSPECT_PIPE.test(line)) {
    return "S18 docker outside the inspect pipe into the runner";
  }
  return undefined;
}

function stepProblems(name: string, text: string): string[] {
  const prefix = `step ${name}: `;
  const out: string[] = [];
  if (!/^\d\d-[a-z0-9]+(?:-[a-z0-9]+)*\.sh$/.test(name)) out.push(`${prefix}name is not NN-words.sh`);
  const lines = logicalLines(text);
  if (lines[0] !== "set -euo pipefail") out.push(`${prefix}first command is not set -euo pipefail`);
  for (const line of lines) {
    const common = commonProblems(line, "step", false);
    if (common.length > 0) {
      for (const problem of common) out.push(`${prefix}${problem}`);
      continue;
    }
    const problem = stepLineProblem(line);
    if (problem !== undefined) out.push(`${prefix}${problem}`);
  }
  return out;
}

function functionBody(lines: readonly string[], name: string): string[] | undefined {
  const start = lines.indexOf(`${name}() {`);
  if (start < 0) return undefined;
  const end = lines.indexOf("}", start);
  return lines.slice(start + 1, end < 0 ? lines.length : end);
}

function scriptStructureProblems(lines: readonly string[]): string[] {
  const out: string[] = [];
  const find = (predicate: (line: string) => boolean): number => lines.findIndex(predicate);

  if (lines[0] !== "set -euo pipefail" || lines[1] !== "umask 077") {
    out.push("S1 set -euo pipefail and umask 077 are not the first two commands");
  }
  if (!lines.includes("PROJECT=ursitoare-e2e") || lines.some((l) => l.startsWith("PROJECT=") && l !== "PROJECT=ursitoare-e2e")) {
    out.push("S2 PROJECT is not ursitoare-e2e");
  }

  const configCalls = lines.flatMap((line) =>
    composeCalls(line)
      .filter((call) => call.sub === "config")
      .map(() => line),
  );
  const configOk = /^\$COMPOSE (?:--profile runner )?config --format json \| \$RUNNER node \S*project\.ts check$/;
  if (configCalls.length === 0 || !configCalls.every((line) => configOk.test(line))) {
    out.push("S9 config is not piped straight into the runner");
  }

  const stateIdx = find((l) => /project\.ts state\b/.test(l));
  const trapIdx = find((l) => l === "trap finish EXIT");
  const upIdx = find((l) => l.includes("up -d --wait"));
  if (trapIdx < 0 || stateIdx < 0 || trapIdx < stateIdx || (upIdx >= 0 && trapIdx > upIdx)) {
    out.push("S10 trap is not set between the state check and the build");
  }

  const finish = functionBody(lines, "finish");
  let finishOk = false;
  if (finish !== undefined) {
    const started = finish.indexOf('if [ "$STARTED" = 1 ]; then');
    const steps = finish.findIndex((l) => l.includes("9[0-9]-*.sh"));
    const stop = finish.indexOf("$COMPOSE stop");
    finishOk = started >= 0 && steps > started && stop > steps;
  }
  if (!finishOk) out.push("S11 finish must run the 9N steps, then stop, when STARTED is 1");

  if (upIdx < 1 || lines[upIdx - 1] !== "STARTED=1") out.push("S12 STARTED=1 is not set right before up");

  const loopIdx = find((l) => l.startsWith("for step in") && l.includes("[0-8][0-9]-*.sh"));
  if (loopIdx < 0 || loopIdx < upIdx) out.push("S13 steps below 90 do not run in file-name order");

  const stateFiles = /^STATE_FILES="([^"]*)"$/.exec(lines.find((l) => l.startsWith("STATE_FILES=")) ?? "");
  if (stateFiles?.[1] !== STACK_STATE_FILES.join(" ")) out.push("S14 STATE_FILES differs from STACK_STATE_FILES");

  const wipe = functionBody(lines, "wipe_project");
  const moveIdx = wipe?.indexOf('mv "$STATE" "$backup"') ?? -1;
  const downIdx = wipe?.indexOf(WIPE_LINE) ?? -1;
  if (moveIdx < 0 || downIdx < moveIdx) out.push("S15 wipe_project must move the state aside before down");

  const calls = lines.flatMap((line, index) => (line === "wipe_project" ? [index] : []));
  const call = calls[0];
  if (
    calls.length !== 1 ||
    call === undefined ||
    lines[call - 1] !== 'if [ "$WIPE" = 1 ]; then' ||
    lines[call + 1] !== "fi"
  ) {
    out.push("S16 wipe_project is not called once under --wipe");
  }

  const buildIdx = find((l) => l.startsWith("docker build "));
  const checkIdx = find((l) => l.startsWith("docker run ") && /project\.ts steps\b/.test(l) && l.includes("exit 65"));
  const afterIdx = calls[0] ?? stateIdx;
  if (buildIdx < 0 || checkIdx < buildIdx || (afterIdx >= 0 && checkIdx > afterIdx)) {
    out.push("S20 the steps check is not between the build and the wipe");
  }

  const unsetIdx = find((l) => l.startsWith("unset "));
  const composeIdx = find((l) => l.startsWith("COMPOSE="));
  const unsetLine = lines[unsetIdx] ?? "";
  if (
    unsetIdx < 0 ||
    composeIdx < unsetIdx ||
    !UNSET_VARIABLES.every((name) => unsetLine.split(/\s+/).includes(name))
  ) {
    out.push("S21 compose and URL variables are not unset before COMPOSE=");
  }
  return out;
}

export function scriptProblems(script: string, steps: Readonly<Record<string, string>>): string[] {
  const out: string[] = [];
  const lines = logicalLines(script);
  out.push(...scriptStructureProblems(lines));
  let wipeUsed = false;
  for (const line of lines) {
    out.push(...commonProblems(line, "script", !wipeUsed));
    if (line === WIPE_LINE) wipeUsed = true;
    if (composeCalls(line).some((call) => call.named)) {
      out.push("S19 a flag changes the project or files after $COMPOSE");
    }
  }
  for (const name of Object.keys(steps).sort()) {
    out.push(...stepProblems(name, steps[name] ?? ""));
  }
  return out;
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
  if (command === "steps") {
    const dir = flagValue(argv, "--dir") ?? "scripts/stack-e2e.d";
    const script = readFileSync(flagValue(argv, "--script") ?? "scripts/stack-e2e.sh", "utf8");
    const steps: Record<string, string> = {};
    for (const name of readdirSync(dir).filter((file) => file.endsWith(".sh")).sort()) {
      steps[name] = readFileSync(join(dir, name), "utf8");
    }
    const problems = scriptProblems(script, steps);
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
