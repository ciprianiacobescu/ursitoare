import assert from "node:assert/strict";
import { test } from "node:test";

import { validateEvent } from "./event.ts";
import type { AuditEventInput } from "./event.ts";
import {
  SINK_REFUSAL_EVENT,
  SINK_ROLE,
  mapMintkeyEvent,
  refusalEvent,
} from "./sink-event.ts";
import type { SinkEmitter, SinkEvent, SinkMapping } from "./sink-event.ts";

const UA = "d7f4eeba-9f57-8892-b4bb-591d220496d4";
const UB = "93baa9da-a394-803d-800c-bf45c3375469";

const GOOD: SinkEvent = {
  event_type: "token.issued",
  tenant_id: UA,
  actor_type: "agent",
  actor_id: "agent-1",
  target_type: "service",
  target_id: "svc-1",
  payload: { scope: "call", jti: "jti_1", exp_ts: 1 },
};

function body(overrides: Partial<SinkEvent>): SinkEvent {
  return { ...GOOD, ...overrides };
}

function mapping(input: SinkEvent, emitter: SinkEmitter): SinkMapping {
  let result: SinkMapping | undefined;
  assert.doesNotThrow(() => {
    result = mapMintkeyEvent(input, emitter, UA);
  }, "mapMintkeyEvent returned a mapping");
  assert.ok(result !== undefined, "mapMintkeyEvent returned a mapping");
  return result;
}

function accepted(input: SinkEvent, emitter: SinkEmitter): AuditEventInput {
  const result = mapping(input, emitter);
  assert.ok(result.ok, "the mapping is accepted");
  assert.doesNotThrow(() => {
    validateEvent(result.event);
  }, "the mapped event passes validateEvent");
  return result.event;
}

function refused(input: SinkEvent, emitter: SinkEmitter, reason: string): void {
  assert.deepEqual(mapping(input, emitter), { ok: false, reason });
}

function refusedEvent(emitter: SinkEmitter, reason: string, eventType: unknown): AuditEventInput {
  let captured: AuditEventInput | undefined;
  assert.doesNotThrow(() => {
    captured = refusalEvent(emitter, reason, eventType);
  }, "refusalEvent returned an event");
  assert.ok(captured !== undefined, "refusalEvent returned an event");
  const result = captured;
  assert.doesNotThrow(() => {
    validateEvent(result);
  }, "the refusal event passes validateEvent");
  return result;
}

