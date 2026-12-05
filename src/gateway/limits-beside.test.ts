import assert from "node:assert/strict";
import { mock, test } from "node:test";

import { Secret } from "../config/index.ts";
import type { EgressConfig } from "../config/index.ts";
import { fixedClock } from "../core/index.ts";
import { createLogger } from "../observability/index.ts";
import { issuedPermit, recordingFetch } from "../../test/support/gateway-kit.ts";
import { createGateway } from "./client.ts";
import { GATEWAY_LIMITS, GatewayError, STREAM_LIMITS } from "./types.ts";
import type { GatewayErrorCode, OutboundRequest } from "./types.ts";

const BROKER_TOKEN = "bt-" + "secret-" + "4d2a";
const JWT = "jwt-" + "secret-" + "8a1c";
const MAX_RESPONSE_BYTES = 1048576;
const TIMEOUT_MS = 30000;

const TAG = { tenantId: "tenant_a", runId: "r_1", nodeId: "lookup", attempt: 1 };

const BODY = new TextEncoder().encode('{"vendor_name":"ACME"}');

const REQ: OutboundRequest = {
  method: "POST",
  origin: "https://tools.fake.test",
  path: "/v1/lookup?id=7",
  headers: { "x-caller": "2" },
  body: BODY,
};

const CFG: EgressConfig = {
  brokerUrl: "http://broker.internal:8081",
  proxyUrl: "http://kong.internal:8000/v1/call",
  brokerToken: new Secret(BROKER_TOKEN),
  agentId: "ursitoare-engine",
  vault: null,
};

const CFG2 = { ...CFG, ...{ streamMaxBytes: 2097152 } };

function tokenAnswer(): Response {
  return new Response(JSON.stringify({ token: JWT, expires_at: 1793959260 }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function silentLogger() {
  return createLogger({
    level: "silent",
    destination: { write(_line: string): void {} },
  });
}

function clock(): ReturnType<typeof fixedClock> {
  return fixedClock("2026-11-06T10:00:00.000Z");
}

function errorIs(code: GatewayErrorCode, details: Record<string, string> = {}) {
  return (error: unknown): boolean => {
    assert.ok(error instanceof GatewayError, "a GatewayError");
    assert.equal(error.code, code);
    assert.deepEqual(error.details, details);
    return true;
  };
}

test("C-79fef437 the stream limits sit beside the buffered ones and the stream cap leaves send alone", async () => {
  assert.deepEqual({ ...STREAM_LIMITS }, {
    headerTimeoutMs: 45000,
    streamBudgetMs: 150000,
    idleTimeoutMs: 30000,
    maxBytes: 8388608,
  });
  assert.deepEqual({ ...GATEWAY_LIMITS }, {
    maxResponseBytes: 1048576,
    timeoutMs: 30000,
    selfCheckTimeoutMs: 5000,
  });

  const index = await import("./index.ts");
  assert.deepEqual({ ...index.GATEWAY_LIMITS }, { ...GATEWAY_LIMITS });
  const exported = index as { STREAM_LIMITS?: typeof STREAM_LIMITS };
  assert.ok(exported.STREAM_LIMITS !== undefined, "index exports STREAM_LIMITS");
  assert.deepEqual({ ...exported.STREAM_LIMITS }, {
    headerTimeoutMs: 45000,
    streamBudgetMs: 150000,
    idleTimeoutMs: 30000,
    maxBytes: 8388608,
  });

  const p = await issuedPermit();

  const atLimit = recordingFetch([
    tokenAnswer(),
    new Response(new Uint8Array(MAX_RESPONSE_BYTES), { status: 200 }),
  ]);
  const atLimitGateway = createGateway(CFG2, {
    clock: clock(),
    logger: silentLogger(),
    fetch: atLimit.fetch,
  });
  const atLimitToken = await atLimitGateway.requestToken(p, TAG);
  const answered = await atLimitGateway.send(p, REQ, atLimitToken, TAG);
  assert.equal(answered.status, 200);
  assert.equal(answered.body.length, MAX_RESPONSE_BYTES);

  const overLimit = recordingFetch([
    tokenAnswer(),
    new Response(new Uint8Array(MAX_RESPONSE_BYTES + 1), { status: 200 }),
  ]);
  const overLimitGateway = createGateway(CFG2, {
    clock: clock(),
    logger: silentLogger(),
    fetch: overLimit.fetch,
  });
  const overLimitToken = await overLimitGateway.requestToken(p, TAG);
  await assert.rejects(
    overLimitGateway.send(p, REQ, overLimitToken, TAG),
    errorIs("GATEWAY_RESPONSE_TOO_LARGE", { limit: String(MAX_RESPONSE_BYTES) }),
  );

  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const calls: { url: string; init: RequestInit }[] = [];
    let count = 0;
    const fetchFn = (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      const url =
        typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      calls.push({ url, init: init ?? {} });
      count += 1;
      if (count === 1) return Promise.resolve(tokenAnswer());
      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal === undefined || signal === null) {
          reject(new Error("the client passed no signal"));
          return;
        }
        const fail = (): void => {
          reject(signal.reason);
        };
        if (signal.aborted) fail();
        else signal.addEventListener("abort", fail, { once: true });
      });
    };
    const neverGateway = createGateway(CFG2, {
      clock: clock(),
      logger: silentLogger(),
      fetch: fetchFn as typeof fetch,
    });
    const neverToken = await neverGateway.requestToken(p, TAG);

    let settled = false;
    const send = neverGateway.send(p, REQ, neverToken, TAG);
    send.then(
      () => {
        settled = true;
      },
      () => {
        settled = true;
      },
    );
    await new Promise<void>((resolve) => setImmediate(resolve));

    const signal = calls[1]?.init.signal;
    assert.ok(signal instanceof AbortSignal, "the send carries a signal");
    mock.timers.tick(TIMEOUT_MS - 1);
    await new Promise<void>((resolve) => setImmediate(resolve));
    assert.equal(signal.aborted, false, "not aborted before thirty seconds");
    mock.timers.tick(1);
    await new Promise<void>((resolve) => setImmediate(resolve));
    assert.equal(signal.aborted, true, "aborted at thirty seconds");

    await assert.rejects(send, errorIs("GATEWAY_UNAVAILABLE", { stage: "send" }));
    assert.equal(settled, true, "the send settled at the timeout");
  } finally {
    mock.timers.reset();
  }
});
