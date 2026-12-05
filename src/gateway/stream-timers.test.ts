import assert from "node:assert/strict";
import { mock, test } from "node:test";

import { Secret } from "../config/index.ts";
import type { EgressConfig } from "../config/index.ts";
import { fixedClock } from "../core/index.ts";
import { createLogger } from "../observability/index.ts";
import { issuedPermit } from "../../test/support/gateway-kit.ts";
import type { Permit } from "../pdp/index.ts";
import { createGateway } from "./client.ts";
import { GatewayError } from "./types.ts";
import type {
  BrokerToken,
  CallTag,
  Gateway,
  GatewayErrorCode,
  GatewayStream,
  OutboundRequest,
  StreamLimits,
} from "./types.ts";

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

type SendStream = (
  permit: Permit,
  request: OutboundRequest,
  token: BrokerToken,
  tag: CallTag,
  options?: { signal?: AbortSignal; limits?: Partial<StreamLimits> },
) => Promise<GatewayStream>;

type StreamingGateway = Omit<Gateway, "sendStream"> & { sendStream: SendStream };

type Settled<T> =
  | { state: "pending" }
  | { state: "value"; value: T }
  | { state: "error"; error: unknown };

function flush(): Promise<void> {
  return new Promise<void>((resolve) => {
    setImmediate(resolve);
  });
}

function settle<T>(p: Promise<T>): Promise<Settled<T>> {
  const done = p.then(
    (value): Settled<T> => ({ state: "value", value }),
    (error: unknown): Settled<T> => ({ state: "error", error }),
  );
  const waited = flush()
    .then(flush)
    .then((): Settled<T> => ({ state: "pending" }));
  return Promise.race([done, waited]);
}

function errorIs(code: GatewayErrorCode, details: Record<string, string> = {}) {
  return (error: unknown): boolean => {
    assert.ok(error instanceof GatewayError, "a GatewayError");
    assert.equal(error.code, code);
    assert.deepEqual(error.details, details);
    return true;
  };
}

function expectError(result: Settled<unknown>, code: GatewayErrorCode, details: Record<string, string>): void {
  assert.equal(result.state, "error", "the call is rejected");
  if (result.state === "error") errorIs(code, details)(result.error);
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

interface Source {
  body: ReadableStream<Uint8Array>;
  push(value: string): void;
  end(): void;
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
  return {
    body,
    push(value: string): void {
      controller?.enqueue(encoder.encode(value));
    },
    end(): void {
      controller?.close();
    },
    cancelled: () => cancelled,
  };
}

function streamAnswer(src: Source): Response {
  return new Response(src.body, { status: 200 });
}

interface Rig {
  gateway: StreamingGateway;
  calls: { init: RequestInit }[];
  permit: Permit;
  token: BrokerToken;
  signal(): AbortSignal;
}

async function rig(stream: (init: RequestInit) => Promise<Response>): Promise<Rig> {
  const calls: { init: RequestInit }[] = [];
  const fetchFn = (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    calls.push({ init: init ?? {} });
    if (calls.length === 1) return Promise.resolve(tokenAnswer());
    return stream(init ?? {});
  };
  const gateway = createGateway(CFG, {
    clock: fixedClock(T0),
    logger: silentLogger(),
    fetch: fetchFn as typeof fetch,
  }) as StreamingGateway;
  const permit = await issuedPermit();
  const token = await gateway.requestToken(permit, TAG);
  return {
    gateway,
    calls,
    permit,
    token,
    signal(): AbortSignal {
      const signal = calls[1]?.init.signal;
      assert.ok(signal instanceof AbortSignal, "the stream call carries a signal");
      return signal;
    },
  };
}

interface Held {
  stream: (init: RequestInit) => Promise<Response>;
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

async function tick(ms: number): Promise<void> {
  mock.timers.tick(ms);
  await flush();
}

async function opened(src: Source, limits?: Partial<StreamLimits>) {
  const r = await rig(() => Promise.resolve(streamAnswer(src)));
  const stream = await r.gateway.sendStream(
    r.permit,
    REQ,
    r.token,
    TAG,
    limits === undefined ? undefined : { limits },
  );
  return { r, stream, reader: stream.body.getReader() };
}

test("C-13a77ae9 a status line before the header limit resolves and one at 1000 ms aborts a short limit", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const first = held(true);
    const a = await rig(first.stream);
    const call = a.gateway.sendStream(a.permit, REQ, a.token, TAG);
    call.catch(() => {});
    await flush();
    await tick(44999);
    assert.equal(a.signal().aborted, false, "unaborted at 44999");
    first.answer(new Response(new Uint8Array([1]), { status: 200 }));
    const result = await settle(call);
    assert.equal(result.state, "value", "a status line at 44999 resolves");
    if (result.state === "value") assert.equal(result.value.status, 200);

    const second = held(true);
    const b = await rig(second.stream);
    const short = b.gateway.sendStream(b.permit, REQ, b.token, TAG, { limits: { headerTimeoutMs: 1000 } });
    short.catch(() => {});
    await flush();
    await tick(999);
    assert.equal(b.signal().aborted, false, "unaborted at 999");
    await tick(1);
    assert.equal(b.signal().aborted, true, "aborted at 1000");
    expectError(await settle(short), "GATEWAY_UNAVAILABLE", { stage: "header" });
  } finally {
    mock.timers.reset();
  }
});

