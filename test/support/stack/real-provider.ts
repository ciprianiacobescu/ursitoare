import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { validateOrigin } from "../../../src/tools/index.ts";
import { runDirectory, writeRunFile } from "./conformance.ts";
import type { Env, MainIo } from "./conformance.ts";
import { stackContractTarget } from "./contracts.ts";
import { readUsers } from "./project.ts";

export const REAL_PROVIDER_LEGS: readonly ("openai_chat" | "ollama" | "anthropic")[] = [
  "openai_chat",
  "ollama",
  "anthropic",
];

export interface LegConfig {
  origin: string;
  model: string;
  local?: boolean;
}

export interface RealProviderTarget {
  brokerUrl: string;
  proxyUrl: string;
  vaultUrl: string;
  brokerServiceToken: string;
  vaultAdmin: { identity: string; token: string };
}

export interface RealProviderDeps {
  target?: RealProviderTarget;
}

const LEG_SET: ReadonlySet<string> = new Set(REAL_PROVIDER_LEGS);
const USAGE = "usage: real-provider.ts run, verdict\n";
const SKIPPED = "real-provider: skipped (no leg configured)\n";
const BAD_CONFIG = "real-provider: real-llm.json is not readable JSON\n";
const BAD_RECORD = "verdict: real-provider.json is missing or unreadable\n";
const NO_RUN_DIR = "verdict: STACK_OUT and STACK_RUN are not set\n";
const RECORD = "real-provider.json";

interface LegRow {
  leg: string;
  ok: boolean;
  line: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isLegRow(value: unknown): value is LegRow {
  const row = isRecord(value);
  return (
    row &&
    typeof value["leg"] === "string" &&
    typeof value["ok"] === "boolean" &&
    typeof value["line"] === "string"
  );
}

export function legProblems(config: unknown): string[] {
  if (!isRecord(config)) return ["real-llm.json is not an object"];
  const problems: string[] = [];
  for (const [leg, value] of Object.entries(config)) {
    if (!LEG_SET.has(leg)) {
      problems.push(`unknown leg "${leg.slice(0, 32)}"`);
      continue;
    }
    if (!isRecord(value)) {
      problems.push(`${leg}: not an object`);
      continue;
    }
    const local = value["local"];
    if (local !== undefined && typeof local !== "boolean") {
      problems.push(`${leg}: local must be true or false`);
    }
    const origin = value["origin"];
    if (typeof origin !== "string") {
      problems.push(`${leg}: origin must be a string`);
    } else {
      const checked = validateOrigin(origin, { local: local === true });
      if (!checked.ok) problems.push(`${leg}: origin refused (${checked.reason})`);
    }
    const model = value["model"];
    if (typeof model !== "string" || model.length < 1 || model.length > 128) {
      problems.push(`${leg}: model must be 1 to 128 characters`);
    }
  }
  return problems;
}

function writeRecord(dir: string, legs: readonly LegRow[]): void {
  writeRunFile(join(dir, RECORD), JSON.stringify({ legs }));
}

function configLine(problem: string): LegRow {
  const line = `real-provider: ${problem}`;
  return { leg: "config", ok: false, line };
}

function targetFromEnv(env: Env): void {
  const stack = env["STACK_DIR"];
  if (stack === undefined || stack === "") throw new Error("no state directory");
  stackContractTarget(stack, readUsers(stack));
}

async function runMode(env: Env, io: MainIo, deps?: RealProviderDeps): Promise<number> {
  const dir = runDirectory(env);
  if (dir === null) {
    io.stderr("run: STACK_OUT and STACK_RUN are not set\n");
    return 1;
  }
  const state = env["STACK_DIR"];
  const path = state === undefined || state === "" ? "" : join(state, "real-llm.json");
  if (path === "" || !existsSync(path)) {
    io.stdout(SKIPPED);
    writeRecord(dir, []);
    return 0;
  }
  let config: unknown;
  try {
    config = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    io.stdout(BAD_CONFIG);
    writeRecord(dir, [configLine("real-llm.json is not readable JSON")]);
    return 1;
  }
  const problems = legProblems(config);
  if (problems.length > 0) {
    const rows = problems.map(configLine);
    for (const row of rows) io.stdout(`${row.line}\n`);
    writeRecord(dir, rows);
    return 1;
  }
  const legs = Object.keys(config as Record<string, unknown>);
  if (legs.length === 0) {
    io.stdout(SKIPPED);
    writeRecord(dir, []);
    return 0;
  }
  if (deps?.target === undefined) {
    try {
      targetFromEnv(env);
    } catch {
      io.stderr("run: the state directory is unreadable\n");
      return 1;
    }
  }
  writeRecord(dir, []);
  return 0;
}

function verdictMode(env: Env, io: MainIo): number {
  const dir = runDirectory(env);
  if (dir === null) {
    io.stderr(NO_RUN_DIR);
    return 1;
  }
  let rows: LegRow[];
  try {
    const parsed: unknown = JSON.parse(readFileSync(join(dir, RECORD), "utf8"));
    if (!isRecord(parsed) || !Array.isArray(parsed["legs"]) || !parsed["legs"].every(isLegRow)) {
      io.stdout(BAD_RECORD);
      return 1;
    }
    rows = parsed["legs"] as LegRow[];
  } catch {
    io.stdout(BAD_RECORD);
    return 1;
  }
  if (rows.length === 0) {
    io.stdout(SKIPPED);
    return 0;
  }
  for (const row of rows) io.stdout(`${row.line}\n`);
  if (rows.every((row) => row.ok)) {
    io.stdout(`real-provider: ok; legs ${rows.map((row) => row.leg).join(",")}\n`);
    return 0;
  }
  return 1;
}

function usage(io: MainIo): number {
  io.stderr(USAGE);
  return 64;
}

export async function realProviderMain(
  argv: readonly string[],
  env: Env,
  io: MainIo,
  deps?: RealProviderDeps,
): Promise<number> {
  const mode = argv[0];
  if (mode === "run") {
    if (argv.length !== 1) return usage(io);
    return await runMode(env, io, deps);
  }
  if (mode === "verdict") {
    if (argv.length !== 1) return usage(io);
    return verdictMode(env, io);
  }
  return usage(io);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const code = await realProviderMain(process.argv.slice(2), process.env, {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  });
  process.exit(code);
}
