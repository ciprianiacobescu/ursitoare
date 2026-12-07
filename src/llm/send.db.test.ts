import assert from "node:assert/strict";
import { test } from "node:test";

import type { QueryResultRow } from "pg";

import { Secret } from "../config/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import type { Clock } from "../core/index.ts";
import { createGateway, createVaultWriter, mintkeyTenantId } from "../gateway/index.ts";
import type { BrokerToken, Gateway, GatewayResponse, GatewayStream } from "../gateway/index.ts";
import { createLogger } from "../observability/index.ts";
import { createPolicyEngine, defaultSrcDir } from "../pdp/index.ts";
import type { PolicyEngine, PrincipalEntity } from "../pdp/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { startFakeEgress } from "../../test/support/fake-egress/index.ts";
import { startFakeLlm } from "../../test/support/fake-llm/index.ts";
import type { FakeLlm } from "../../test/support/fake-llm/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { defaultAdapters } from "./adapters.ts";
import { LlmError } from "./errors.ts";
import type { LlmErrorCode } from "./errors.ts";
import { callProvider, prepareCall, sendCall } from "./egress.ts";
import type { LlmCallDeps, LlmCallInput } from "./egress.ts";
import type { LlmProviderRecord } from "./providers.ts";
import { collectEvents } from "./types.ts";
import type { LlmRequest, LlmResult } from "./types.ts";

const T0 = "2026-12-01T10:00:00.000Z";
const T_PLUS_60000 = "2026-12-01T10:01:00.000Z";
const T_PLUS_120001 = "2026-12-01T10:02:00.001Z";
const ORIGIN = "https://llm.fake.test";
const S1 = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e11";
const D_A = "4bd2c19d39188a574e4d8ea5ac21ead4f1b891d6ebe1681ae04c061be1755e06";
const CREDENTIAL_VALUE = "kv-" + "anthropic-" + "7c1d";
const RQ_A =
  '{"model":"claude-x","max_tokens":64,"system":"S-A","messages":[{"role":"user","content":"U-A"}],"stream":true}';
const C1: LlmResult = {
  text: "hello world",
  snapshotReported: "claude-x",
  usage: { inputTokens: 11, outputTokens: 2 },
  stopReason: "end_turn",
};

const P_ALLOW = '@id("t-allow-llm") permit (principal, action == Action::"invoke_llm", resource);';

const CLAUDE: LlmProviderRecord = {
  id: "claude",
  kind: "anthropic",
  origin: ORIGIN,
  local: false,
  region: "eu",
  state: "active",
  noKeyNeeded: false,
  registeredBy: "u_carol",
  registeredAt: "2026-12-01T09:00:00.000000Z",
};

const CAROL: PrincipalEntity = {
  tenantId: "tenant_a",
  userId: "u_carol",
  kind: "human",
  roles: ["author"],
  teams: ["finance"],
};

const RQ: LlmRequest = {
  model: "claude-x",
  system: "S-A",
  messages: [{ role: "user", content: "U-A" }],
  maxTokens: 64,
};

interface DecisionRow extends QueryResultRow {
  decision_id: string;
  decision: string;
  run_id: string | null;
}

