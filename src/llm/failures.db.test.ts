import assert from "node:assert/strict";
import { test } from "node:test";

import { Secret } from "../config/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import { createGateway, createVaultWriter, mintkeyTenantId } from "../gateway/index.ts";
import { GatewayError } from "../gateway/index.ts";
import type {
  BrokerToken,
  Gateway,
  GatewayResponse,
  GatewayStream,
  OutboundRequest,
} from "../gateway/index.ts";
import { createLogger } from "../observability/index.ts";
import { createPolicyEngine, defaultSrcDir } from "../pdp/index.ts";
import type { PrincipalEntity } from "../pdp/index.ts";
import { startFakeEgress } from "../../test/support/fake-egress/index.ts";
import { startFakeLlm } from "../../test/support/fake-llm/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { defaultAdapters } from "./adapters.ts";
import { collectEvents } from "./types.ts";
import type { LlmEvent, LlmRequest } from "./types.ts";
import { LlmError } from "./errors.ts";
import type { LlmErrorCode } from "./errors.ts";
import { callProvider } from "./egress.ts";
import type { LlmCallDeps, LlmCallInput } from "./egress.ts";
import type { LlmProviderRecord } from "./providers.ts";

assert.equal(typeof callProvider, "function");
assert.equal(typeof collectEvents, "function");

const T0 = "2026-12-01T10:00:00.000Z";
const ORIGIN = "https://llm.fake.test";
const S1 = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e11";
const MARKER = "MARKER-7f3a";
const CREDENTIAL_VALUE = "kv-" + "anthropic-" + "7c1d";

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
  system: "S-A " + MARKER,
  messages: [{ role: "user", content: "U-A " + MARKER }],
  maxTokens: 64,
};

const encoder = new TextEncoder();

function ev(type: string, data: unknown): string {
  return "event: " + type + "\ndata: " + JSON.stringify(data) + "\n\n";
}

const START = ev("message_start", {
  type: "message_start",
  message: {
    id: "msg_fake_1",
    type: "message",
    role: "assistant",
    content: [],
    model: "claude-x",
    stop_reason: null,
    stop_sequence: null,
    usage: { input_tokens: 11, output_tokens: 1 },
  },
});

function snapshot(model: string): string {
  return ev("message_start", {
    type: "message_start",
    message: {
      id: "msg_" + model,
      type: "message",
      role: "assistant",
      content: [],
      model,
      stop_reason: null,
      stop_sequence: null,
    },
  });
}

function silentLogger() {
  return createLogger({ level: "silent", destination: { write(_line: string): void {} } });
}

function engineWith(texts: readonly string[], start: number) {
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

function depsWith(db: TestDatabase, policy: LlmCallDeps["policy"], gateway: Gateway): LlmCallDeps {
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
    clock: fixedClock(T0),
  };
}

interface StreamControl {
  cancelCount: number;
  pulls: number;
}

function emptyBody(control: StreamControl): ReadableStream<Uint8Array> {
  let closed = false;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      control.pulls += 1;
      if (closed) return;
      closed = true;
      controller.close();
    },
  });
}

function bodyWithBytes(control: StreamControl, bytes: Uint8Array): ReadableStream<Uint8Array> {
  let sent = false;
  return new ReadableStream({ type: "bytes",
    pull(controller) {
      control.pulls += 1;
      if (sent) {
        controller.close();
        return;
      }
      sent = true;
      if (bytes.byteLength === 0) controller.close();
      else controller.enqueue(bytes);
    },
  });
}

function failingBody(
  control: StreamControl,
  first: Uint8Array,
  error: unknown,
): ReadableStream<Uint8Array> {
  let step = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      control.pulls += 1;
      if (step === 0) {
        step = 1;
        controller.enqueue(first);
        return;
      }
      controller.error(error);
    },
  });
}

function gatewayForStream(
  control: StreamControl,
  status: number,
  body: ReadableStream<Uint8Array>,
  seen: OutboundRequest[],
): Gateway {
  return {
    async requestToken(): Promise<BrokerToken> {
      return { serviceId: S1, expiresAt: 1 };
    },
    async send(): Promise<GatewayResponse> {
      throw new Error("unused");
    },
    async sendStream(_permit, request): Promise<GatewayStream> {
      seen.push(request);
      return {
        status,
        headers: {},
        body,
        cancel: async () => {
          control.cancelCount += 1;
        },
      };
    },
  };
}

