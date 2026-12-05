import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { inspect } from "node:util";

import { Secret } from "../config/index.ts";
import type { EgressConfig } from "../config/index.ts";
import { fixedClock } from "../core/index.ts";
import type { Logger } from "../observability/index.ts";
import { captureLogger, issuedPermit } from "../../test/support/gateway-kit.ts";
import type { Permit } from "../pdp/index.ts";
import { createGateway } from "./client.ts";
import { GatewayError } from "./types.ts";
import type { BrokerToken, CallTag, Gateway, GatewayErrorCode, OutboundRequest } from "./types.ts";

const S1 = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e01";
const BROKER_TOKEN = "bt-" + "secret-" + "4d2a";
const JWT = "jwt-" + "secret-" + "8a1c";
const LIN = "lin_1:classify:0:0:1:0";
const T0 = "2026-11-06T10:00:00.000Z";

const TAG: CallTag = {
  tenantId: "tenant_a",
  runId: "r_1",
  nodeId: "lookup",
  attempt: 1,
  callId: LIN,
};

const REQ: OutboundRequest = {
  method: "POST",
  origin: "https://tools.fake.test",
  path: "/v1/lookup?id=7",
  headers: { "x-caller": "hdr-value-3b7d" },
  body: new TextEncoder().encode('{"vendor_name":"ACME"}'),
};

const CFG: EgressConfig = {
  brokerUrl: "http://broker.internal:8081",
  proxyUrl: "http://kong.internal:8000/v1/call",
  brokerToken: new Secret(BROKER_TOKEN),
  agentId: "ursitoare-engine",
  vault: null,
};

type Line = Record<string, unknown>;
type Outcome<T> = { state: "pending" } | { state: "value"; value: T } | { state: "error"; error: unknown };
type Answer = Response | Error;

interface Rig {
  gateway: Gateway;
  permit: Permit;
  token: BrokerToken;
  calls: { url: string; init: RequestInit }[];
}

interface Source {
  body: ReadableStream<Uint8Array>;
  push(value: string): void;
  cancelled(): boolean;
}

const TL: Line = {
  level: 30,
  stage: "token",
  serviceId: S1,
  status: 200,
  ms: 0,
  runId: "r_1",
  nodeId: "lookup",
  msg: "gateway token request",
};

function ST(status: number): Line {
  return {
    level: 30,
    stage: "stream",
    method: "POST",
    host: "tools.fake.test",
    path: "/v1/lookup",
    status,
    ms: 0,
    runId: "r_1",
    nodeId: "lookup",
    msg: "gateway stream",
  };
}

function W(code: GatewayErrorCode, details: Record<string, string>): Line {
  return {
    level: 40,
    stage: "stream",
    code,
    details,
    runId: "r_1",
    nodeId: "lookup",
    msg: "gateway call failed",
  };
}

const EXPECTED: Line[] = [
  TL,
  ST(200),
  TL,
  ST(429),
  TL,
  ST(200),
  W("GATEWAY_UNAVAILABLE", { stage: "idle" }),
  TL,
  W("GATEWAY_PERMIT_MISMATCH", { field: "method" }),
  TL,
  W("GATEWAY_UNAVAILABLE", { stage: "send" }),
  TL,
  ST(200),
  W("GATEWAY_RESPONSE_TOO_LARGE", { limit: "4" }),
  TL,
  ST(200),
];

const FORBIDDEN = [
  BROKER_TOKEN,
  JWT,
  "vendor_name",
  "resp-body-5f6e",
  "hdr-value-3b7d",
  "Bearer",
  "id=7",
  LIN,
];

function flush(): Promise<void> {
  return new Promise<void>((resolve) => {
    setImmediate(resolve);
  });
}

async function tick(ms: number): Promise<void> {
  mock.timers.tick(ms);
  await flush();
}

function settle<T>(p: Promise<T>): Promise<Outcome<T>> {
  const done = p.then(
    (value): Outcome<T> => ({ state: "value", value }),
    (error: unknown): Outcome<T> => ({ state: "error", error }),
  );
  const waited = flush()
    .then(flush)
    .then((): Outcome<T> => ({ state: "pending" }));
  return Promise.race([done, waited]);
}

function errorIs(code: GatewayErrorCode, details: Record<string, string>) {
  return (error: unknown): boolean => {
    assert.ok(error instanceof GatewayError, "a GatewayError");
    assert.equal(error.code, code);
    assert.deepEqual(error.details, details);
    return true;
  };
}

function expectError(
  result: Outcome<unknown>,
  code: GatewayErrorCode,
  details: Record<string, string>,
  label: string,
): GatewayError {
  assert.equal(result.state, "error", `${label}: the read rejects`);
  if (result.state === "error") {
    errorIs(code, details)(result.error);
    return result.error as GatewayError;
  }
  throw new Error("unreachable");
}

