// The sink probe: Mintkey's real events reach the audit sink (change add-stack-conformance).

import { randomBytes, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

import { SINK_REFUSAL_EVENT } from "../../../src/audit/sink-event.ts";
import { mintkeyTenantId } from "../../../src/gateway/tenant.ts";
import type { EgressContractTarget } from "../fake-egress/contract.ts";
import { putCredential } from "../fake-egress/vault-client.ts";
import type { Env, MainIo } from "./conformance.ts";
import { redactDetail, stackContractTarget } from "./contracts.ts";
import { signInThroughKeycloak } from "./keycloak-login.ts";
import { readUsers } from "./project.ts";
import type { OverlayUser } from "./project.ts";

export interface SinkCounts {
  broker: number;
  proxy: number;
  mismatch: number;
}

export interface SinkProbeOpts {
  engineOrigin: string;
  user: OverlayUser;
  egress: EgressContractTarget;
  foreignTenantUuid: string;
  pollMs?: number;
  timeoutMs?: number;
  signIn?: typeof signInThroughKeycloak;
}

const DEFAULT_POLL_MS = 1000;
const DEFAULT_TIMEOUT_MS = 30000;
const PROBE_AGENT = "sink-probe-agent";
const AUDIT_LIMIT = 100;
const STACK_DIR_DEFAULT = "/run/stack-e2e";
const ENGINE_ORIGIN = "http://127.0.0.1:8080";
const FOREIGN_TENANT = "4b8a2c1e-0000-8000-8000-0000000000f1";

interface SinkRow {
  origin?: unknown;
  payload?: { emitter?: unknown; reason?: unknown } | null;
}

function fromEmitter(row: object, origin: string | null, emitter: string): boolean {
  const entry = row as SinkRow;
  if (origin !== null && entry.origin !== origin) return false;
  return entry.payload?.emitter === emitter;
}

export function countSinkRows(rows: {
  issued: readonly object[];
  proxy: readonly object[];
  refused: readonly object[];
}): SinkCounts {
  return {
    broker: rows.issued.filter((row) => fromEmitter(row, "mintkey", "broker")).length,
    proxy: rows.proxy.filter((row) => fromEmitter(row, "mintkey", "proxy")).length,
    mismatch: rows.refused.filter(
      (row) => fromEmitter(row, null, "broker") && (row as SinkRow).payload?.reason === "tenant_mismatch",
    ).length,
  };
}

export function sinkProblems(before: SinkCounts, after: SinkCounts, timeoutMs: number): string[] {
  const problems: string[] = [];
  if (after.broker <= before.broker) {
    problems.push(`token.issued: no new row from the broker with origin mintkey within ${timeoutMs} ms`);
  }
  if (after.proxy <= before.proxy) {
    problems.push(`proxy.hit or proxy.error: no new row from the proxy with origin mintkey within ${timeoutMs} ms`);
  }
  if (after.mismatch <= before.mismatch) {
    problems.push(`${SINK_REFUSAL_EVENT}: no new tenant_mismatch row from the broker within ${timeoutMs} ms`);
  }
  return problems;
}

function pause(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function issueToken(egress: EgressContractTarget, serviceId: string, tenantId: string): Promise<string | null> {
  const response = await fetch(`${egress.brokerUrl}/v1/issue`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-mintkey-service-token": egress.brokerServiceToken },
    body: JSON.stringify({
      agent_id: PROBE_AGENT,
      service_id: serviceId,
      tenant_id: tenantId,
      scope: "call",
      ttl_seconds: 60,
    }),
  });
  const text = await response.text();
  if (response.status !== 200) return null;
  const token = (JSON.parse(text) as { token?: unknown }).token;
  return typeof token === "string" ? token : null;
}

export async function sinkProbe(
  opts: SinkProbeOpts,
): Promise<{ tenantId: string; before: SinkCounts; after: SinkCounts; problems: string[] }> {
  const pollMs = opts.pollMs ?? DEFAULT_POLL_MS;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const signIn = opts.signIn ?? signInThroughKeycloak;
  const session = await signIn({
    engineOrigin: opts.engineOrigin,
    username: opts.user.username,
    password: opts.user.password,
  });
  const me = await session.request("GET", "/api/v1/me");
  const tenant = (me.body as { tenant?: { id?: unknown } } | null)?.tenant?.id;
  if (typeof tenant !== "string") throw new Error("the sign-in answered no tenant");

  const list = async (eventType: string): Promise<object[]> => {
    const answer = await session.request(
      "GET",
      `/api/v1/audit?event_type=${encodeURIComponent(eventType)}&limit=${AUDIT_LIMIT}`,
    );
    const items = (answer.body as { items?: unknown } | null)?.items;
    return Array.isArray(items) ? (items as object[]) : [];
  };
  const count = async (): Promise<SinkCounts> =>
    countSinkRows({
      issued: await list("token.issued"),
      proxy: [...(await list("proxy.hit")), ...(await list("proxy.error"))],
      refused: await list(SINK_REFUSAL_EVENT),
    });

  const before = await count();
  const serviceId = randomUUID();
  const mintkeyTenant = mintkeyTenantId(tenant);
  const put = await putCredential(opts.egress.vaultUrl, opts.egress.vaultAdmin, {
    tenantId: mintkeyTenant,
    serviceId,
    authScheme: 1,
    value: Buffer.from(`sink_${randomBytes(8).toString("hex")}`, "utf8"),
    headerName: "x-sink-key",
    callerActorId: PROBE_AGENT,
    targetUrl: opts.egress.echo.targetUrl,
  });
  if (put.grpcStatus !== 0) throw new Error(`vault put answered grpc status ${put.grpcStatus}`);
  const token = await issueToken(opts.egress, serviceId, mintkeyTenant);
  if (token === null) throw new Error("the broker issued no token");
  const response = await fetch(`${opts.egress.proxyUrl}/${serviceId}/healthz`, {
    method: "GET",
    headers: { authorization: `Bearer ${token}` },
    redirect: "manual",
  });
  await response.text();
  await issueToken(opts.egress, serviceId, opts.foreignTenantUuid);

  const deadline = Date.now() + timeoutMs;
  let after = await count();
  while (sinkProblems(before, after, timeoutMs).length > 0 && Date.now() < deadline) {
    await pause(pollMs);
    after = await count();
  }
  return { tenantId: tenant, before, after, problems: sinkProblems(before, after, timeoutMs) };
}

export async function sinkProbeMain(
  _argv: readonly string[],
  io: MainIo,
  opts?: { env?: Env; probe?: typeof sinkProbe },
): Promise<number> {
  const env = opts?.env ?? process.env;
  const probe = opts?.probe ?? sinkProbe;
  const stack = env["STACK_DIR"] ?? STACK_DIR_DEFAULT;
  let user: OverlayUser;
  let egress: EgressContractTarget;
  try {
    const users = readUsers(stack);
    const carol = users["carol"];
    if (carol === undefined) throw new Error("no carol");
    user = carol;
    egress = stackContractTarget(stack, users).egress;
  } catch {
    io.stderr("sink: the state directory is unreadable\n");
    return 1;
  }
  try {
    const result = await probe({
      engineOrigin: ENGINE_ORIGIN,
      user,
      egress,
      foreignTenantUuid: FOREIGN_TENANT,
    });
    if (result.problems.length === 0) {
      io.stdout(`sink: ok (tenant ${result.tenantId})\n`);
      return 0;
    }
    for (const problem of result.problems) io.stdout(`sink: ${problem}\n`);
    return 1;
  } catch (error) {
    io.stderr(`sink: ${redactDetail(error instanceof Error ? error.message : String(error), [])}\n`);
    return 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const code = await sinkProbeMain(process.argv.slice(2), {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  });
  process.exit(code);
}
