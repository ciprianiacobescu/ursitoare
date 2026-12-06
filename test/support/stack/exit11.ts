// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { Secret } from "../../../src/config/index.ts";
import { systemClock } from "../../../src/core/index.ts";
import { GatewayError, bodyDigest, createGateway, mintkeyTenantId } from "../../../src/gateway/index.ts";
import type { CallTag, GatewayStream } from "../../../src/gateway/index.ts";
import { createLogger } from "../../../src/observability/index.ts";
import { putCredential } from "../fake-egress/vault-client.ts";
import { issuedPermit } from "../gateway-kit.ts";
import { readSnapshot, restartProblems, runDirectory, writeRunFile } from "./conformance.ts";
import type { Env, MainIo } from "./conformance.ts";
import { stackContractTarget } from "./contracts.ts";
import { readUsers } from "./project.ts";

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

const EXIT11_AGENT = "exit11";
const EXIT11_PATH = "/v1/messages";
const EXIT11_TTL_SECONDS = 120;
const EXIT11_HEADER = "x-api-key";
const EXIT11_BODY = JSON.stringify({
  model: "exit11-model",
  max_tokens: 16,
  stream: true,
  messages: [{ role: "user", content: "exit11 ping" }],
});
const EXIT11_REQUEST_HEADERS: Readonly<Record<string, string>> = {
  "content-type": "application/json",
  "anthropic-version": "2023-06-01",
};
const USAGE = "usage: exit11.ts run <rung>, verdict\n";

function eventTypeOf(block: string): string | null {
  let event: string | null = null;
  const dataLines: string[] = [];
  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) event = line.slice("event:".length).trim();
    else if (line.startsWith("data:")) dataLines.push(line.slice("data:".length).trim());
  }
  if (event !== null && event !== "") return event;
  if (dataLines.length === 0) return null;
  try {
    const parsed: unknown = JSON.parse(dataLines.join("\n"));
    if (typeof parsed === "object" && parsed !== null) {
      const type = (parsed as { type?: unknown }).type;
      if (typeof type === "string") return type;
    }
  } catch {
    return null;
  }
  return null;
}

async function readStream(
  stream: GatewayStream,
  startedAt: number,
): Promise<{ events: { type: string; atMs: number }[]; firstByteMs: number }> {
  const events: { type: string; atMs: number }[] = [];
  const decoder = new TextDecoder();
  const reader = stream.body.getReader();
  let pending = "";
  let firstByteMs = 0;
  let sawByte = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!sawByte) {
      sawByte = true;
      firstByteMs = Date.now() - startedAt;
    }
    pending += decoder.decode(value, { stream: true });
    for (;;) {
      const at = pending.indexOf("\n\n");
      if (at < 0) break;
      const block = pending.slice(0, at);
      pending = pending.slice(at + 2);
      const type = eventTypeOf(block);
      if (type !== null) events.push({ type, atMs: Date.now() - startedAt });
    }
  }
  pending += decoder.decode();
  if (pending.trim() !== "") {
    const type = eventTypeOf(pending);
    if (type !== null) events.push({ type, atMs: Date.now() - startedAt });
  }
  return { events, firstByteMs };
}

function errorText(error: unknown): string {
  if (error instanceof GatewayError) {
    const stage = error.details["stage"];
    return stage === undefined || stage === "" ? error.code : `${error.code} ${stage}`;
  }
  return error instanceof Error ? error.message : String(error);
}

export async function runRung(
  rung: number,
  target: Exit11Target,
  expect: RungExpect,
): Promise<RungRow> {
  const serviceId = randomUUID();
  const credential = `exit11_${randomBytes(16).toString("hex")}`;
  const put = await putCredential(target.vaultUrl, target.vaultAdmin, {
    tenantId: mintkeyTenantId(EXIT11_AGENT),
    serviceId,
    authScheme: 1,
    value: Buffer.from(credential, "utf8"),
    headerName: EXIT11_HEADER,
    callerActorId: EXIT11_AGENT,
    targetUrl: target.targetUrl,
  });
  if (put.grpcStatus !== 0) {
    return rungRow(rung, [], expect, [`setup: vault put answered grpc status ${put.grpcStatus}`]);
  }

  const gateway = createGateway(
    {
      brokerUrl: target.brokerUrl,
      proxyUrl: target.proxyUrl,
      brokerToken: new Secret(target.brokerServiceToken),
      agentId: EXIT11_AGENT,
      vault: null,
    },
    {
      clock: systemClock,
      logger: createLogger({ level: "silent", destination: { write(_line: string): void {} } }),
    },
  );

  const body = Buffer.from(EXIT11_BODY, "utf8");
  const digest = bodyDigest(body);
  const origin = target.targetUrl;
  const host = new URL(origin).host;

  const doCall = async (n: number): Promise<StreamCall> => {
    const callId = `${EXIT11_AGENT}:${rung}:${n}`;
    const tag: CallTag = {
      tenantId: EXIT11_AGENT,
      runId: EXIT11_AGENT,
      nodeId: `rung${rung}`,
      attempt: n,
      callId,
    };
    const startedAt = Date.now();
    try {
      const permit = await issuedPermit({
        method: "POST",
        host,
        path: EXIT11_PATH,
        bodyDigest: digest,
        serviceId,
        ttlSeconds: EXIT11_TTL_SECONDS,
      });
      const token = await gateway.requestToken(permit, tag);
      const stream = await gateway.sendStream(
        permit,
        {
          method: "POST",
          origin,
          path: EXIT11_PATH,
          headers: EXIT11_REQUEST_HEADERS,
          body,
        },
        token,
        tag,
      );
      const read = await readStream(stream, startedAt);
      return {
        n,
        callId,
        status: stream.status,
        headers: stream.headers,
        events: read.events,
        firstByteMs: read.firstByteMs,
      };
    } catch (error) {
      return {
        n,
        callId,
        status: 0,
        headers: {},
        events: [],
        firstByteMs: 0,
        error: errorText(error),
      };
    }
  };

  const calls: Promise<StreamCall>[] = [];
  for (let n = 1; n <= rung; n += 1) calls.push(doCall(n));
  return rungRow(rung, await Promise.all(calls), expect, []);
}

