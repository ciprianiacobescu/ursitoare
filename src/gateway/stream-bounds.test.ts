import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { inspect } from "node:util";

import { Secret } from "../config/index.ts";
import type { EgressConfig } from "../config/index.ts";
import { fixedClock } from "../core/index.ts";
import { createLogger } from "../observability/index.ts";
import { issuedPermit } from "../../test/support/gateway-kit.ts";
import { createGateway } from "./client.ts";
import { GatewayError } from "./types.ts";
import type { CallTag, Gateway, GatewayErrorCode, OutboundRequest } from "./types.ts";

const BROKER_TOKEN = "bt-" + "secret-" + "4d2a";
const JWT = "jwt-" + "secret-" + "8a1c";
const T0 = "2026-11-06T10:00:00.000Z";

const TAG: CallTag = { tenantId: "tenant_a", runId: "r_1", nodeId: "lookup", attempt: 1 };

const REQ: OutboundRequest = {
  method: "POST",
  origin: "https://tools.fake.test",
  path: "/v1/lookup?id=7",
  headers: { "x-caller": "2" },
  body: new TextEncoder().encode('{"vendor_name":"ACME"}'),
};

const CFG: EgressConfig = {
  brokerUrl: "http://broker.internal:8081",
  proxyUrl: "http://kong.internal:8000/v1/call",
  brokerToken: new Secret(BROKER_TOKEN),
  agentId: "ursitoare-engine",
  vault: null,
};
const CFG2: EgressConfig = { ...CFG, streamMaxBytes: 2097152 };

type Outcome<T> = { value: T } | { error: unknown } | "pending";
type Answer = Response | Error | ((init: RequestInit) => Promise<Response>);
type Calls = { url: string; init: RequestInit }[];

function flush(): Promise<void> {
  return new Promise<void>((resolve) => {
    setImmediate(resolve);
  });
}

function outcome<T>(p: Promise<T>): Promise<Outcome<T>> {
  return Promise.race([
    p.then((value): Outcome<T> => ({ value }), (error): Outcome<T> => ({ error })),
    flush().then(flush).then((): Outcome<T> => "pending"),
  ]);
}

function errorIs(code: GatewayErrorCode, details: Record<string, string> = {}) {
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
): void {
  assert.notEqual(result, "pending", `${label}: the call settled`);
  assert.ok(typeof result === "object" && "error" in result, `${label}: the call rejected`);
  errorIs(code, details)(result.error);
}

function expectValue(result: Outcome<unknown>, label: string): unknown {
  assert.notEqual(result, "pending", `${label}: the call settled`);
  assert.ok(typeof result === "object" && "value" in result, `${label}: the call resolved`);
  return result.value;
}

function silentLogger() {
  return createLogger({
    level: "silent",
    destination: { write(_line: string): void {} },
  });
}

function tokenAnswer(): Response {
  return new Response(JSON.stringify({ token: JWT, expires_at: 1793959260 }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function make(answers: Answer[], config: EgressConfig = CFG): { gateway: Gateway; calls: Calls } {
  const calls: Calls = [];
  const queue = [...answers];
  const fetchFn = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, init: init ?? {} });
    const answer = queue.shift();
    if (answer === undefined) throw new Error("scripted: no answer queued");
    if (answer instanceof Error) throw answer;
    if (typeof answer === "function") return answer(init ?? {});
    return answer;
  };
  const gateway = createGateway(config, {
    clock: fixedClock(T0),
    logger: silentLogger(),
    fetch: fetchFn as typeof fetch,
  });
  return { gateway, calls };
}

interface Source {
  body: ReadableStream<Uint8Array>;
  push(value: readonly number[] | string): void;
  end(): void;
  fail(error: Error): void;
  cancelled(): boolean;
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
  const need = (): ReadableStreamDefaultController<Uint8Array> => {
    if (controller === undefined) throw new Error("source is not started");
    return controller;
  };
  return {
    body,
    push(value: readonly number[] | string): void {
      need().enqueue(typeof value === "string" ? encoder.encode(value) : Uint8Array.from(value));
    },
    end(): void {
      need().close();
    },
    fail(error: Error): void {
      need().error(error);
    },
    cancelled: () => cancelled,
  };
}

function streamAnswer(src: Source, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(src.body, { status, headers });
}