function utf8(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function silentLogger() {
  return createLogger({ level: "silent", destination: { write(_line: string): void {} } });
}

function mutableClock(start: string): { clock: Clock; set(iso: string): void } {
  let now = new Date(start);
  return {
    clock: { now: (): Date => new Date(now.getTime()) },
    set(iso: string): void {
      now = new Date(iso);
    },
  };
}

function engineWith(texts: readonly string[], start: number): Promise<PolicyEngine> {
  return createPolicyEngine({
    srcDir: defaultSrcDir(),
    tenantPolicies: texts.map((text, index) => ({
      id: `t-${start}-${index}`,
      layer: "tenant" as const,
      text,
    })),
    clock: fixedClock(T0),
    ids: sequentialIds(start),
    logger: silentLogger(),
  });
}

function inputFor(ctx: TenantContext, over: Partial<LlmCallInput> = {}): LlmCallInput {
  return {
    ctx,
    principal: CAROL,
    flow: { id: "rf-1-core", ownerTeam: "finance" },
    nodeId: "extract",
    nodeKind: "llm.extract",
    providerId: "claude",
    modelAlias: "production",
    modelProfile: null,
    taint: ["untrusted"],
    runId: "r_1",
    request: RQ,
    ...over,
  };
}

function depsFor(
  db: TestDatabase,
  policy: LlmCallDeps["policy"],
  gateway: Gateway,
  clock: Clock,
): LlmCallDeps {
  return {
    pool: db.appPool,
    policy,
    gateway,
    adapters: defaultAdapters(),
    services: {
      resolveProvider: async () => ({ serviceId: S1, origin: ORIGIN }),
    },
    providers: {
      get: async (_ctx, id) => (id === "claude" ? CLAUDE : null),
    },
    clock,
  };
}

async function rowsFor(
  db: TestDatabase,
  ctx: TenantContext,
  runId: string,
): Promise<DecisionRow[]> {
  return withTenantTx(db.ownerPool, ctx, async (tx) => {
    const result = await tx.query<DecisionRow>(
      `SELECT decision_id, decision, run_id
         FROM ursitoare.policy_decision
        WHERE run_id = $1
        ORDER BY decided_at, decision_id`,
      [runId],
    );
    return result.rows;
  });
}

async function settled<T>(what: string, fn: () => Promise<T>): Promise<T> {
  let value: T | undefined;
  let done = false;
  await assert.doesNotReject(async () => {
    value = await fn();
    done = true;
  }, what);
  assert.ok(done, `${what} resolved`);
  return value as T;
}

async function rejectsLlm(
  promise: Promise<unknown>,
  code: LlmErrorCode,
  details: Record<string, string>,
): Promise<void> {
  await assert.rejects(promise, (error: unknown) => {
    assert.ok(error instanceof LlmError, `expected LlmError ${code}`);
    assert.equal(error.code, code);
    assert.deepEqual(error.details, details);
    return true;
  });
}

interface Double {
  gateway: Gateway;
  options: unknown[];
}

function doubleGateway(): Double {
  const options: unknown[] = [];
  const gateway: Gateway = {
    async requestToken(): Promise<BrokerToken> {
      return { serviceId: S1, expiresAt: 1 };
    },
    async send(): Promise<GatewayResponse> {
      throw new Error("unused");
    },
    async sendStream(_permit, _request, _token, _tag, opts): Promise<GatewayStream> {
      options.push(opts);
      return {
        status: 200,
        headers: {},
        body: new ReadableStream<Uint8Array>({
          start(controller) {
            controller.close();
          },
        }),
        cancel: async () => {},
      };
    },
  };
  return { gateway, options };
}

interface Rig {
  db: TestDatabase;
  ctx: TenantContext;
  fake: FakeLlm;
  egress: Awaited<ReturnType<typeof startFakeEgress>>;
  gateway: Gateway;
  clock: { clock: Clock; set(iso: string): void };
  close(): Promise<void>;
}

async function startRig(): Promise<Rig> {
  const db = await withTestDatabase();
  const { a } = await seedTwoTenants(db);
  const clock = mutableClock(T0);
  const fake = await startFakeLlm({
    fallback: { text: "hello world", usage: { input: 11, output: 2 } },
  });
  const egress = await startFakeEgress({ now: () => clock.clock.now() });
  try {
    egress.addUpstream("llm.fake.test", fake.origin);
    const writer = createVaultWriter(
      {
        url: egress.vaultUrl,
        identity: egress.vaultAdmin.identity,
        token: new Secret(egress.vaultAdmin.token),
      },
      { logger: silentLogger() },
    );
    await writer.putCredential({
      tenantId: mintkeyTenantId("tenant_a"),
      serviceId: S1,
      authScheme: "API_KEY_HEADER",
      value: utf8(CREDENTIAL_VALUE),
      headerName: "x-api-key",
      callerActorId: "u_carol",
      targetUrl: ORIGIN,
    });
    const gateway = createGateway(
      {
        brokerUrl: egress.brokerUrl,
        proxyUrl: egress.proxyUrl,
        brokerToken: new Secret(egress.brokerServiceToken),
        agentId: "ursitoare-engine",
        vault: null,
      },
      { clock: clock.clock, logger: silentLogger() },
    );
    let closed = false;
    return {
      db,
      ctx: a,
      fake,
      egress,
      gateway,
      clock,
      async close() {
        if (closed) return;
        closed = true;
        await egress.close().catch(() => undefined);
        await fake.close().catch(() => undefined);
        await db.close();
      },
    };
  } catch (error) {
    await egress.close().catch(() => undefined);
    await fake.close().catch(() => undefined);
    await db.close();
    throw error;
  }
}

test("C-5c9fdba7 S1 a prepared call streams through the broker with its call id and its credential", async () => {
  const rig = await startRig();
  try {
    const engine = await engineWith([P_ALLOW], 1);
    const deps = depsFor(rig.db, engine, rig.gateway, rig.clock.clock);
    const outcome = await settled("callProvider resolves", () =>
      callProvider(deps, inputFor(rig.ctx, { runId: "r_1" }), {
        callId: "run1:n1:1:1",
        attempt: 1,
      }),
    );
    assert.equal(outcome.status, 200, "the upstream status");
    const result = await settled("collectEvents resolves", () => collectEvents(outcome.events));
    assert.deepEqual(result, C1, "the folded result is C1");

    const rows = await rowsFor(rig.db, rig.ctx, "r_1");
    assert.equal(rows.length, 1);
    const row = rows[0];
    assert.ok(row !== undefined, "the decision row exists");
    assert.equal(outcome.decisionId, row.decision_id, "the outcome carries the row's decision id");

    const calls = rig.fake.calls();
    assert.deepEqual(
      calls,
      [
        {
          seq: 1,
          shape: "anthropic_messages",
          path: "/v1/messages",
          host: "llm.fake.test",
          model: "claude-x",
          stream: true,
          callHeader: "run1:n1:1:1",
          authSeen: "x-api-key",
          bodySha256: D_A,
          system: "S-A",
          user: "U-A",
          schemaKeys: [],
          ruleId: null,
          status: 200,
        },
      ],
      "the fake saw one call with the call id and the digest",
    );

    const requests = rig.egress.requests();
    assert.equal(requests.length, 1, "the egress forwarded one request");
    const forwarded = requests[0];
    assert.ok(forwarded !== undefined, "the forwarded record exists");
    assert.equal(forwarded.outcome, "allowed");
    assert.equal(forwarded.status, 200);
    assert.equal(forwarded.serviceId, S1);
    assert.equal(forwarded.bodySha256, D_A);
    assert.equal(forwarded.headers["x-api-key"], "[credential]");
    assert.equal(forwarded.headers["x-ursitoare-call"], "run1:n1:1:1");
    assert.equal(forwarded.headers["authorization"], undefined);
    assert.equal(forwarded.headers["cookie"], undefined);

    const issued = rig.egress.issued();
    assert.equal(issued.length, 1, "one token was issued");
    assert.equal(issued[0]?.serviceId, S1);
    assert.equal(issued[0]?.ttlSeconds, 60);

    for (const text of [JSON.stringify(calls), JSON.stringify(requests), JSON.stringify(result)]) {
      assert.ok(!text.includes(CREDENTIAL_VALUE), "the credential value is in no record");
    }
  } finally {
    await rig.close();
  }
});

test("C-bc59af69 S2 and S3 a copy is refused, a later change is not sent, and the call is sent once", async () => {
  const rig = await startRig();
  try {
    const engine = await engineWith([P_ALLOW], 101);
    const deps = depsFor(rig.db, engine, rig.gateway, rig.clock.clock);
    const prepared = await settled("prepare r_2", () =>
      prepareCall(deps, inputFor(rig.ctx, { runId: "r_2" })),
    );
    assert.equal(prepared.bodyDigest, D_A, "the prepared digest is D_A");
    const callsBefore = rig.fake.calls().length;
    const issuedBefore = rig.egress.issued().length;

    await rejectsLlm(sendCall(deps, { ...prepared }, { callId: "c9", attempt: 1 }), "LLM_REQUEST_INVALID", {
      reason: "not_prepared",
    });
    assert.equal(rig.fake.calls().length, callsBefore, "the copy sent nothing");
    assert.equal(rig.egress.issued().length, issuedBefore, "the copy took no token");

    prepared.built.body[0] = 0x58;
    const outcome = await settled("send c1", () =>
      sendCall(deps, prepared, { callId: "c1", attempt: 1 }),
    );
    assert.equal(outcome.decisionId, prepared.decisionId, "the first send answers the prepared decision id");
    const afterFirst = rig.fake.calls();
    assert.equal(afterFirst.length, callsBefore + 1, "one fake call");
    assert.equal(afterFirst.at(-1)?.callHeader, "c1");
    assert.equal(afterFirst.at(-1)?.bodySha256, prepared.bodyDigest, "the sealed bytes are sent");
    await settled("cancel c1", () => outcome.cancel());

    await rejectsLlm(sendCall(deps, prepared, { callId: "c2", attempt: 1 }), "LLM_REQUEST_INVALID", {
      reason: "sent",
    });
    assert.equal(rig.fake.calls().length, callsBefore + 1, "the second send sent nothing");
    assert.equal(rig.egress.issued().length, issuedBefore + 1, "one token was issued");
  } finally {
    await rig.close();
  }
});

test("C-bc59af69 S4 and S5 a bad tag is refused, marks the call sent and sends nothing", async () => {
  const rig = await startRig();
  try {
    const engine = await engineWith([P_ALLOW], 201);
    const deps = depsFor(rig.db, engine, rig.gateway, rig.clock.clock);
    const callsBefore = rig.fake.calls().length;
    const issuedBefore = rig.egress.issued().length;

    const p4 = await settled("prepare r_4", () =>
      prepareCall(deps, inputFor(rig.ctx, { runId: "r_4" })),
    );
    await rejectsLlm(sendCall(deps, p4, { callId: "a b", attempt: 1 }), "LLM_REQUEST_INVALID", {
      reason: "tag",
    });
    await rejectsLlm(sendCall(deps, p4, { callId: "fine", attempt: 1 }), "LLM_REQUEST_INVALID", {
      reason: "sent",
    });

    const p5 = await settled("prepare r_5", () =>
      prepareCall(deps, inputFor(rig.ctx, { runId: "r_5" })),
    );
    await rejectsLlm(sendCall(deps, p5, { callId: "ok", attempt: 0 }), "LLM_REQUEST_INVALID", {
      reason: "tag",
    });
    await rejectsLlm(sendCall(deps, p5, { callId: "ok", attempt: 1 }), "LLM_REQUEST_INVALID", {
      reason: "sent",
    });

    await rejectsLlm(
      callProvider(deps, inputFor(rig.ctx, { runId: "r 6" }), { callId: "ok", attempt: 1 }),
      "LLM_REQUEST_INVALID",
      { reason: "tag" },
    );

    assert.equal(rig.fake.calls().length, callsBefore, "the fake saw nothing");
    assert.equal(rig.egress.issued().length, issuedBefore, "no token was issued");
  } finally {
    await rig.close();
  }
});

test("C-bc59af69 S6 and S7 a send at 60,000 ms succeeds and at 60,001 ms is expired", async () => {
  const rig = await startRig();
  try {
    const engine = await engineWith([P_ALLOW], 301);
    const deps = depsFor(rig.db, engine, rig.gateway, rig.clock.clock);
    const prepared7 = await settled("prepare r_7", () =>
      prepareCall(deps, inputFor(rig.ctx, { runId: "r_7" })),
    );
    const callsBefore = rig.fake.calls().length;

    rig.clock.set(T_PLUS_60000);
    const outcome = await settled("send at 60,000 ms", () =>
      sendCall(deps, prepared7, { callId: "s6", attempt: 1 }),
    );
    assert.equal(outcome.status, 200, "the fresh send is answered");
    const result = await settled("collectEvents at 60,000 ms", () => collectEvents(outcome.events));
    assert.deepEqual(result, C1);
    assert.equal(rig.fake.calls().length, callsBefore + 1, "the fresh send reached the fake");

    const prepared8 = await settled("prepare r_8 at 60,000 ms", () =>
      prepareCall(deps, inputFor(rig.ctx, { runId: "r_8" })),
    );
    const afterSix = rig.fake.calls().length;
    rig.clock.set(T_PLUS_120001);
    await rejectsLlm(sendCall(deps, prepared8, { callId: "s7", attempt: 1 }), "LLM_REQUEST_INVALID", {
      reason: "expired",
    });
    assert.equal(rig.fake.calls().length, afterSix, "the expired send reached no fake call");
  } finally {
    await rig.close();
  }
});

test("C-5c9fdba7 S8 the send options reach the gateway only when given", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const engine = await engineWith([P_ALLOW], 401);
    const double = doubleGateway();
    const deps = depsFor(db, engine, double.gateway, fixedClock(T0));

    const first = await settled("callProvider without options", () =>
      callProvider(deps, inputFor(a, { runId: "r_10" }), { callId: "s8a", attempt: 1 }),
    );
    assert.equal(first.status, 200);

    const ac = new AbortController();
    const second = await settled("callProvider with options", () =>
      callProvider(deps, inputFor(a, { runId: "r_11" }), {
        callId: "s8b",
        attempt: 1,
        signal: ac.signal,
        limits: { maxBytes: 2048 },
      }),
    );
    assert.equal(second.status, 200);

    assert.deepEqual(
      double.options,
      [{}, { signal: ac.signal, limits: { maxBytes: 2048 } }],
      "the options are exactly what was given",
    );
  } finally {
    await db.close();
  }
});

