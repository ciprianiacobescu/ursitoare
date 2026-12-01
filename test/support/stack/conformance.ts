import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { STACK_LIMITS, STACK_SERVICES } from "../../deploy/compose.ts";

export interface MainIo {
  stdout(text: string): void;
  stderr(text: string): void;
}

export type Env = Readonly<Record<string, string | undefined>>;

export interface ContainerSnapshot {
  service: string;
  running: boolean;
  memoryBytes: number;
  oomKilled: boolean;
  restartCount: number;
  env: Readonly<Record<string, string>>;
}

export const SNAPSHOT_ENV_KEEP: readonly string[] = [
  "MINTKEY_ENV",
  "MINTKEY_BROKER_SIGNING_KEY_FILE",
  "MINTKEY_VAULT_KEK_FILE",
  "MINTKEY_AUD_ENFORCEMENT",
];

const REDACTED = "[redacted]";
const SAFE_VALUE = /^[A-Za-z0-9_./-]{1,120}$/;
const SECRET_NAME = /PASSWORD|SECRET|TOKEN/;

function asObject(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function snapshotOf(inspect: unknown, opts?: { keep?: readonly string[] }): ContainerSnapshot[] {
  if (!Array.isArray(inspect)) return [];
  const keep = opts?.keep ?? SNAPSHOT_ENV_KEEP;
  const records: ContainerSnapshot[] = [];
  for (const raw of inspect as unknown[]) {
    const entry = asObject(raw);
    if (entry === null) continue;
    const config = asObject(entry["Config"]);
    const service = asObject(config?.["Labels"])?.["com.docker.compose.service"];
    if (typeof service !== "string" || service === "") continue;
    const state = asObject(entry["State"]);
    const memory = asObject(entry["HostConfig"])?.["Memory"];
    const env: Record<string, string> = {};
    const entries = config?.["Env"];
    if (Array.isArray(entries)) {
      for (const item of entries as unknown[]) {
        if (typeof item !== "string") continue;
        const eq = item.indexOf("=");
        if (eq < 0) continue;
        const name = item.slice(0, eq);
        if (!keep.includes(name)) continue;
        const value = item.slice(eq + 1);
        env[name] = SECRET_NAME.test(name) || !SAFE_VALUE.test(value) ? REDACTED : value;
      }
    }
    records.push({
      service,
      running: state?.["Running"] === true,
      memoryBytes: typeof memory === "number" ? memory : 0,
      oomKilled: state?.["OOMKilled"] === true,
      restartCount: typeof entry["RestartCount"] === "number" ? entry["RestartCount"] : 0,
      env,
    });
  }
  return records.sort((a, b) => (a.service < b.service ? -1 : a.service > b.service ? 1 : 0));
}

function isSnapshot(value: unknown): value is ContainerSnapshot {
  const r = asObject(value);
  return (
    r !== null &&
    typeof r["service"] === "string" &&
    typeof r["running"] === "boolean" &&
    typeof r["memoryBytes"] === "number" &&
    typeof r["oomKilled"] === "boolean" &&
    typeof r["restartCount"] === "number" &&
    asObject(r["env"]) !== null
  );
}

export function readSnapshot(path: string): ContainerSnapshot[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw new Error(`${path}: not a readable snapshot`);
  }
  if (!Array.isArray(parsed) || !(parsed as unknown[]).every(isSnapshot)) {
    throw new Error(`${path}: not a snapshot`);
  }
  return parsed as ContainerSnapshot[];
}

const MIB = 1048576;
const IGNORED_SERVICES: readonly string[] = ["owner-job", "fakes", "runner"];

function limitBytes(service: string): number {
  const match = /^(\d+)m$/.exec(STACK_LIMITS[service] ?? "");
  return match === null ? 0 : Number(match[1]) * MIB;
}

export function exit10Problems(snap: readonly ContainerSnapshot[]): string[] {
  const problems: string[] = [];
  for (const service of STACK_SERVICES) {
    const running = snap.filter((r) => r.service === service && r.running);
    if (running.length !== 1) {
      problems.push(`${service}: ${running.length} running containers, need 1`);
      continue;
    }
    const record = running[0] as ContainerSnapshot;
    const need = limitBytes(service);
    if (record.memoryBytes !== need) {
      problems.push(`${service}: memory limit ${record.memoryBytes} bytes, need ${need}`);
    }
    if (record.oomKilled) problems.push(`${service}: OOM killed`);
  }
  const seen = new Set<string>();
  for (const r of snap) {
    if (!r.running || seen.has(r.service)) continue;
    if (STACK_SERVICES.includes(r.service) || IGNORED_SERVICES.includes(r.service)) continue;
    seen.add(r.service);
    problems.push(`${r.service}: not one of the six services`);
  }
  return problems;
}

export function limitSummary(_snap: readonly ContainerSnapshot[]): string {
  const total = STACK_SERVICES.reduce((sum, service) => sum + limitBytes(service), 0);
  return `limits of the six sum to ${total / MIB} MiB (limits, not usage)`;
}

const EXIT12_SERVICES: readonly string[] = ["mintkey-broker", "mintkey-proxy", "mintkey-vault"];