function sizedBody(size: number): ReadableStream<Uint8Array> {
  let left = size;
  const full = new Uint8Array(65536).fill(0x61);
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (left <= 0) {
        controller.close();
        return;
      }
      const amount = Math.min(left, 65536);
      controller.enqueue(full.subarray(0, amount));
      left -= amount;
    },
  });
}

interface Drained {
  bytes: number;
  error?: unknown;
}

async function drain(body: ReadableStream<Uint8Array>): Promise<Drained> {
  const reader = body.getReader();
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
    }
  } catch (error) {
    return { bytes, error };
  }
  return { bytes };
}

interface Held {
  stream(init: RequestInit): Promise<Response>;
  answer(response: Response | Error): void;
}

function held(heeding: boolean): Held {
  let answer: (response: Response | Error) => void = () => {};
  return {
    stream(init: RequestInit): Promise<Response> {
      return new Promise<Response>((resolve, reject) => {
        answer = (response): void => {
          if (response instanceof Error) reject(response);
          else resolve(response);
        };
        const signal = init.signal;
        if (heeding && signal !== undefined && signal !== null) {
          const fail = (): void => {
            reject(signal.reason);
          };
          if (signal.aborted) fail();
          else signal.addEventListener("abort", fail, { once: true });
        }
      });
    },
    answer(response): void {
      answer(response);
    },
  };
}

test("C-c5f637f4 the byte cap is exact and the effective cap follows the option the config then the default", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const rows: {
      name: string;
      size: number;
      maxBytes?: number;
      config: EgressConfig;
      bytes: number;
      limit?: string;
    }[] = [
      { name: "Z1", size: 8388608, config: CFG, bytes: 8388608 },
      { name: "Z2", size: 8388609, config: CFG, bytes: 8388608, limit: "8388608" },
      { name: "Z3", size: 2097152, config: CFG2, bytes: 2097152 },
      { name: "Z4", size: 2097153, config: CFG2, bytes: 2097152, limit: "2097152" },
      { name: "Z5", size: 1000, maxBytes: 1000, config: CFG2, bytes: 1000 },
      { name: "Z6", size: 1001, maxBytes: 1000, config: CFG2, bytes: 1000, limit: "1000" },
      { name: "Z7", size: 3000000, maxBytes: 8388608, config: CFG2, bytes: 3000000 },
    ];

    for (const row of rows) {
      const p = await issuedPermit();
      const g = make([tokenAnswer(), new Response(sizedBody(row.size), { status: 200 })], row.config);
      assert.equal(typeof g.gateway.sendStream, "function", "sendStream is a function");
      const token = await g.gateway.requestToken(p, TAG);
      const stream = await g.gateway.sendStream(
        p,
        REQ,
        token,
        TAG,
        row.maxBytes === undefined ? undefined : { limits: { maxBytes: row.maxBytes } },
      );
      const drained = await outcome(drain(stream.body));
      assert.notEqual(drained, "pending", `${row.name}: the body ends`);
      const got = expectValue(drained, row.name) as Drained;
      if (row.limit === undefined) {
        assert.equal(got.error, undefined, `${row.name}: no error`);
        assert.equal(got.bytes, row.bytes, `${row.name}: every byte is delivered`);
      } else {
        expectError({ error: got.error }, "GATEWAY_RESPONSE_TOO_LARGE", { limit: row.limit }, row.name);
        assert.ok(got.bytes <= Number(row.limit), `${row.name}: no byte past the cap`);
      }
      expectValue(await outcome(stream.cancel()), `${row.name}: cancel`);
    }

    const xsrc = source();
    const xg = make([tokenAnswer(), streamAnswer(xsrc)]);
    const xp = await issuedPermit();
    const xtoken = await xg.gateway.requestToken(xp, TAG);
    const xstream = await xg.gateway.sendStream(xp, REQ, xtoken, TAG, { limits: { maxBytes: 4 } });
    xsrc.push("abc");
    xsrc.push("de");
    const xdrained = expectValue(await outcome(drain(xstream.body)), "X1") as Drained;
    expectError(
      { error: xdrained.error },
      "GATEWAY_RESPONSE_TOO_LARGE",
      { limit: "4" },
      "X1 the crossing chunk is not delivered",
    );
    assert.ok(xdrained.bytes <= 3, "X1 no byte past the cap");
    assert.equal(xsrc.cancelled(), true, "X1 the upstream is cancelled");

    const k1src = source();
    const k1g = make([
      tokenAnswer(),
      new Response(k1src.body, { status: 200, headers: { "content-length": "8388609" } }),
    ]);
    const k1p = await issuedPermit();
    const k1token = await k1g.gateway.requestToken(k1p, TAG);
    const k1stream = await k1g.gateway.sendStream(k1p, REQ, k1token, TAG);
    assert.equal(k1stream.status, 200, "K1 the status is returned");
    assert.equal(k1stream.headers["content-length"], "8388609", "K1 the headers are returned");
    const k1sig = k1g.calls[1]?.init.signal;
    assert.ok(k1sig instanceof AbortSignal, "K1 the stream carries a signal");
    expectError(
      await outcome(k1stream.body.getReader().read()),
      "GATEWAY_RESPONSE_TOO_LARGE",
      { limit: "8388608" },
      "K1 the first read",
    );
    assert.equal(k1src.cancelled(), true, "K1 the upstream is cancelled");
    assert.equal(k1sig.aborted, true, "K1 the signal is aborted");

    const k2g = make([
      tokenAnswer(),
      new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { "content-length": "8388608" } }),
    ]);
    const k2p = await issuedPermit();
    const k2token = await k2g.gateway.requestToken(k2p, TAG);
    const k2stream = await k2g.gateway.sendStream(k2p, REQ, k2token, TAG);
    const k2drained = expectValue(await outcome(drain(k2stream.body)), "K2") as Drained;
    assert.equal(k2drained.error, undefined, "K2 a declared length at the cap does not error");
    assert.equal(k2drained.bytes, 3, "K2 the body is delivered");

    const k3g = make([
      tokenAnswer(),
      new Response(new Uint8Array([7]), { status: 200, headers: { "content-length": "abc" } }),
    ]);
    const k3p = await issuedPermit();
    const k3token = await k3g.gateway.requestToken(k3p, TAG);
    const k3stream = await k3g.gateway.sendStream(k3p, REQ, k3token, TAG);
    const k3drained = expectValue(await outcome(drain(k3stream.body)), "K3") as Drained;
    assert.equal(k3drained.error, undefined, "K3 a non digit length is ignored");
    assert.equal(k3drained.bytes, 1, "K3 the body is delivered");
  } finally {
    mock.timers.reset();
  }
});