function tokenAnswer(): Response {
  return new Response(JSON.stringify({ token: JWT, expires_at: 1793959260 }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function source(): Source {
  const encoder = new TextEncoder();
  let controller: ReadableStreamDefaultController<Uint8Array> | undefined;
  let cancelled = false;
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
    cancel() {
      cancelled = true;
    },
  });
  return {
    body,
    push(value: string): void {
      controller?.enqueue(encoder.encode(value));
    },
    cancelled: () => cancelled,
  };
}

function streamAnswer(src: Source): Response {
  return new Response(src.body, { status: 200 });
}

async function step(logger: Logger, answers: Answer[]): Promise<Rig> {
  const calls: { url: string; init: RequestInit }[] = [];
  const queue = [...answers];
  const fetchFn = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, init: init ?? {} });
    const answer = queue.shift();
    if (answer === undefined) throw new Error("scripted: no answer queued");
    if (answer instanceof Error) throw answer;
    return answer;
  };
  const gateway = createGateway(CFG, {
    clock: fixedClock(T0),
    logger,
    fetch: fetchFn as typeof fetch,
  });
  const permit = await issuedPermit();
  const token = await gateway.requestToken(permit, TAG);
  return { gateway, permit, token, calls };
}

test("C-ada5ea25 the stream logs one info line at the status line and one warn per failure, with no secret", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const captured = captureLogger();
    const errors: GatewayError[] = [];

    const one = await step(captured.logger, [tokenAnswer(), new Response("resp-body-5f6e", { status: 200 })]);
    assert.equal(typeof one.gateway.sendStream, "function", "sendStream is a function");
    const first = await one.gateway.sendStream(one.permit, REQ, one.token, TAG);
    assert.equal(first.status, 200, "step 1 the status is returned");
    const firstRead = await settle(first.body.getReader().read());
    assert.equal(firstRead.state, "value", "step 1 the body yields a chunk");
    if (firstRead.state === "value") {
      assert.equal(new TextDecoder().decode(firstRead.value.value), "resp-body-5f6e");
    }

    const two = await step(captured.logger, [tokenAnswer(), new Response(null, { status: 429 })]);
    const second = await two.gateway.sendStream(two.permit, REQ, two.token, TAG);
    assert.equal(second.status, 429, "step 2 the status is returned");
    const secondRead = await settle(second.body.getReader().read());
    assert.equal(secondRead.state, "value", "step 2 the first read settles");
    if (secondRead.state === "value") assert.equal(secondRead.value.done, true, "step 2 the body is done");

    const idleSource = source();
    const three = await step(captured.logger, [tokenAnswer(), streamAnswer(idleSource)]);
    const third = await three.gateway.sendStream(three.permit, REQ, three.token, TAG);
    assert.equal(third.status, 200, "step 3 the status is returned");
    const idleRead = third.body.getReader().read();
    assert.equal((await settle(idleRead)).state, "pending", "step 3 the read waits before the idle limit");
    await tick(30000);
    errors.push(expectError(await settle(idleRead), "GATEWAY_UNAVAILABLE", { stage: "idle" }, "step 3"));

    const four = await step(captured.logger, [tokenAnswer()]);
    await assert.rejects(
      four.gateway.sendStream(four.permit, { ...REQ, method: "PUT" }, four.token, TAG),
      errorIs("GATEWAY_PERMIT_MISMATCH", { field: "method" }),
      "step 4 the PUT is refused",
    );
    assert.equal(four.calls.length, 1, "step 4 the refused PUT sent nothing");

    const five = await step(captured.logger, [tokenAnswer(), new TypeError("fetch failed " + JWT)]);
    await assert.rejects(
      five.gateway.sendStream(five.permit, REQ, five.token, TAG),
      errorIs("GATEWAY_UNAVAILABLE", { stage: "send" }),
      "step 5 the failed fetch is refused",
    );

    const six = await step(captured.logger, [tokenAnswer(), new Response("abcde", { status: 200 })]);
    const capped = await six.gateway.sendStream(six.permit, REQ, six.token, TAG, {
      limits: { maxBytes: 4 },
    });
    assert.equal(capped.status, 200, "step 6 the status is returned");
    errors.push(
      expectError(
        await settle(capped.body.getReader().read()),
        "GATEWAY_RESPONSE_TOO_LARGE",
        { limit: "4" },
        "step 6",
      ),
    );

    const cancelSource = source();
    const seven = await step(captured.logger, [tokenAnswer(), streamAnswer(cancelSource)]);
    const cancelled = await seven.gateway.sendStream(seven.permit, REQ, seven.token, TAG);
    assert.equal(cancelled.status, 200, "step 7 the status is returned");
    const stopping = await settle(cancelled.cancel());
    assert.equal(stopping.state, "value", "step 7 the cancel resolves");
    assert.equal(stopping.state === "value" ? stopping.value : undefined, undefined);
    await flush();

    const lines = captured.lines().map((line) => {
      const { time: _time, service: _service, pid: _pid, hostname: _hostname, v: _v, ...rest } = line;
      return rest;
    });
    assert.deepEqual(lines, EXPECTED, "the 16 lines are the token, stream and failure lines in order");

    const joined = captured.lines().map((line) => JSON.stringify(line)).join("\n");
    for (const needle of FORBIDDEN) {
      assert.ok(!joined.includes(needle), `no captured line holds ${needle}`);
    }
    assert.equal(errors.length, 4, "the four body errors are captured");
    for (const error of errors) {
      for (const needle of FORBIDDEN) {
        assert.ok(!error.message.includes(needle), `the error message holds no ${needle}`);
        assert.ok(!JSON.stringify(error.details).includes(needle), `the details hold no ${needle}`);
        assert.ok(!inspect(error, { depth: 10 }).includes(needle), `the inspected error holds no ${needle}`);
      }
      assert.equal(error.cause, undefined, "the error carries no cause");
    }
  } finally {
    mock.timers.reset();
  }
});
