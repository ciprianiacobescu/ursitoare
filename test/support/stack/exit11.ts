// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import { fileURLToPath } from "node:url";

import type { Env, MainIo } from "./conformance.ts";

export const EXIT11_RUNGS: readonly number[] = [];

export const EXIT11_PASS_RUNG: number = 0;

export const EXIT11_EXPECT: RungExpect = { deltas: 0, cadenceMs: 0 };

export interface RungRow {
  rung: number;
  calls: number;
  complete: number;
  http5xx: number;
  firstByteMs: number[];
  spreadMs: number[];
  authSeen: string[];
  problems: string[];
}

export interface RungExpect {
  deltas: number;
  cadenceMs: number;
}

export interface StreamCall {
  n: number;
  callId: string;
  status: number;
  headers: Readonly<Record<string, string>>;
  events: readonly { type: string; atMs: number }[];
  firstByteMs: number;
  error?: string;
}

export interface Exit11Target {
  brokerUrl: string;
  proxyUrl: string;
  vaultUrl: string;
  brokerServiceToken: string;
  vaultAdmin: { identity: string; token: string };
  targetUrl: string;
}

export interface Exit11Deps {
  target?: Exit11Target;
  expect?: RungExpect;
}

export function rungOk(_row: RungRow): boolean {
  throw new Error("not implemented");
}

export function callProblems(_call: StreamCall, _expect: RungExpect): string[] {
  throw new Error("not implemented");
}

export function rungRow(
  _rung: number,
  _calls: readonly StreamCall[],
  _expect: RungExpect,
  _extra: readonly string[],
): RungRow {
  throw new Error("not implemented");
}

export function rungVerdict(
  _rows: readonly RungRow[],
  _deltas: Readonly<Record<number, readonly string[]>>,
): { highest: number; pass: boolean; lines: string[] } {
  throw new Error("not implemented");
}

export async function runRung(
  _rung: number,
  _target: Exit11Target,
  _expect: RungExpect,
): Promise<RungRow> {
  throw new Error("not implemented");
}

export async function exit11Main(
  _argv: readonly string[],
  _env: Env,
  _io: MainIo,
  _deps?: Exit11Deps,
): Promise<number> {
  throw new Error("not implemented");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const code = await exit11Main(process.argv.slice(2), process.env, {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  });
  process.exit(code);
}
