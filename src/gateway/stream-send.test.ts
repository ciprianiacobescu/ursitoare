import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";

import { Secret } from "../config/index.ts";
import type { EgressConfig } from "../config/index.ts";
import type { Clock } from "../core/index.ts";
import { fixedClock } from "../core/index.ts";
import { createLogger } from "../observability/index.ts";
import { issuedPermit, recordingFetch } from "../../test/support/gateway-kit.ts";
import { startFakeEgress } from "../../test/support/fake-egress/index.ts";
import type { FakeEgress } from "../../test/support/fake-egress/index.ts";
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

const S2 = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e02";
const TA = "d7f4eeba-9f57-8892-b4bb-591d220496d4";
const BROKER_TOKEN = "bt-" + "secret-" + "4d2a";
const JWT = "jwt-" + "secret-" + "8a1c";
const LIN = "lin_1:classify:0:0:1:0";
const D_EMPTY = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
const T0 = "2026-11-06T10:00:00.000Z";

const TAG: CallTag = { tenantId: "tenant_a", runId: "r_1", nodeId: "lookup", attempt: 1 };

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

interface SendStreamOptions {
  signal?: AbortSignal;
  limits?: Partial<StreamLimits>;
}

type SendStream = (
  permit: Permit,
  request: OutboundRequest,
  token: BrokerToken,
  tag: CallTag,
  options?: SendStreamOptions,
) => Promise<GatewayStream>;

type StreamingGateway = Omit<Gateway, "sendStream"> & { sendStream: SendStream };

type Calls = { url: string; init: RequestInit }[];

function streaming(gateway: Gateway): StreamingGateway {
  return gateway as StreamingGateway;
}