function usage(io: MainIo): number {
  io.stderr(USAGE);
  return 64;
}

function targetFromEnv(env: Env): Exit11Target {
  const stack = env["STACK_DIR"];
  if (stack === undefined || stack === "") throw new Error("no state directory");
  const egress = stackContractTarget(stack, readUsers(stack)).egress;
  return {
    brokerUrl: egress.brokerUrl,
    proxyUrl: egress.proxyUrl,
    vaultUrl: egress.vaultUrl,
    brokerServiceToken: egress.brokerServiceToken,
    vaultAdmin: { identity: egress.vaultAdmin.identity, token: egress.vaultAdmin.token },
    targetUrl: "https://llm.fake.test",
  };
}

async function runMode(
  rung: number,
  env: Env,
  io: MainIo,
  deps?: Exit11Deps,
): Promise<number> {
  const dir = runDirectory(env);
  if (dir === null) {
    io.stderr("run: STACK_OUT and STACK_RUN are not set\n");
    return 1;
  }
  let target = deps?.target;
  if (target === undefined) {
    try {
      target = targetFromEnv(env);
    } catch {
      io.stderr("run: the state directory is unreadable\n");
      return 1;
    }
  }
  const expect = deps?.expect ?? EXIT11_EXPECT;
  const row = await runRung(rung, target, expect);
  writeRunFile(join(dir, `exit11-${rung}.json`), `${JSON.stringify(row)}\n`);
  if (rungOk(row)) {
    io.stdout(`exit11 rung ${rung}: ok\n`);
    return 0;
  }
  const details = row.problems.length > 0 ? row.problems.join("; ") : "incomplete";
  io.stdout(`exit11 rung ${rung}: ${details}\n`);
  return 1;
}

function unreadableRow(rung: number): RungRow {
  return {
    rung,
    calls: rung,
    complete: 0,
    http5xx: 0,
    firstByteMs: [],
    spreadMs: [],
    authSeen: [],
    problems: ["the rung file is unreadable"],
  };
}

function verdictMode(env: Env, io: MainIo): number {
  const dir = runDirectory(env);
  if (dir === null) {
    io.stderr("verdict: STACK_OUT and STACK_RUN are not set\n");
    return 1;
  }
  const rows: RungRow[] = [];
  const deltas: Record<number, readonly string[]> = {};
  for (const rung of EXIT11_RUNGS) {
    const path = join(dir, `exit11-${rung}.json`);
    if (!existsSync(path)) break;
    let row: RungRow;
    try {
      row = JSON.parse(readFileSync(path, "utf8")) as RungRow;
    } catch {
      rows.push(unreadableRow(rung));
      deltas[rung] = [];
      continue;
    }
    rows.push(row);
    try {
      const before = readSnapshot(join(dir, `exit11-${rung}-before.json`));
      const after = readSnapshot(join(dir, `exit11-${rung}-after.json`));
      deltas[rung] = restartProblems(before, after, { exclude: [] });
    } catch (error) {
      deltas[rung] = [`snapshot: ${error instanceof Error ? error.message : String(error)}`];
    }
  }
  const verdict = rungVerdict(rows, deltas);
  for (const line of verdict.lines) io.stdout(`${line}\n`);
  return verdict.pass ? 0 : 1;
}

export async function exit11Main(
  argv: readonly string[],
  env: Env,
  io: MainIo,
  deps?: Exit11Deps,
): Promise<number> {
  const mode = argv[0];
  if (mode === "run") {
    if (argv.length !== 2) return usage(io);
    const rung = EXIT11_RUNGS.find((value) => String(value) === argv[1]);
    if (rung === undefined) return usage(io);
    return runMode(rung, env, io, deps);
  }
  if (mode === "verdict") {
    if (argv.length !== 1) return usage(io);
    return verdictMode(env, io);
  }
  return usage(io);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const code = await exit11Main(process.argv.slice(2), process.env, {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  });
  process.exit(code);
}