test("C-a2aa6376 cancel and the caller signal end a stream and leave nothing behind", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const p = await issuedPermit();

    const c1src = source();
    const c1 = make([tokenAnswer(), streamAnswer(c1src)]);
    assert.equal(typeof c1.gateway.sendStream, "function", "sendStream is a function");
    const c1token = await c1.gateway.requestToken(p, TAG);
    const c1stream = await c1.gateway.sendStream(p, REQ, c1token, TAG);
    const c1sig = c1.calls[1]?.init.signal;
    assert.ok(c1sig instanceof AbortSignal, "C1 the stream carries a signal");
    let aborts = 0;
    c1sig.addEventListener("abort", () => {
      aborts += 1;
    });
    const c1read = c1stream.body.getReader().read();
    assert.equal(await outcome(c1read), "pending", "C1 the read waits before cancel");
    assert.equal(expectValue(await outcome(c1stream.cancel()), "C1 first cancel"), undefined);
    assert.equal(expectValue(await outcome(c1stream.cancel()), "C1 second cancel"), undefined);
    const c1ended = expectValue(await outcome(c1read), "C1 pending read") as { done: boolean };
    assert.equal(c1ended.done, true, "C1 the pending read is done");
    assert.equal(aborts, 1, "C1 the abort event fired once");
    assert.equal(c1src.cancelled(), true, "C1 the upstream is cancelled");

    const c2src = source();
    const c2 = make([tokenAnswer(), streamAnswer(c2src)]);
    const c2token = await c2.gateway.requestToken(p, TAG);
    const c2stream = await c2.gateway.sendStream(p, REQ, c2token, TAG);
    const c2sig = c2.calls[1]?.init.signal;
    assert.ok(c2sig instanceof AbortSignal, "C2 the stream carries a signal");
    assert.equal(expectValue(await outcome(c2stream.body.cancel()), "C2 body cancel"), undefined);
    assert.equal(c2sig.aborted, true, "C2 a reader cancel aborts the upstream");
    assert.equal(expectValue(await outcome(c2stream.cancel()), "C2 cancel"), undefined);

    const c3 = make([tokenAnswer(), new Response(new Uint8Array([120]), { status: 200 })]);
    const c3token = await c3.gateway.requestToken(p, TAG);
    const c3stream = await c3.gateway.sendStream(p, REQ, c3token, TAG);
    const c3sig = c3.calls[1]?.init.signal;
    assert.ok(c3sig instanceof AbortSignal, "C3 the stream carries a signal");
    const c3drained = expectValue(await outcome(drain(c3stream.body)), "C3") as Drained;
    assert.equal(c3drained.error, undefined, "C3 a finished body has no error");
    assert.equal(c3drained.bytes, 1, "C3 the byte is delivered");
    assert.equal(expectValue(await outcome(c3stream.cancel()), "C3 cancel"), undefined);
    assert.equal(c3sig.aborted, false, "C3 cancel after the end leaves the signal unaborted");

    const c4src = source();
    const c4 = make([tokenAnswer(), streamAnswer(c4src)]);
    const c4token = await c4.gateway.requestToken(p, TAG);
    const c4controller = new AbortController();
    const c4stream = await c4.gateway.sendStream(p, REQ, c4token, TAG, { signal: c4controller.signal });
    const c4sig = c4.calls[1]?.init.signal;
    assert.ok(c4sig instanceof AbortSignal, "C4 the stream carries a signal");
    const c4read = c4stream.body.getReader().read();
    assert.equal(await outcome(c4read), "pending", "C4 the read waits before the abort");
    c4controller.abort();
    expectError(await outcome(c4read), "GATEWAY_UNAVAILABLE", { stage: "body" }, "C4 the read");
    assert.equal(c4sig.aborted, true, "C4 the upstream signal is aborted");
    assert.equal(expectValue(await outcome(c4stream.cancel()), "C4 cancel"), undefined);

    const c5src = source();
    const c5 = make([tokenAnswer(), streamAnswer(c5src)]);
    const c5token = await c5.gateway.requestToken(p, TAG);
    const c5stream = await c5.gateway.sendStream(p, REQ, c5token, TAG);
    const c5read = c5stream.body.getReader().read();
    assert.equal(await outcome(c5read), "pending", "C5 the read waits before the failure");
    c5src.fail(new Error("socket reset " + BROKER_TOKEN));
    const c5result = await outcome(c5read);
    expectError(c5result, "GATEWAY_UNAVAILABLE", { stage: "body" }, "C5 the read");
    assert.equal(inspect(c5result).includes(BROKER_TOKEN), false, "C5 no secret in the error");
    if (typeof c5result === "object" && "error" in c5result) {
      assert.equal((c5result.error as { cause?: unknown }).cause, undefined, "C5 no cause");
    }

    const c6 = held(true);
    const c6g = make([tokenAnswer(), c6.stream]);
    const c6token = await c6g.gateway.requestToken(p, TAG);
    const c6controller = new AbortController();
    const c6send = c6g.gateway.sendStream(p, REQ, c6token, TAG, { signal: c6controller.signal });
    c6send.catch(() => {});
    assert.equal(await outcome(c6send), "pending", "C6 the status line waits");
    c6controller.abort();
    expectError(await outcome(c6send), "GATEWAY_UNAVAILABLE", { stage: "send" }, "C6 the call");
    assert.equal(c6g.calls.length, 2, "C6 the token and stream calls were made");

    const c7controller = new AbortController();
    c7controller.abort();
    const c7 = make([tokenAnswer(), new Response(new Uint8Array([111, 107]), { status: 200 })]);
    const c7token = await c7.gateway.requestToken(p, TAG);
    const c7send = c7.gateway.sendStream(p, REQ, c7token, TAG, { signal: c7controller.signal });
    c7send.catch(() => {});
    expectError(await outcome(c7send), "GATEWAY_UNAVAILABLE", { stage: "send" }, "C7 an aborted signal on entry");
    assert.equal(c7.calls.length, 1, "C7 no fetch call on entry");
    await assert.rejects(
      c7.gateway.sendStream(p, REQ, c7token, TAG),
      errorIs("GATEWAY_INVALID", { reason: "token_used" }),
      "C7 the token is spent",
    );
  } finally {
    mock.timers.reset();
  }
});
