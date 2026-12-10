import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { Secret } from "../../../src/config/index.ts";
import { systemClock } from "../../../src/core/index.ts";
import { GatewayError, bodyDigest, createGateway, mintkeyTenantId } from "../../../src/gateway/index.ts";
import type { CallTag, Gateway } from "../../../src/gateway/index.ts";
import {
  LlmError,
  PLACEHOLDER_HEADER,
  anthropicProvider,
  collectEvents,
  isValidBasePath,
  ollamaProvider,
  openaiChatProvider,
} from "../../../src/llm/index.ts";
import type { LlmProvider } from "../../../src/llm/index.ts";
import { createLogger } from "../../../src/observability/index.ts";
import { validateOrigin } from "../../../src/tools/index.ts";
import { putCredential } from "../fake-egress/vault-client.ts";
import { issuedPermit } from "../gateway-kit.ts";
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
  basePath?: string;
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
const AGENT = "real-provider";
const TTL_SECONDS = 60;
const MAX_TOKENS = 16;
const USER_TEXT = "Say hello.";
const BEARER_SCHEME = 3;
const HEADER_SCHEME = 1;
const TOKEN_SHAPE = /^[!-~]{1,4096}$/;

type Leg = (typeof REAL_PROVIDER_LEGS)[number];

const PROVIDERS: Readonly<Record<Leg, LlmProvider>> = {
  openai_chat: openaiChatProvider,
  ollama: ollamaProvider,
  anthropic: anthropicProvider,
};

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
    const basePath = value["basePath"];
    if (basePath !== undefined && !isValidBasePath(basePath)) {
      problems.push(`${leg}: basePath refused`);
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

function targetFromEnv(env: Env): RealProviderTarget {
  const stack = env["STACK_DIR"];
  if (stack === undefined || stack === "") throw new Error("no state directory");
  const egress = stackContractTarget(stack, readUsers(stack)).egress;
  return {
    brokerUrl: egress.brokerUrl,
    proxyUrl: egress.proxyUrl,
    vaultUrl: egress.vaultUrl,
    brokerServiceToken: egress.brokerServiceToken,
    vaultAdmin: { identity: egress.vaultAdmin.identity, token: egress.vaultAdmin.token },
  };
}

function readKey(state: string, leg: Leg): string | null {
  if (leg === "ollama") return `ollama_${randomBytes(16).toString("hex")}`;
  let text: string;
  try {
    text = readFileSync(join(state, "secrets", `real_llm_${leg}_key`), "utf8").trim();
  } catch {
    return null;
  }
  return TOKEN_SHAPE.test(text) ? text : null;
}

async function brokerProblem(target: RealProviderTarget): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(`${target.brokerUrl}/v1/api-keys/resolve`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-mintkey-service-token": target.brokerServiceToken,
      },
      body: "{}",
      redirect: "manual",
      signal: controller.signal,
    });
    await response.arrayBuffer();
    if (response.status === 401 || response.status === 403) return "GATEWAY_TOKEN_REFUSED";
    return null;
  } catch {
    return "GATEWAY_UNAVAILABLE token";
  } finally {
    clearTimeout(timer);
  }
}

function problemOf(error: unknown): string {
  if (error instanceof GatewayError || error instanceof LlmError) {
    const part = error.details["stage"] ?? error.details["reason"];
    return part === undefined || part === "" ? error.code : `${error.code} ${part}`;
  }
  return "failed";
}

function legRow(leg: Leg, problem: string | null, tokens?: string): LegRow {
  const line =
    problem === null
      ? `real-provider ${leg}: ok; tokens ${tokens ?? "unknown"}`
      : `real-provider ${leg}: ${problem}`;
  return { leg, ok: problem === null, line };
}

async function runLeg(
  leg: Leg,
  config: LegConfig,
  state: string,
  target: RealProviderTarget,
  gateway: Gateway,
): Promise<LegRow> {
  const key = readKey(state, leg);
  if (key === null) return legRow(leg, "no usable key file");
  const serviceId = randomUUID();
  const bearer = leg === "openai_chat";
  const headerName = leg === "anthropic" ? "x-api-key" : leg === "ollama" ? PLACEHOLDER_HEADER : "";
  try {
    const brokerIssue = await brokerProblem(target);
    if (brokerIssue !== null) return legRow(leg, brokerIssue);
    const put = await putCredential(target.vaultUrl, target.vaultAdmin, {
      tenantId: mintkeyTenantId(AGENT),
      serviceId,
      authScheme: bearer ? BEARER_SCHEME : HEADER_SCHEME,
      value: Buffer.from(key, "utf8"),
      headerName,
      callerActorId: AGENT,
      targetUrl: config.origin,
    });
    if (put.grpcStatus !== 0) {
      return legRow(leg, `vault put answered grpc status ${put.grpcStatus}`);
    }

    const built = PROVIDERS[leg].build({
      model: config.model,
      system: "",
      messages: [{ role: "user", content: USER_TEXT }],
      maxTokens: MAX_TOKENS,
    });
    const path = `${config.basePath ?? ""}${built.path}`;
    const tag: CallTag = {
      tenantId: AGENT,
      runId: AGENT,
      nodeId: leg,
      attempt: 1,
      callId: `${AGENT}:${leg}`,
    };
    const permit = await issuedPermit({
      method: "POST",
      host: new URL(config.origin).host,
      path,
      bodyDigest: bodyDigest(built.body),
      serviceId,
      ttlSeconds: TTL_SECONDS,
    });
    const token = await gateway.requestToken(permit, tag);
    const stream = await gateway.sendStream(
      permit,
      {
        method: built.method,
        origin: config.origin,
        path,
        headers: built.headers,
        body: built.body,
      },
      token,
      tag,
    );
    if (stream.status < 200 || stream.status > 299) {
      await stream.cancel();
      return legRow(leg, `status ${stream.status}`);
    }
    const result = await collectEvents(PROVIDERS[leg].events(stream.body));
    const tokens =
      result.usage === null ? "unknown" : `${result.usage.inputTokens}/${result.usage.outputTokens}`;
    return legRow(leg, null, tokens);
  } catch (error) {
    return legRow(leg, problemOf(error));
  }
}

function createLegGateway(target: RealProviderTarget): Gateway {
  return createGateway(
    {
      brokerUrl: target.brokerUrl,
      proxyUrl: target.proxyUrl,
      brokerToken: new Secret(target.brokerServiceToken),
      agentId: AGENT,
      vault: null,
    },
    {
      clock: systemClock,
      logger: createLogger({ level: "silent", destination: { write(_line: string): void {} } }),
    },
  );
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
  let target: RealProviderTarget;
  if (deps?.target !== undefined) {
    target = deps.target;
  } else {
    try {
      target = targetFromEnv(env);
    } catch {
      io.stderr("run: the state directory is unreadable\n");
      return 1;
    }
  }
  const configs = config as Record<Leg, LegConfig>;
  const gateway = createLegGateway(target);
  const rows: LegRow[] = [];
  let failed = false;
  for (const leg of REAL_PROVIDER_LEGS) {
    const legConfig: LegConfig | undefined = configs[leg];
    if (legConfig === undefined) continue;
    const row = await runLeg(leg, legConfig, state ?? "", target, gateway);
    rows.push(row);
    io.stdout(`${row.line}\n`);
    if (!row.ok) failed = true;
  }
  writeRecord(dir, rows);
  return failed ? 1 : 0;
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