interface RejectControl {
  tokenCalls: number;
  streamCalls: number;
}

function rejectingGateway(
  error: unknown,
  where: "token" | "stream",
  control: RejectControl,
): Gateway {
  return {
    async requestToken(): Promise<BrokerToken> {
      control.tokenCalls += 1;
      if (where === "token") throw error;
      return { serviceId: S1, expiresAt: 1 };
    },
    async send(): Promise<GatewayResponse> {
      throw new Error("unused");
    },
    async sendStream(): Promise<GatewayStream> {
      control.streamCalls += 1;
      throw error;
    },
  };
}

async function settle<T>(what: string, fn: () => Promise<T>): Promise<T> {
  let value: T | undefined;
  let done = false;
  await assert.doesNotReject(async () => {
    value = await fn();
    done = true;
  }, what);
  assert.ok(done, `${what} resolved`);
  return value as T;
}

async function expectLlm(
  promise: Promise<unknown>,
  code: LlmErrorCode,
  details: Record<string, string>,
  marker?: string,
): Promise<void> {
  await assert.rejects(promise, (error: unknown) => {
    assert.ok(error instanceof LlmError, `expected LlmError ${code}, got ${String(error)}`);
    assert.equal(error.code, code);
    assert.deepEqual(error.details, details);
    if (marker !== undefined) {
      assert.ok(!error.message.includes(marker), "the message carries no marker");
      assert.ok(!JSON.stringify(error.details).includes(marker), "the details carry no marker");
    }
    return true;
  });
}

async function firstEvent(events: AsyncIterable<LlmEvent>): Promise<LlmEvent | undefined> {
  let first: LlmEvent | undefined;
  let read = false;
  await assert.doesNotReject(async () => {
    for await (const event of events) {
      first = event;
      read = true;
      break;
    }
  }, "the first event is read");
  assert.ok(read, "the stream yielded an event");
  return first;
}

interface RealRig {
  db: TestDatabase;
  ctx: TenantContext;
  gateway: Gateway;
  close(): Promise<void>;
}

async function startRealRig(): Promise<RealRig> {
  const db = await withTestDatabase();
  const { a } = await seedTwoTenants(db);
  const clock = fixedClock(T0);
  const fake = await startFakeLlm({
    fallback: { text: "hello world", usage: { input: 11, output: 2 } },
  });
  const egress = await startFakeEgress({ now: () => clock.now() });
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
      value: encoder.encode(CREDENTIAL_VALUE),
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
      { clock, logger: silentLogger() },
    );
    let closed = false;
    return {
      db,
      ctx: a,
      gateway,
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

test("C-70a0fdc2 F1 and F2 statuses map to codes and answered statuses are answered", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const engine = await engineWith([P_ALLOW], 1);
    const errorStatuses: readonly (readonly [number, LlmErrorCode])[] = [
      [199, "LLM_PROVIDER_ERROR"],
      [301, "LLM_PROVIDER_ERROR"],
      [302, "LLM_PROVIDER_ERROR"],
      [400, "LLM_PROVIDER_ERROR"],
      [404, "LLM_PROVIDER_ERROR"],
      [500, "LLM_PROVIDER_ERROR"],
      [503, "LLM_PROVIDER_ERROR"],
      [401, "LLM_PROVIDER_REFUSED"],
      [403, "LLM_PROVIDER_REFUSED"],
      [429, "LLM_RATE_LIMITED"],
    ];

    for (const [status, code] of errorStatuses) {
      const control: StreamControl = { cancelCount: 0, pulls: 0 };
      const seen: OutboundRequest[] = [];
      const body = bodyWithBytes(control, encoder.encode('{"error":"' + MARKER + '"}'));
      const deps = depsWith(db, engine, gatewayForStream(control, status, body, seen));
      await expectLlm(
        callProvider(deps, inputFor(a), { callId: `st${status}`, attempt: 1 }),
        code,
        { status: String(status) },
        MARKER,
      );
      assert.equal(control.cancelCount, 1, `status ${status} cancels the body once`);
      assert.equal(control.pulls, 0, `status ${status} never reads the body`);
      assert.equal(seen.length, 1, "the double saw one request");
      const request = seen[0];
      assert.ok(request !== undefined, "the request was recorded");
      const sentText = new TextDecoder().decode(request.body ?? new Uint8Array());
      assert.ok(sentText.includes(MARKER), "the marker is in the request body");
    }

    for (const status of [200, 204]) {
      const control: StreamControl = { cancelCount: 0, pulls: 0 };
      const deps = depsWith(
        db,
        engine,
        gatewayForStream(control, status, emptyBody(control), []),
      );
      const outcome = await settle(`status ${status} is answered`, () =>
        callProvider(deps, inputFor(a), { callId: `ok${status}`, attempt: 1 }),
      );
      assert.equal(outcome.status, status, `status ${status} is answered`);
      if (status === 204) {
        await expectLlm(
          collectEvents(outcome.events),
          "LLM_STREAM_INVALID",
          { reason: "no_stop" },
          MARKER,
        );
      }
    }
  } finally {
    await db.close();
  }
});

