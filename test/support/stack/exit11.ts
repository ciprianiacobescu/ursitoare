// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import { fileURLToPath } from "node:url";

import type { Env, MainIo } from "./conformance.ts";

export const EXIT11_RUNGS: readonly number[] = [1, 2, 4, 8, 16];

export const EXIT11_PASS_RUNG: number = 4;

export const EXIT11_EXPECT: RungExpect = { deltas: 6, cadenceMs: 250 };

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

function deltaSpan(call: StreamCall): number {
  const deltas = call.events.filter((event) => event.type === "content_block_delta");
  const first = deltas[0];
  const last = deltas[deltas.length - 1];
  return first === undefined || last === undefined ? 0 : last.atMs - first.atMs;
}

export function rungOk(row: RungRow): boolean {
  return row.complete === row.calls && row.http5xx === 0 && row.problems.length === 0;
}

export function callProblems(call: StreamCall, expect: RungExpect): string[] {
  const prefix = `call ${call.n}`;
  if (call.error !== undefined) return [`${prefix}: ${call.error}`];
  if (call.status !== 200) return [`${prefix}: status ${call.status}`];

  const problems: string[] = [];
  const stops = call.events.filter((event) => event.type === "message_stop").length;
  if (stops !== 1) problems.push(`${prefix}: message_stop seen ${stops} times`);
  const span = deltaSpan(call);
  const need = ((expect.deltas - 1) * expect.cadenceMs) / 2;
  if (span < need) problems.push(`${prefix}: span ${span} ms under ${need} ms`);
  const credential = call.headers["x-fake-llm-auth"] ?? "none";
  if (credential !== "x-api-key") problems.push(`${prefix}: credential header was ${credential}`);
  const callHeader = call.headers["x-fake-llm-call"] ?? "none";
  if (callHeader !== call.callId) problems.push(`${prefix}: call header was ${callHeader}`);
  return problems;
}

export function rungRow(
  rung: number,
  calls: readonly StreamCall[],
  expect: RungExpect,
  extra: readonly string[],
): RungRow {
  const problems: string[] = [...extra];
  const firstByteMs: number[] = [];
  const spreadMs: number[] = [];
  const authSeen: string[] = [];
  let complete = 0;
  let http5xx = 0;
  for (const call of calls) {
    const callIssues = callProblems(call, expect);
    if (callIssues.length === 0) complete += 1;
    if (call.status >= 500 && call.status < 600) http5xx += 1;
    firstByteMs.push(call.firstByteMs);
    spreadMs.push(deltaSpan(call));
    authSeen.push(call.headers["x-fake-llm-auth"] ?? "none");
    problems.push(...callIssues);
  }
  return { rung, calls: rung, complete, http5xx, firstByteMs, spreadMs, authSeen, problems };
}

export function rungVerdict(
  rows: readonly RungRow[],
  deltas: Readonly<Record<number, readonly string[]>>,
): { highest: number; pass: boolean; lines: string[] } {
  const lines: string[] = [];
  let highest = 0;
  for (const rung of EXIT11_RUNGS) {
    const row = rows.find((entry) => entry.rung === rung);
    if (row === undefined) {
      lines.push(`exit11 rung ${rung}: not run`);
      break;
    }
    const delta = deltas[rung] ?? [];
    if (!rungOk(row) || delta.length > 0) {
      const details = [...row.problems, ...delta];
      lines.push(
        `exit11 rung ${rung}: ${details.length > 0 ? details.join("; ") : "incomplete"}`,
      );
      break;
    }
    lines.push(`exit11 rung ${rung}: ok`);
    highest = rung;
  }
  const pass = highest >= EXIT11_PASS_RUNG;
  lines.push(pass ? `exit11: ok; rung ${highest}` : `exit11: below rung ${EXIT11_PASS_RUNG}; rung ${highest}`);
  return { highest, pass, lines };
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