test("C-a34b3a9b mapMintkeyEvent and refusalEvent rows", () => {
  assert.deepEqual(accepted(GOOD, "broker"), {
    eventType: "token.issued",
    actor: { kind: "service", id: "agent-1" },
    target: { kind: "service", id: "svc-1" },
    payload: {
      scope: "call",
      jti: "jti_1",
      exp_ts: 1,
      emitter: "broker",
      mintkey_actor_type: "agent",
    },
    origin: "mintkey",
    mk: { jti: "jti_1" },
  });

  assert.deepEqual(
    accepted(
      body({
        event_type: "proxy.hit",
        payload: { jti: "jti_2", upstream_status: 200, outcome: "allowed" },
      }),
      "proxy",
    ),
    {
      eventType: "proxy.hit",
      actor: { kind: "service", id: "agent-1" },
      target: { kind: "service", id: "svc-1" },
      payload: {
        jti: "jti_2",
        upstream_status: 200,
        outcome: "allowed",
        emitter: "proxy",
        mintkey_actor_type: "agent",
      },
      origin: "mintkey",
      mk: { jti: "jti_2" },
    },
  );

  assert.deepEqual(
    accepted(
      body({
        event_type: "proxy.error",
        payload: { jti: "jti_3", upstream_status: 502 },
      }),
      "proxy",
    ),
    {
      eventType: "proxy.error",
      actor: { kind: "service", id: "agent-1" },
      target: { kind: "service", id: "svc-1" },
      payload: {
        jti: "jti_3",
        upstream_status: 502,
        emitter: "proxy",
        mintkey_actor_type: "agent",
      },
      origin: "mintkey",
      mk: { jti: "jti_3" },
    },
  );

  assert.deepEqual(
    accepted(
      body({
        event_type: "proxy.aud_mismatch_rejected",
        target_id: "",
        payload: { jti: "jti_4", aud: "s1", url_service_id: "", mode: "strict" },
      }),
      "proxy",
    ),
    {
      eventType: "proxy.aud_mismatch_rejected",
      actor: { kind: "service", id: "agent-1" },
      payload: {
        jti: "jti_4",
        aud: "s1",
        url_service_id: "",
        mode: "strict",
        emitter: "proxy",
        mintkey_actor_type: "agent",
      },
      origin: "mintkey",
      mk: { jti: "jti_4" },
    },
  );

  assert.deepEqual(
    accepted(
      {
        event_type: "budget.exceeded",
        tenant_id: UA,
        actor_type: "system",
        payload: { limit: 5 },
      },
      "broker",
    ),
    {
      eventType: "budget.exceeded",
      actor: { kind: "service", id: "mintkey-broker" },
      payload: { limit: 5, emitter: "broker", mintkey_actor_type: "system" },
      origin: "mintkey",
    },
  );

  assert.deepEqual(accepted(body({ tenant_id: UA.toUpperCase() }), "broker"), {
    eventType: "token.issued",
    actor: { kind: "service", id: "agent-1" },
    target: { kind: "service", id: "svc-1" },
    payload: {
      scope: "call",
      jti: "jti_1",
      exp_ts: 1,
      emitter: "broker",
      mintkey_actor_type: "agent",
    },
    origin: "mintkey",
    mk: { jti: "jti_1" },
  });

  refused(body({ tenant_id: UB }), "broker", "tenant_mismatch");
  refused(body({ event_type: "Token.Issued" }), "broker", "event_type");

  assert.deepEqual(accepted(body({ payload: { api_key: "x" } }), "broker"), {
    eventType: "token.issued",
    actor: { kind: "service", id: "agent-1" },
    target: { kind: "service", id: "svc-1" },
    payload: {
      redacted_keys: ["api_key"],
      emitter: "broker",
      mintkey_actor_type: "agent",
    },
    origin: "mintkey",
  });

  assert.deepEqual(accepted(body({ payload: { a: [{ password: 1 }] } }), "broker"), {
    eventType: "token.issued",
    actor: { kind: "service", id: "agent-1" },
    target: { kind: "service", id: "svc-1" },
    payload: {
      a: [{}],
      redacted_keys: ["password"],
      emitter: "broker",
      mintkey_actor_type: "agent",
    },
    origin: "mintkey",
  });

  assert.deepEqual(
    accepted(
      body({
        payload: { token_ttl: 600, jti: "jti_1", nested: { client_secret: "s", ok: 1 } },
      }),
      "broker",
    ),
    {
      eventType: "token.issued",
      actor: { kind: "service", id: "agent-1" },
      target: { kind: "service", id: "svc-1" },
      payload: {
        jti: "jti_1",
        nested: { ok: 1 },
        redacted_keys: ["client_secret", "token_ttl"],
        emitter: "broker",
        mintkey_actor_type: "agent",
      },
      origin: "mintkey",
      mk: { jti: "jti_1" },
    },
  );

  assert.deepEqual(
    accepted(
      body({
        payload: {
          access_token: "t",
          list: [{ password: 1, n: 2 }, 3],
          client_secret: "s",
          api_key: "k",
          access_token2: "x",
        },
      }),
      "proxy",
    ),
    {
      eventType: "token.issued",
      actor: { kind: "service", id: "agent-1" },
      target: { kind: "service", id: "svc-1" },
      payload: {
        list: [{ n: 2 }, 3],
        redacted_keys: [
          "access_token",
          "access_token2",
          "api_key",
          "client_secret",
          "password",
        ],
        emitter: "proxy",
        mintkey_actor_type: "agent",
      },
      origin: "mintkey",
    },
  );

  let deep: unknown = { v: 1 };
  for (let level = 0; level < 66; level += 1) {
    deep = { a: deep };
  }
  refused(body({ payload: deep as Record<string, unknown> }), "broker", "payload");

  assert.deepEqual(
    accepted(
      body({
        payload: {
          Authorization: "Bearer x",
          cookie: "a=b",
          session_id: "s",
          private_key: "k",
          user_agent: "u",
        },
      }),
      "broker",
    ),
    {
      eventType: "token.issued",
      actor: { kind: "service", id: "agent-1" },
      target: { kind: "service", id: "svc-1" },
      payload: {
        user_agent: "u",
        redacted_keys: ["Authorization", "cookie", "private_key", "session_id"],
        emitter: "broker",
        mintkey_actor_type: "agent",
      },
      origin: "mintkey",
    },
  );

  assert.deepEqual(
    accepted(
      {
        event_type: "token.issued",
        tenant_id: UA,
        actor_type: "agent",
        actor_id: null,
        payload: null,
      },
      "broker",
    ),
    {
      eventType: "token.issued",
      actor: { kind: "service", id: "mintkey-broker" },
      payload: { emitter: "broker", mintkey_actor_type: "agent" },
      origin: "mintkey",
    },
  );

  for (const jti of ["a b", "j".repeat(201), 5]) {
    assert.deepEqual(accepted(body({ payload: { jti } }), "broker"), {
      eventType: "token.issued",
      actor: { kind: "service", id: "agent-1" },
      target: { kind: "service", id: "svc-1" },
      payload: { jti, emitter: "broker", mintkey_actor_type: "agent" },
      origin: "mintkey",
    });
  }

  assert.deepEqual(
    accepted(
      body({ payload: { emitter: "x", mintkey_actor_type: "y", k: 1 } }),
      "proxy",
    ),
    {
      eventType: "token.issued",
      actor: { kind: "service", id: "agent-1" },
      target: { kind: "service", id: "svc-1" },
      payload: { emitter: "proxy", mintkey_actor_type: "agent", k: 1 },
      origin: "mintkey",
    },
  );

  assert.deepEqual(accepted(body({ target_type: "Service" }), "broker"), {
    eventType: "token.issued",
    actor: { kind: "service", id: "agent-1" },
    payload: {
      scope: "call",
      jti: "jti_1",
      exp_ts: 1,
      emitter: "broker",
      mintkey_actor_type: "agent",
    },
    origin: "mintkey",
    mk: { jti: "jti_1" },
  });

  assert.deepEqual(accepted(body({ actor_id: "a\u0001b" }), "proxy"), {
    eventType: "token.issued",
    actor: { kind: "service", id: "mintkey-proxy" },
    target: { kind: "service", id: "svc-1" },
    payload: {
      scope: "call",
      jti: "jti_1",
      exp_ts: 1,
      emitter: "proxy",
      mintkey_actor_type: "agent",
    },
    origin: "mintkey",
    mk: { jti: "jti_1" },
  });

  assert.deepEqual(accepted(body({ actor_id: "a".repeat(201) }), "broker"), {
    eventType: "token.issued",
    actor: { kind: "service", id: "mintkey-broker" },
    target: { kind: "service", id: "svc-1" },
    payload: {
      scope: "call",
      jti: "jti_1",
      exp_ts: 1,
      emitter: "broker",
      mintkey_actor_type: "agent",
    },
    origin: "mintkey",
    mk: { jti: "jti_1" },
  });

  refused(body({ payload: { n: "a\u0000b" } }), "broker", "payload");
  refused(body({ payload: { n: "x".repeat(33_000) } }), "broker", "payload");

  assert.deepEqual(refusedEvent("proxy", "payload", "proxy.hit"), {
    eventType: "audit.sink_refused",
    actor: { kind: "service", id: "mintkey-proxy" },
    payload: { reason: "payload", emitter: "proxy", event_type: "proxy.hit" },
  });

  assert.deepEqual(refusedEvent("broker", "event_type", "Bad Type"), {
    eventType: "audit.sink_refused",
    actor: { kind: "service", id: "mintkey-broker" },
    payload: { reason: "event_type", emitter: "broker" },
  });

  assert.deepEqual(refusedEvent("broker", "tenant_mismatch", 5), {
    eventType: "audit.sink_refused",
    actor: { kind: "service", id: "mintkey-broker" },
    payload: { reason: "tenant_mismatch", emitter: "broker" },
  });

  assert.equal(SINK_ROLE, "mintkey:sink");
  assert.equal(SINK_REFUSAL_EVENT, "audit.sink_refused");
});