test("C-70a0fdc2 F3 and F4 token and send rejects map to unavailable stages", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const engine = await engineWith([P_ALLOW], 101);

    const tokenUnavailable = new GatewayError("GATEWAY_UNAVAILABLE", "token " + MARKER, {
      stage: "token",
    });
    const first: RejectControl = { tokenCalls: 0, streamCalls: 0 };
    const firstDeps = depsWith(db, engine, rejectingGateway(tokenUnavailable, "token", first));
    await expectLlm(
      callProvider(firstDeps, inputFor(a), { callId: "f3a", attempt: 1 }),
      "LLM_UNAVAILABLE",
      { stage: "token" },
      MARKER,
    );
    assert.equal(first.tokenCalls, 1, "the token was requested");
    assert.equal(first.streamCalls, 0, "the stream was not requested");

    const tokenRefused = new GatewayError("GATEWAY_TOKEN_REFUSED", "refused " + MARKER);
    const second: RejectControl = { tokenCalls: 0, streamCalls: 0 };
    const secondDeps = depsWith(db, engine, rejectingGateway(tokenRefused, "token", second));
    await expectLlm(
      callProvider(secondDeps, inputFor(a), { callId: "f3b", attempt: 1 }),
      "LLM_UNAVAILABLE",
      { stage: "token" },
      MARKER,
    );
    assert.equal(second.streamCalls, 0, "the stream was not requested");

    for (const stage of ["header", "send"]) {
      const error = new GatewayError("GATEWAY_UNAVAILABLE", stage + " " + MARKER, { stage });
      const control: RejectControl = { tokenCalls: 0, streamCalls: 0 };
      const deps = depsWith(db, engine, rejectingGateway(error, "stream", control));
      await expectLlm(
        callProvider(deps, inputFor(a), { callId: `f4${stage}`, attempt: 1 }),
        "LLM_UNAVAILABLE",
        { stage },
        MARKER,
      );
      assert.equal(control.tokenCalls, 1, "the token was requested");
      assert.equal(control.streamCalls, 1, "the stream was requested");
    }
  } finally {
    await db.close();
  }
});

test("C-70a0fdc2 F5 and F6 permit and invalid rejects map to their codes", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const engine = await engineWith([P_ALLOW], 201);

    for (const error of [
      new GatewayError("GATEWAY_PERMIT_MISMATCH", "mismatch " + MARKER, { field: "path" }),
      new GatewayError("GATEWAY_PERMIT_FOREIGN", "foreign " + MARKER),
    ]) {
      const control: RejectControl = { tokenCalls: 0, streamCalls: 0 };
      const deps = depsWith(db, engine, rejectingGateway(error, "stream", control));
      await expectLlm(
        callProvider(deps, inputFor(a), { callId: "f5", attempt: 1 }),
        "LLM_UNAVAILABLE",
        { stage: "permit" },
        MARKER,
      );
      assert.equal(control.streamCalls, 1, "the stream was requested");
    }

    const invalid = new GatewayError("GATEWAY_INVALID", "invalid " + MARKER, { reason: "limits" });
    const invalidControl: RejectControl = { tokenCalls: 0, streamCalls: 0 };
    await expectLlm(
      callProvider(
        depsWith(db, engine, rejectingGateway(invalid, "stream", invalidControl)),
        inputFor(a),
        { callId: "f6a", attempt: 1 },
      ),
      "LLM_REQUEST_INVALID",
      { reason: "limits" },
      MARKER,
    );

    const plain = new TypeError("boom " + MARKER);
    const plainControl: RejectControl = { tokenCalls: 0, streamCalls: 0 };
    await expectLlm(
      callProvider(
        depsWith(db, engine, rejectingGateway(plain, "stream", plainControl)),
        inputFor(a),
        { callId: "f6b", attempt: 1 },
      ),
      "LLM_UNAVAILABLE",
      { stage: "send" },
      MARKER,
    );
  } finally {
    await db.close();
  }
});