test("C-5c9fdba7 S9 the index exports the path and a denied call sends nothing", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);

    const mod = (await import("./index.ts")) as unknown as Record<string, unknown>;
    for (const name of [
      "collectEvents",
      "parseSse",
      "invokeLlmRequest",
      "prepareCall",
      "sendCall",
      "callProvider",
      "defaultAdapters",
    ]) {
      assert.equal(typeof mod[name], "function", `${name} is exported`);
    }
    assert.equal(typeof mod["anthropicProvider"], "object", "anthropicProvider is exported");

    const engine = await engineWith([], 501);
    const double = doubleGateway();
    const deps = depsFor(db, engine, double.gateway, fixedClock(T0));
    await assert.rejects(
      callProvider(deps, inputFor(a, { runId: "r_12" }), { callId: "ok", attempt: 1 }),
      (error: unknown) => {
        assert.ok(error instanceof LlmError, "LLM_DENIED is an LlmError");
        assert.equal(error.code, "LLM_DENIED");
        assert.deepEqual(Object.keys(error.details).sort(), ["decisionId", "reasons"]);
        assert.equal(error.details["reasons"], "");
        assert.equal(typeof error.details["decisionId"], "string");
        return true;
      },
    );
    assert.equal(double.options.length, 0, "the double saw no send");
  } finally {
    await db.close();
  }
});

assert.equal(typeof sendCall, "function");
assert.equal(RQ_A.length, 110);