test("C-13a77ae9 a deaf fetch is rejected at 45000 ms with the token spent and a late answer cancelled", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const h = held(false);
    const r = await rig(h.stream);
    const call = r.gateway.sendStream(r.permit, REQ, r.token, TAG);
    call.catch(() => {});
    await flush();
    await tick(44999);
    assert.equal(r.signal().aborted, false, "unaborted at 44999");
    await tick(1);
    assert.equal(r.signal().aborted, true, "aborted at 45000");
    expectError(await settle(call), "GATEWAY_UNAVAILABLE", { stage: "header" });

    await assert.rejects(
      r.gateway.sendStream(r.permit, REQ, r.token, TAG),
      errorIs("GATEWAY_INVALID", { reason: "token_used" }),
    );

    const late = source();
    h.answer(streamAnswer(late));
    await flush();
    await flush();
    assert.equal(late.cancelled(), true, "a late status line has its body cancelled");

    const failing = held(true);
    const f = await rig(failing.stream);
    const failed = settle(f.gateway.sendStream(f.permit, REQ, f.token, TAG));
    await flush();
    failing.answer(new TypeError("fetch failed"));
    expectError(await failed, "GATEWAY_UNAVAILABLE", { stage: "send" });
    await assert.rejects(
      f.gateway.sendStream(f.permit, REQ, f.token, TAG),
      errorIs("GATEWAY_INVALID", { reason: "token_used" }),
    );
  } finally {
    mock.timers.reset();
  }
});

test("C-07d28d81 a chunk resets the idle gap and the next silence of 30000 ms errors", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const src = source();
    const { r, reader } = await opened(src);
    const first = settle(reader.read());
    await tick(29999);
    assert.equal(r.signal().aborted, false, "unaborted at 29999");
    src.push("A");
    await flush();
    const got = await first;
    assert.equal(got.state, "value", "the chunk is delivered");
    if (got.state === "value") assert.equal(new TextDecoder().decode(got.value.value), "A");

    const secondRead = reader.read();
    const second = settle(secondRead);
    await tick(29999);
    assert.equal(r.signal().aborted, false, "a chunk restarted the gap");
    assert.equal((await second).state, "pending", "the second read waits");
    await tick(1);
    assert.equal(r.signal().aborted, true, "aborted after 30000 ms of silence");
    assert.equal(src.cancelled(), true, "the upstream body is cancelled");
    expectError(await settle(secondRead), "GATEWAY_UNAVAILABLE", { stage: "idle" });
  } finally {
    mock.timers.reset();
  }
});

test("C-07d28d81 a body silent from the status line errors at 30000 ms", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const src = source();
    const { reader } = await opened(src);
    const pendingRead = reader.read();
    const pending = settle(pendingRead);
    await tick(29999);
    assert.equal((await pending).state, "pending", "still waiting at 29999");
    await tick(1);
    expectError(await settle(pendingRead), "GATEWAY_UNAVAILABLE", { stage: "idle" });
  } finally {
    mock.timers.reset();
  }
});

test("C-b571ab32 a chunk every 20000 ms is intact until the budget ends at 150000 ms", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const src = source();
    const { r, reader } = await opened(src);
    for (let i = 1; i <= 7; i++) {
      await tick(20000);
      src.push(`c${i}`);
      const got = await settle(reader.read());
      assert.equal(got.state, "value", `chunk ${i} is read`);
      if (got.state === "value") assert.equal(new TextDecoder().decode(got.value.value), `c${i}`);
    }
    await tick(9999);
    assert.equal(r.signal().aborted, false, "unaborted at 149999");
    const pending = settle(reader.read());
    await tick(1);
    assert.equal(r.signal().aborted, true, "aborted at 150000");
    expectError(await pending, "GATEWAY_UNAVAILABLE", { stage: "budget" });
  } finally {
    mock.timers.reset();
  }
});

test("C-b571ab32 a body that ended leaves no budget timer and a short budget errors at 5000 ms", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const done = source();
    const a = await opened(done);
    done.push("x");
    done.end();
    const one = await settle(a.reader.read());
    assert.equal(one.state, "value");
    const two = await settle(a.reader.read());
    assert.equal(two.state, "value");
    if (two.state === "value") assert.equal(two.value.done, true);
    await tick(200000);
    assert.equal(a.r.signal().aborted, false, "an ended body is never aborted");

    const quiet = source();
    const b = await opened(quiet, { streamBudgetMs: 5000 });
    const pending = settle(b.reader.read());
    await tick(5000);
    expectError(await pending, "GATEWAY_UNAVAILABLE", { stage: "budget" });
  } finally {
    mock.timers.reset();
  }
});