test("C-70a0fdc2 F7a idle and budget map and an early break cancels once", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const engine = await engineWith([P_ALLOW], 301);

    for (const stage of ["idle", "budget"]) {
      const control: StreamControl = { cancelCount: 0, pulls: 0 };
      const error = new GatewayError("GATEWAY_UNAVAILABLE", stage + " " + MARKER, { stage });
      const body = failingBody(control, encoder.encode(START), error);
      const deps = depsWith(db, engine, gatewayForStream(control, 200, body, []));
      const outcome = await settle(`status 200 for ${stage}`, () =>
        callProvider(deps, inputFor(a), { callId: `f7${stage}`, attempt: 1 }),
      );
      assert.equal(outcome.status, 200);
      await expectLlm(
        collectEvents(outcome.events),
        "LLM_UNAVAILABLE",
        { stage },
        MARKER,
      );
      assert.ok(control.cancelCount >= 1, "the stream is cancelled when events end");
    }

    const control: StreamControl = { cancelCount: 0, pulls: 0 };
    const body = bodyWithBytes(control, encoder.encode(snapshot("m1") + snapshot("m2")));
    const deps = depsWith(db, engine, gatewayForStream(control, 200, body, []));
    const outcome = await settle("status 200 for the break", () =>
      callProvider(deps, inputFor(a), { callId: "f8", attempt: 1 }),
    );
    const first = await firstEvent(outcome.events);
    assert.deepEqual(first, { type: "snapshot", model: "m1" }, "the first snapshot is yielded");
    assert.equal(control.cancelCount, 1, "the break cancels the stream once");
    await settle("outcome cancel", () => outcome.cancel());
    assert.equal(control.cancelCount, 2, "the explicit cancel cancels again");
  } finally {
    await db.close();
  }
});

test("C-70a0fdc2 F7b too large and body map and a real break cancels once", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const engine = await engineWith([P_ALLOW], 401);

    const tooLarge = new GatewayError("GATEWAY_RESPONSE_TOO_LARGE", "large " + MARKER, {
      limit: "8",
    });
    const tooLargeControl: StreamControl = { cancelCount: 0, pulls: 0 };
    const tooLargeDeps = depsWith(
      db,
      engine,
      gatewayForStream(
        tooLargeControl,
        200,
        failingBody(tooLargeControl, encoder.encode(START), tooLarge),
        [],
      ),
    );
    const tooLargeOutcome = await settle("status 200 for too large", () =>
      callProvider(tooLargeDeps, inputFor(a), { callId: "f7large", attempt: 1 }),
    );
    await expectLlm(
      collectEvents(tooLargeOutcome.events),
      "LLM_STREAM_INVALID",
      { reason: "too_large" },
      MARKER,
    );
    assert.ok(tooLargeControl.cancelCount >= 1, "the stream is cancelled");

    const bodyError = new Error("x " + MARKER);
    const bodyControl: StreamControl = { cancelCount: 0, pulls: 0 };
    const bodyDeps = depsWith(
      db,
      engine,
      gatewayForStream(
        bodyControl,
        200,
        failingBody(bodyControl, encoder.encode(START), bodyError),
        [],
      ),
    );
    const bodyOutcome = await settle("status 200 for the body failure", () =>
      callProvider(bodyDeps, inputFor(a), { callId: "f7body", attempt: 1 }),
    );
    await expectLlm(
      collectEvents(bodyOutcome.events),
      "LLM_UNAVAILABLE",
      { stage: "body" },
      MARKER,
    );
    assert.ok(bodyControl.cancelCount >= 1, "the stream is cancelled");
  } finally {
    await db.close();
  }

  const rig = await startRealRig();
  try {
    const engine = await engineWith([P_ALLOW], 501);
    const deps = depsWith(rig.db, engine, rig.gateway);
    const outcome = await settle("real call answers", () =>
      callProvider(deps, inputFor(rig.ctx), { callId: "f9", attempt: 1 }),
    );
    assert.equal(outcome.status, 200, "the real gateway answers 200");
    const first = await firstEvent(outcome.events);
    assert.deepEqual(
      first,
      { type: "snapshot", model: "claude-x" },
      "the first real event is the snapshot",
    );
    await settle("real cancel resolves", () => outcome.cancel());
  } finally {
    await rig.close();
  }
});