export function exit12EnvProblems(snap: readonly ContainerSnapshot[]): string[] {
  const problems: string[] = [];
  for (const service of EXIT12_SERVICES) {
    const record = snap.find((entry) => entry.service === service);
    if (record === undefined) {
      problems.push(`${service}: no snapshot`);
      continue;
    }
    if (record.env["MINTKEY_ENV"] !== "production") {
      problems.push(`${service}: MINTKEY_ENV is not production`);
    }
    if (service === "mintkey-broker") {
      const file = record.env["MINTKEY_BROKER_SIGNING_KEY_FILE"];
      if (file === undefined || file === "") {
        problems.push(`${service}: MINTKEY_BROKER_SIGNING_KEY_FILE is not set`);
      }
    }
    if (service === "mintkey-vault") {
      const file = record.env["MINTKEY_VAULT_KEK_FILE"];
      if (file === undefined || file === "") {
        problems.push(`${service}: MINTKEY_VAULT_KEK_FILE is not set`);
      }
    }
    if (service === "mintkey-proxy" || service === "mintkey-vault") {
      const enforcement = record.env["MINTKEY_AUD_ENFORCEMENT"];
      if (enforcement !== undefined && enforcement !== "strict") {
        problems.push(`${service}: MINTKEY_AUD_ENFORCEMENT is ${enforcement}`);
      }
    }
  }
  return problems;
}

export function restartProblems(
  before: readonly ContainerSnapshot[],
  after: readonly ContainerSnapshot[],
  opts: { exclude: readonly string[] },
): string[] {
  const problems: string[] = [];
  const excluded = new Set(opts.exclude);
  for (const service of STACK_SERVICES) {
    const afterRecord = after.find((record) => record.service === service);
    if (afterRecord?.oomKilled === true) problems.push(`${service}: OOM killed`);
    if (excluded.has(service)) continue;
    const beforeRecord = before.find((record) => record.service === service);
    if (beforeRecord === undefined) {
      problems.push(`${service}: missing from the before snapshot`);
      continue;
    }
    if (afterRecord === undefined) {
      problems.push(`${service}: missing from the after snapshot`);
      continue;
    }
    if (afterRecord.restartCount > beforeRecord.restartCount) {
      problems.push(`${service}: restarted ${afterRecord.restartCount - beforeRecord.restartCount} time(s)`);
    }
  }
  return problems;
}

export function writeRunFile(path: string, text: string): void {
  writeFileSync(path, text, { mode: 0o600 });
  chmodSync(path, 0o600);
}

export function runDirectory(env: Env): string | null {
  const out = env["STACK_OUT"];
  const run = env["STACK_RUN"];
  if (out === undefined || out === "" || run === undefined || run === "") return null;
  if (!/^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(run)) return null;
  return join(out, run);
}

export async function conformanceMain(
  argv: readonly string[],
  io: MainIo,
  opts?: { env?: Env; stdin?: string },
): Promise<number> {
  const mode = argv[0];
  if (mode === "snapshot") {
    let parsed: unknown;
    try {
      parsed = JSON.parse(opts?.stdin ?? readFileSync(0, "utf8"));
    } catch {
      io.stderr("snapshot: the input is not JSON\n");
      return 1;
    }
    const records = snapshotOf(parsed);
    if (records.length === 0) {
      io.stderr("snapshot: no container in the input\n");
      return 1;
    }
    io.stdout(`${JSON.stringify(records, null, 2)}\n`);
    return 0;
  }
  if (mode === "exit10") {
    const dir = runDirectory(opts?.env ?? process.env);
    if (dir === null) {
      io.stderr("exit10: STACK_OUT and STACK_RUN are not set\n");
      return 1;
    }
    let snap: ContainerSnapshot[];
    try {
      snap = readSnapshot(join(dir, "before.json"));
    } catch (error) {
      io.stderr(`exit10: ${error instanceof Error ? error.message : "not a readable snapshot"}\n`);
      return 1;
    }
    const problems = exit10Problems(snap);
    if (problems.length > 0) {
      io.stdout(`exit10: ${problems.join("; ")}\n`);
      return 1;
    }
    io.stdout(`exit10: ok; ${limitSummary(snap)}\n`);
    return 0;
  }
  if (mode === "exit12") {
    const dir = runDirectory(opts?.env ?? process.env);
    if (dir === null) {
      io.stderr("exit12: STACK_OUT and STACK_RUN are not set\n");
      return 1;
    }
    let snap: ContainerSnapshot[];
    try {
      snap = readSnapshot(join(dir, "before.json"));
    } catch (error) {
      io.stderr(`exit12: ${error instanceof Error ? error.message : "not a readable snapshot"}\n`);
      return 1;
    }
    const problems = exit12EnvProblems(snap);
    if (problems.length > 0) {
      for (const problem of problems) io.stdout(`exit12: ${problem}\n`);
      return 1;
    }
    io.stdout("exit12: ok\n");
    return 0;
  }
  io.stderr("usage: conformance.ts snapshot, exit10 or exit12\n");
  return 64;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await conformanceMain(process.argv.slice(2), {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  });
}
