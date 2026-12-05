import assert from "node:assert/strict";
import { test } from "node:test";

import { Secret } from "../config/index.ts";
import type { EgressConfig } from "../config/index.ts";
import { fixedClock } from "../core/index.ts";
import { createLogger } from "../observability/index.ts";
import { issuedPermit, recordingFetch } from "../../test/support/gateway-kit.ts";
import { callHeader, createGateway } from "./client.ts";
import { GatewayError } from "./types.ts";
import type { CallTag, Gateway, GatewayErrorCode, OutboundRequest } from "./types.ts";

const S1 = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e01";
const BROKER_TOKEN = "bt-" + "secret-" + "4d2a";
const JWT = "jwt-" + "secret-" + "8a1c";
const LIN = "lin_1:classify:0:0:1:0";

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

const ACCEPTED_CALL_IDS: readonly string[] = ["a:b.c_d-e", "x".repeat(512)];

const REFUSED_CALL_IDS: readonly unknown[] = [
  "x".repeat(513),
  "a b",
  "",
  "a/b",
  "é",
  5,
  null,
  "a\nb",
];

function tagWith(callId: unknown): CallTag {
  return { ...TAG, callId } as CallTag;
}

function tokenAnswer(): Response {
  return new Response(JSON.stringify({ token: JWT, expires_at: 1793959260 }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function emptyAnswer(): Response {
  return new Response(new Uint8Array(0), { status: 200 });
}

function silentLogger() {
  return createLogger({
    level: "silent",
    destination: { write(_line: string): void {} },
  });
}

interface Harness {
  gateway: Gateway;
  calls: { url: string; init: RequestInit }[];
}

function makeGateway(answers: (Response | Error)[]): Harness {
  const recorded = recordingFetch(answers);
  const gateway = createGateway(CFG, {
    clock: fixedClock("2026-11-06T10:00:00.000Z"),
    logger: silentLogger(),
    fetch: recorded.fetch,
  });
  return { gateway, calls: recorded.calls };
}

function headerOf(call: { init: RequestInit } | undefined): string | undefined {
  if (call === undefined) return undefined;
  return (call.init.headers as Record<string, string> | undefined)?.["x-ursitoare-call"];
}

function errorIs(code: GatewayErrorCode, details: Record<string, string> = {}) {
  return (error: unknown): boolean => {
    assert.ok(error instanceof GatewayError, "a GatewayError");
    assert.equal(error.code, code);
    assert.deepEqual(error.details, details);
    return true;
  };
}

test("C-e61d9e78 callHeader yields a string call id and the run node attempt otherwise", () => {
  assert.equal(typeof callHeader, "function");
  assert.equal(callHeader(tagWith(LIN)), LIN);
  assert.equal(callHeader(tagWith("a")), "a");
  assert.equal(callHeader(TAG), "r_1:lookup:1");
  assert.equal(callHeader(tagWith(undefined)), "r_1:lookup:1");
  assert.equal(callHeader({ ...TAG, attempt: 12 }), "r_1:lookup:12");
});

test("C-e61d9e78 the call id is the upstream header and the broker body holds none", async () => {
  await assert.doesNotReject(async () => {
    const p = await issuedPermit();

    const withId = makeGateway([tokenAnswer(), emptyAnswer()]);
    const token = await withId.gateway.requestToken(p, tagWith(LIN));
    assert.equal(token.serviceId, S1);
    const answer = await withId.gateway.send(p, REQ, token, tagWith(LIN));
    assert.equal(answer.status, 200);
    assert.equal(withId.calls.length, 2);

    const tokenCall = withId.calls[0];
    assert.ok(tokenCall !== undefined);
    assert.equal(typeof tokenCall.init.body, "string");
    assert.ok(
      !String(tokenCall.init.body).includes(LIN),
      "the broker request body holds no call id",
    );
    assert.equal(headerOf(withId.calls[1]), LIN);

    const withoutId = makeGateway([tokenAnswer(), emptyAnswer()]);
    const plainToken = await withoutId.gateway.requestToken(p, TAG);
    await withoutId.gateway.send(p, REQ, plainToken, TAG);
    assert.equal(headerOf(withoutId.calls[1]), "r_1:lookup:1");
  });
});

test("C-e61d9e78 one to 512 allowed characters are accepted and forwarded as the call id", async () => {
  await assert.doesNotReject(async () => {
    const p = await issuedPermit();

    for (const callId of ACCEPTED_CALL_IDS) {
      const tokenSide = makeGateway([tokenAnswer()]);
      const token = await tokenSide.gateway.requestToken(p, tagWith(callId));
      assert.equal(token.serviceId, S1);
      assert.equal(tokenSide.calls.length, 1, `requestToken accepts ${callId.length} characters`);

      const sendSide = makeGateway([tokenAnswer(), emptyAnswer()]);
      const plainToken = await sendSide.gateway.requestToken(p, TAG);
      const answer = await sendSide.gateway.send(p, REQ, plainToken, tagWith(callId));
      assert.equal(answer.status, 200);
      assert.equal(sendSide.calls.length, 2);
      assert.equal(headerOf(sendSide.calls[1]), callId);
    }
  });
});

test("C-e61d9e78 an invalid call id is refused by requestToken and send before the network", async () => {
  await assert.doesNotReject(async () => {
    const p = await issuedPermit();

    for (const callId of REFUSED_CALL_IDS) {
      const tokenSide = makeGateway([tokenAnswer()]);
      await assert.rejects(
        tokenSide.gateway.requestToken(p, tagWith(callId)),
        errorIs("GATEWAY_INVALID", { reason: "tag" }),
      );
      assert.equal(tokenSide.calls.length, 0, "requestToken refuses before any fetch");

      const sendSide = makeGateway([tokenAnswer(), emptyAnswer()]);
      const plainToken = await sendSide.gateway.requestToken(p, TAG);
      await assert.rejects(
        sendSide.gateway.send(p, REQ, plainToken, tagWith(callId)),
        errorIs("GATEWAY_INVALID", { reason: "tag" }),
      );
      assert.equal(sendSide.calls.length, 1, "send refuses after the token request only");
    }
  });
});