function tokenAnswer(expiresAt = 1793959260, jwt = JWT): Response {
  return new Response(JSON.stringify({ token: jwt, expires_at: expiresAt }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function okAnswer(): Response {
  return new Response(new Uint8Array([111, 107]), { status: 200 });
}

function silentLogger() {
  return createLogger({
    level: "silent",
    destination: { write(_line: string): void {} },
  });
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

function make(
  answers: (Response | Error)[],
  config: EgressConfig = CFG,
  clock: Clock = fixedClock(T0),
): { gateway: StreamingGateway; calls: Calls } {
  const recorded = recordingFetch(answers);
  const gateway = createGateway(config, {
    clock,
    logger: silentLogger(),
    fetch: recorded.fetch,
  });
  return { gateway: streaming(gateway), calls: recorded.calls };
}

function requestWith(change: Partial<OutboundRequest>): OutboundRequest {
  return { ...REQ, ...change };
}

function errorIs(code: GatewayErrorCode, details: Record<string, string> = {}) {
  return (error: unknown): boolean => {
    assert.ok(error instanceof GatewayError, "a GatewayError");
    assert.equal(error.code, code);
    assert.deepEqual(error.details, details);
    return true;
  };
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
  const require = (): ReadableStreamDefaultController<Uint8Array> => {
    if (controller === undefined) throw new Error("source is not started");
    return controller;
  };
  return {
    body,
    push(value: readonly number[] | string): void {
      require().enqueue(typeof value === "string" ? encoder.encode(value) : Uint8Array.from(value));
    },
    end(): void {
      require().close();
    },
    fail(error: Error): void {
      require().error(error);
    },
    cancelled: () => cancelled,
  };
}

function streamAnswer(
  src: Source,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(src.body, { status, headers });
}

interface Drained {
  bytes: number[];
  text: string;
  error?: unknown;
}

async function drain(body: ReadableStream<Uint8Array>): Promise<Drained> {
  const reader = body.getReader();
  const bytes: number[] = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      for (const byte of value) bytes.push(byte);
    }
  } catch (error) {
    return { bytes, text: new TextDecoder().decode(Uint8Array.from(bytes)), error };
  }
  return { bytes, text: new TextDecoder().decode(Uint8Array.from(bytes)) };
}

interface Row {
  name: string;
  make: (p: Permit) => Promise<{ permit: Permit; request: OutboundRequest; tag: CallTag }>;
  expected: [GatewayErrorCode, Record<string, string>];
}

function refusalRows(): Row[] {
  return [
    {
      name: "S1 foreign permit",
      make: async (p) => ({ permit: { ...p }, request: REQ, tag: TAG }),
      expected: ["GATEWAY_PERMIT_FOREIGN", {}],
    },
    {
      name: "S2 method mismatch",
      make: async (p) => ({ permit: p, request: requestWith({ method: "PUT" }), tag: TAG }),
      expected: ["GATEWAY_PERMIT_MISMATCH", { field: "method" }],
    },
    {
      name: "S3 host mismatch",
      make: async (p) => ({
        permit: p,
        request: requestWith({ origin: "https://tools.fake.test:8443" }),
        tag: TAG,
      }),
      expected: ["GATEWAY_PERMIT_MISMATCH", { field: "host" }],
    },
    {
      name: "S4 path mismatch",
      make: async (p) => ({ permit: p, request: requestWith({ path: "/v1/lookup?id=8" }), tag: TAG }),
      expected: ["GATEWAY_PERMIT_MISMATCH", { field: "path" }],
    },
    {
      name: "S5 body digest mismatch",
      make: async (p) => ({ permit: p, request: requestWith({ body: null }), tag: TAG }),
      expected: ["GATEWAY_PERMIT_MISMATCH", { field: "bodyDigest" }],
    },
    {
      name: "S6 invalid tag run id",
      make: async (p) => ({ permit: p, request: REQ, tag: { ...TAG, runId: "r 1" } }),
      expected: ["GATEWAY_INVALID", { reason: "tag" }],
    },
    {
      name: "S7 invalid tag attempt",
      make: async (p) => ({ permit: p, request: REQ, tag: { ...TAG, attempt: 0 } }),
      expected: ["GATEWAY_INVALID", { reason: "tag" }],
    },
    {
      name: "S8 unsafe path with a dot segment",
      make: async () => {
        const path = "/a/../b";
        return { permit: await issuedPermit({ path }), request: requestWith({ path }), tag: TAG };
      },
      expected: ["GATEWAY_INVALID", { reason: "path" }],
    },
    {
      name: "S9 unsafe path with a fragment",
      make: async () => {
        const path = "/a#x";
        return { permit: await issuedPermit({ path }), request: requestWith({ path }), tag: TAG };
      },
      expected: ["GATEWAY_INVALID", { reason: "path" }],
    },
    {
      name: "S10 forbidden authorization header",
      make: async (p) => ({
        permit: p,
        request: requestWith({ headers: { ...REQ.headers, Authorization: "Bearer x" } }),
        tag: TAG,
      }),
      expected: ["GATEWAY_INVALID", { reason: "header" }],
    },
    {
      name: "S11 forbidden call header",
      make: async (p) => ({
        permit: p,
        request: requestWith({ headers: { ...REQ.headers, "x-ursitoare-call": "r:n:1" } }),
        tag: TAG,
      }),
      expected: ["GATEWAY_INVALID", { reason: "header" }],
    },
    {
      name: "S12 unsafe header value",
      make: async (p) => ({
        permit: p,
        request: requestWith({ headers: { ...REQ.headers, "x-a": "1\r\nx-b: 2" } }),
        tag: TAG,
      }),
      expected: ["GATEWAY_INVALID", { reason: "header" }],
    },
    {
      name: "S13 token for another service",
      make: async () => ({ permit: await issuedPermit({ serviceId: S2 }), request: REQ, tag: TAG }),
      expected: ["GATEWAY_INVALID", { reason: "token_service" }],
    },
    {
      name: "S16 invalid service id",
      make: async () => ({ permit: await issuedPermit({ serviceId: ".." }), request: REQ, tag: TAG }),
      expected: ["GATEWAY_INVALID", { reason: "service" }],
    },
    {
      name: "O1 foreign permit wins over a method mismatch",
      make: async (p) => ({ permit: { ...p }, request: requestWith({ method: "PUT" }), tag: TAG }),
      expected: ["GATEWAY_PERMIT_FOREIGN", {}],
    },
    {
      name: "O2 method mismatch wins over an invalid tag",
      make: async (p) => ({
        permit: p,
        request: requestWith({ method: "PUT" }),
        tag: { ...TAG, attempt: 0 },
      }),
      expected: ["GATEWAY_PERMIT_MISMATCH", { field: "method" }],
    },
    {
      name: "O3 invalid tag wins over an unsafe path",
      make: async () => {
        const path = "/..";
        return {
          permit: await issuedPermit({ path }),
          request: requestWith({ path }),
          tag: { ...TAG, runId: "r 1" },
        };
      },
      expected: ["GATEWAY_INVALID", { reason: "tag" }],
    },
    {
      name: "O4 unsafe path wins over an unsafe header",
      make: async () => {
        const path = "/..";
        return {
          permit: await issuedPermit({ path }),
          request: requestWith({ path, headers: { ...REQ.headers, cookie: "a=b" } }),
          tag: TAG,
        };
      },
      expected: ["GATEWAY_INVALID", { reason: "path" }],
    },
  ];
}

test("C-c2983c16 sendStream refuses what send refuses in the same order before the network", async () => {
  const probe = make([tokenAnswer(), okAnswer()]);
  assert.equal(typeof probe.gateway.sendStream, "function", "sendStream is a function");

  for (const row of refusalRows()) {
    const p = await issuedPermit();
    const first = make([tokenAnswer(), okAnswer()]);
    const second = make([tokenAnswer(), okAnswer()]);
    const tokenA = await first.gateway.requestToken(p, TAG);
    const tokenB = await second.gateway.requestToken(p, TAG);
    const { permit, request, tag } = await row.make(p);

    await assert.rejects(
      first.gateway.send(permit, request, tokenA, tag),
      errorIs(...row.expected),
      `${row.name}: send`,
    );
    await assert.rejects(
      second.gateway.sendStream(permit, request, tokenB, tag),
      errorIs(...row.expected),
      `${row.name}: sendStream`,
    );
    assert.equal(second.calls.length, 1, `${row.name}: only the token request was made`);

    const accepted = await second.gateway.sendStream(p, REQ, tokenB, TAG);
    assert.equal(accepted.status, 200, `${row.name}: the refusal left the token unspent`);
    assert.equal(second.calls.length, 2, `${row.name}: the accepted call reached the proxy`);
    await accepted.cancel();
  }
});

test("C-c2983c16 sendStream refuses a spent or expired token as send does", async () => {
  const probe = make([tokenAnswer(), okAnswer()]);
  assert.equal(typeof probe.gateway.sendStream, "function", "sendStream is a function");

  const spent = await issuedPermit();
  const first = make([tokenAnswer(), okAnswer()]);
  const second = make([tokenAnswer(), okAnswer()]);
  const spentA = await first.gateway.requestToken(spent, TAG);
  const spentB = await second.gateway.requestToken(spent, TAG);
  await first.gateway.send(spent, REQ, spentA, TAG);
  await second.gateway.send(spent, REQ, spentB, TAG);
  assert.equal(first.calls.length, 2);
  assert.equal(second.calls.length, 2);

  await assert.rejects(
    first.gateway.send(spent, REQ, spentA, TAG),
    errorIs("GATEWAY_INVALID", { reason: "token_used" }),
  );
  await assert.rejects(
    second.gateway.sendStream(spent, REQ, spentB, TAG),
    errorIs("GATEWAY_INVALID", { reason: "token_used" }),
  );
  assert.equal(first.calls.length, 2, "a spent token sends nothing");
  assert.equal(second.calls.length, 2, "a spent token streams nothing");

  const clock = mutableClock(T0);
  const late = await issuedPermit();
  const lateSend = make([tokenAnswer()], CFG, clock.clock);
  const lateStream = make([tokenAnswer()], CFG, clock.clock);
  const lateSendToken = await lateSend.gateway.requestToken(late, TAG);
  const lateStreamToken = await lateStream.gateway.requestToken(late, TAG);
  clock.set("2026-11-06T10:01:00.000Z");

  await assert.rejects(
    lateSend.gateway.send(late, REQ, lateSendToken, TAG),
    errorIs("GATEWAY_INVALID", { reason: "token_expired" }),
  );
  await assert.rejects(
    lateStream.gateway.sendStream(late, REQ, lateStreamToken, TAG),
    errorIs("GATEWAY_INVALID", { reason: "token_expired" }),
  );
  assert.equal(lateSend.calls.length, 1, "the expired send made no fetch call");
  assert.equal(lateStream.calls.length, 1, "the expired stream made no fetch call");
});

test("C-c2983c16 sendStream refuses bad limits before spending the token", async () => {
  const probe = make([tokenAnswer(), okAnswer()]);
  assert.equal(typeof probe.gateway.sendStream, "function", "sendStream is a function");

  const invalid: Partial<StreamLimits>[] = [
    { maxBytes: 0 },
    { idleTimeoutMs: 1.5 },
    { headerTimeoutMs: 2147483648 },
    { streamBudgetMs: -1 },
    { maxBytes: Number.NaN },
    { idleTimeoutMs: Number.POSITIVE_INFINITY },
  ];

  for (const limits of invalid) {
    const p = await issuedPermit();
    const gateway = make([tokenAnswer(), okAnswer()]);
    const token = await gateway.gateway.requestToken(p, TAG);

    await assert.rejects(
      gateway.gateway.sendStream(p, REQ, token, TAG, { limits }),
      errorIs("GATEWAY_INVALID", { reason: "limits" }),
      `limits ${JSON.stringify(limits)} are refused`,
    );
    assert.equal(gateway.calls.length, 1, "bad limits are refused before the network");
    const accepted = await gateway.gateway.sendStream(p, REQ, token, TAG, { limits: {} });
    assert.equal(accepted.status, 200, "the token is unspent after bad limits");
    assert.equal(gateway.calls.length, 2);
    await accepted.cancel();
  }

  const p = await issuedPermit();
  const atBounds = make([tokenAnswer(), okAnswer()]);
  const token = await atBounds.gateway.requestToken(p, TAG);
  const accepted = await atBounds.gateway.sendStream(p, REQ, token, TAG, {
    limits: {
      headerTimeoutMs: 2147483647,
      streamBudgetMs: 2147483647,
      idleTimeoutMs: 2147483647,
      maxBytes: 1,
    },
  });
  assert.equal(accepted.status, 200, "every limit at its bound is accepted");
  assert.equal(atBounds.calls.length, 2);
  await accepted.cancel();
});

test("C-91e6d93c sendStream forwards the permitted request and spends the token", async () => {
  const p = await issuedPermit();
  const src = source();
  const gateway = make([
    tokenAnswer(),
    streamAnswer(src, 200, { "x-up": "1", "content-type": "text/event-stream" }),
  ]);
  assert.equal(typeof gateway.gateway.sendStream, "function", "sendStream is a function");

  const tag: CallTag = { ...TAG, callId: LIN };
  const token = await gateway.gateway.requestToken(p, tag);
  const stream = await gateway.gateway.sendStream(p, REQ, token, tag);

  assert.equal(stream.status, 200);
  assert.deepEqual({ ...stream.headers }, { "content-type": "text/event-stream", "x-up": "1" });
  assert.equal(gateway.calls.length, 2);

  const call = gateway.calls[1];
  assert.ok(call !== undefined, "the proxy call was recorded");
  assert.equal(
    call.url,
    "http://kong.internal:8000/v1/call/0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e01/v1/lookup?id=7",
  );
  assert.deepEqual(Object.keys(call.init).sort(), ["body", "headers", "method", "redirect", "signal"]);
  assert.equal(call.init.method, "POST");
  assert.deepEqual(call.init.headers, {
    "x-caller": "2",
    authorization: `Bearer ${JWT}`,
    "x-ursitoare-call": LIN,
  });
  assert.equal(call.init.body, BODY);
  assert.equal(call.init.redirect, "manual");
  assert.ok(call.init.signal instanceof AbortSignal, "the stream carries a signal");
  assert.equal(call.init.signal.aborted, false);
  assert.deepEqual(REQ.headers, { "x-caller": "2" }, "the caller's headers are not mutated");

  src.push([1, 2, 3]);
  src.push([4, 5]);
  src.end();
  const reader = stream.body.getReader();
  const first = await reader.read();
  assert.equal(first.done, false);
  assert.deepEqual([...(first.value ?? [])], [1, 2, 3]);
  const second = await reader.read();
  assert.equal(second.done, false);
  assert.deepEqual([...(second.value ?? [])], [4, 5]);
  const third = await reader.read();
  assert.equal(third.done, true);

  await assert.rejects(
    gateway.gateway.sendStream(p, REQ, token, TAG),
    errorIs("GATEWAY_INVALID", { reason: "token_used" }),
  );
  await assert.rejects(
    gateway.gateway.send(p, REQ, token, TAG),
    errorIs("GATEWAY_INVALID", { reason: "token_used" }),
  );
  assert.equal(gateway.calls.length, 2, "a spent token calls nothing more");

  const plain = make([tokenAnswer(), new Response(new Uint8Array([111, 107]), { status: 200 })]);
  const plainToken = await plain.gateway.requestToken(p, TAG);
  const plainStream = await plain.gateway.sendStream(p, REQ, plainToken, TAG);
  assert.equal(plainStream.status, 200);
  const plainCall = plain.calls[1];
  assert.ok(plainCall !== undefined, "the plain proxy call was recorded");
  assert.deepEqual(plainCall.init.headers, {
    "x-caller": "2",
    authorization: `Bearer ${JWT}`,
    "x-ursitoare-call": "r_1:lookup:1",
  });
  const plainDrained = await drain(plainStream.body);
  assert.equal(plainDrained.error, undefined);
  assert.deepEqual(plainDrained.bytes, [111, 107]);
});

test("C-91e6d93c sendStream returns any status with its headers and body", async () => {
  const rows: {
    status: number;
    headers: Record<string, string>;
    body: Uint8Array | null;
    text: string;
  }[] = [
    {
      status: 302,
      headers: { location: "/landing?from=echo" },
      body: new TextEncoder().encode("moved"),
      text: "moved",
    },
    {
      status: 429,
      headers: { "retry-after": "3" },
      body: new TextEncoder().encode('{"error":"slow"}'),
      text: '{"error":"slow"}',
    },
    { status: 204, headers: {}, body: null, text: "" },
    {
      status: 500,
      headers: {},
      body: new TextEncoder().encode("boom"),
      text: "boom",
    },
  ];

  for (const row of rows) {
    const p = await issuedPermit();
    const gateway = make([tokenAnswer(), new Response(row.body, { status: row.status, headers: row.headers })]);
    assert.equal(typeof gateway.gateway.sendStream, "function", "sendStream is a function");
    const token = await gateway.gateway.requestToken(p, TAG);
    const stream = await gateway.gateway.sendStream(p, REQ, token, TAG);

    assert.equal(stream.status, row.status, `status ${row.status}`);
    assert.deepEqual({ ...stream.headers }, row.headers, `headers of ${row.status}`);
    const drained = await drain(stream.body);
    assert.equal(drained.error, undefined, `body of ${row.status} has no error`);
    assert.equal(drained.text, row.text, `body of ${row.status}`);
    assert.equal(gateway.calls.length, 2, `status ${row.status} made two fetch calls`);
  }

  const probe = make([tokenAnswer(), new Response(null, { status: 204 })]);
  const probeToken = await probe.gateway.requestToken(await issuedPermit(), TAG);
  const empty = await probe.gateway.sendStream(await issuedPermit(), REQ, probeToken, TAG);
  const first = await empty.body.getReader().read();
  assert.equal(first.done, true, "a response without a body is done at once");
});

interface SseUpstream {
  origin: string;
  release(): void;
  close(): Promise<void>;
}

async function startSseUpstream(): Promise<SseUpstream> {
  let release = (): void => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { "content-type": "text/event-stream" });
    res.write("one");
    void gate.then(() => {
      res.write("two");
      res.end();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;
  return {
    origin: `http://127.0.0.1:${address.port}`,
    release,
    close(): Promise<void> {
      server.closeAllConnections();
      return new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    },
  };
}

function fakeConfig(fake: FakeEgress): EgressConfig {
  return {
    brokerUrl: fake.brokerUrl,
    proxyUrl: fake.proxyUrl,
    brokerToken: new Secret(fake.brokerServiceToken),
    agentId: "ursitoare-engine",
    vault: null,
  };
}

test("C-3db74269 a first chunk is readable before the upstream writes the next", async () => {
  const fake = await startFakeEgress({ now: () => new Date(T0) });
  const upstream = await startSseUpstream();
  try {
    fake.addUpstream("sse.fake.test", upstream.origin);
    fake.addCredentialless(S2, TA, "http://sse.fake.test");
    const gateway = streaming(
      createGateway(fakeConfig(fake), { clock: fixedClock(T0), logger: silentLogger() }),
    );
    assert.equal(typeof gateway.sendStream, "function", "sendStream is a function");

    const permit = await issuedPermit({
      serviceId: S2,
      host: "sse.fake.test",
      method: "GET",
      path: "/sse",
      bodyDigest: D_EMPTY,
    });
    const token = await gateway.requestToken(permit, TAG);
    const stream = await gateway.sendStream(
      permit,
      { method: "GET", origin: "https://sse.fake.test", path: "/sse", headers: {}, body: null },
      token,
      TAG,
    );
    assert.equal(stream.status, 200);

    const reader = stream.body.getReader();
    const first = await reader.read();
    assert.equal(first.done, false);
    assert.equal(new TextDecoder().decode(first.value), "one");

    upstream.release();

    const second = await reader.read();
    assert.equal(second.done, false);
    assert.equal(new TextDecoder().decode(second.value), "two");

    const third = await reader.read();
    assert.equal(third.done, true);
  } finally {
    upstream.release();
    await upstream.close();
    await fake.close();
  }
});
