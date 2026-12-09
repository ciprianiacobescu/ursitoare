import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { QueryResultRow } from "pg";

import type { Clock } from "../../core/index.ts";
import type { Gateway, GatewayStream } from "../../gateway/index.ts";
import { InterpreterError } from "../../interpreter/index.ts";
import type { LlmCall, LlmOutcome } from "../../interpreter/index.ts";
import { createLlmJournal, JournalError, LlmError } from "../../llm/index.ts";
import type {
  LlmCallDeps,
  LlmEvent,
  LlmJournal,
  LlmProvider,
  LlmProviderRecord,
} from "../../llm/index.ts";
import { withTenantTx } from "../../tenancy/index.ts";
import { createLlmPort } from "./port.ts";
import type { PortRig } from "../../../test/support/llm-port/rig.ts";
import { CALL, CLAUDE, startPortRig, T0 } from "../../../test/support/llm-port/rig.ts";

assert.equal(typeof createLlmPort, "function");
assert.equal(typeof startPortRig, "function");

const MARKER = "SECRET" + "-7f3a";
const T0_MS = Date.parse(T0);

type SendStream = Gateway["sendStream"];
type Begin = LlmJournal["begin"];
type Complete = LlmJournal["complete"];
type Fail = LlmJournal["fail"];

interface Hooks {
  sendStream: SendStream | undefined;
  begin: Begin | undefined;
  complete: Complete | undefined;
  fail: Fail | undefined;
  providerGet: ((ctx: unknown, id: string) => Promise<LlmProviderRecord | null>) | undefined;
  adapters: LlmCallDeps["adapters"] | undefined;
  resolveProvider: (() => Promise<{ serviceId: string; origin: string } | null>) | undefined;
  skewMs: number;
}

const hooks: Hooks = {
  sendStream: undefined,
  begin: undefined,
  complete: undefined,
  fail: undefined,
  providerGet: undefined,
  adapters: undefined,
  resolveProvider: undefined,
  skewMs: 0,
};

function resetHooks(): void {
  hooks.sendStream = undefined;
  hooks.begin = undefined;
  hooks.complete = undefined;
  hooks.fail = undefined;
  hooks.providerGet = undefined;
  hooks.adapters = undefined;
  hooks.resolveProvider = undefined;
  hooks.skewMs = 0;
}

const clock: Clock = {
  now(): Date {
    return new Date(T0_MS + hooks.skewMs);
  },
};

interface CallRow extends QueryResultRow {
  call_id: string;
  state: string;
  error_code: string | null;
  decision_id: string | null;
  request_ref: string | null;
  response_ref: string | null;
  attempts: { outcome: string; requestDigest: string }[];
}

interface DecisionRow extends QueryResultRow {
  decision_id: string;
  decision: string;
}

let rigRef: PortRig | undefined;
const created = new Set<string>();

before(async () => {
  let started: PortRig | undefined;
  await assert.doesNotReject(async () => {
    started = await startPortRig({
      fake: {
        rules: [
          { id: "f1", when: { userIncludes: "U-F1|" }, reply: { status: 429 } },
          { id: "f2", when: { userIncludes: "U-F2|" }, reply: { status: 500 } },
          { id: "f3", when: { userIncludes: "U-F3|" }, reply: { status: 401 } },
          { id: "f6", when: { userIncludes: "U-F6|" }, reply: { text: "a\u0000b" } },
        ],
        fallback: {
          json: { vendor: "Acme" },
          usage: { input: 11, output: 18 },
          model: "haiku-2026-12-01-b",
        },
      },
      clock,
      call: (real) =>
        ({
          gateway: {
            ...real.gateway,
            sendStream: (permit, request, token, tag, options) =>
              hooks.sendStream !== undefined
                ? hooks.sendStream(permit, request, token, tag, options)
                : options === undefined
                  ? real.gateway.sendStream(permit, request, token, tag)
                  : real.gateway.sendStream(permit, request, token, tag, options),
          },
          providers: {
            get: (ctx, id) =>
              hooks.providerGet !== undefined
                ? hooks.providerGet(ctx, id)
                : real.providers.get(ctx, id),
          },
          services: {
            resolveProvider: (ctx, id) =>
              hooks.resolveProvider !== undefined
                ? hooks.resolveProvider()
                : real.services.resolveProvider(ctx, id),
          },
          get adapters(): LlmCallDeps["adapters"] {
            return hooks.adapters ?? real.adapters;
          },
        }) as Partial<LlmCallDeps>,
      journal: (real) => ({
        begin: (ctx, input) =>
          hooks.begin !== undefined ? hooks.begin(ctx, input) : real.begin(ctx, input),
        complete: (ctx, input) =>
          hooks.complete !== undefined ? hooks.complete(ctx, input) : real.complete(ctx, input),
        fail: (ctx, input) =>
          hooks.fail !== undefined ? hooks.fail(ctx, input) : real.fail(ctx, input),
      }),
    });
  });
  rigRef = started;
});

after(async () => {
  await rigRef?.close();
});

function rigOf(): PortRig {
  assert.ok(rigRef !== undefined, "the rig started");
  return rigRef;
}

async function callFor(tag: string, over: Partial<LlmCall> = {}): Promise<LlmCall> {
  const rig = rigOf();
  const runId = `r_${tag}`;
  if (!created.has(runId)) {
    created.add(runId);
    await assert.doesNotReject(async () => {
      await rig.runOf(runId);
    });
  }
  const n = tag.replace(/^f/, "").replace(/_.*$/, "");
  return rig.callOf({
    runId,
    lineageId: runId,
    messages: [{ role: "user", content: `U-F${n}|` }],
    ...over,
  });
}

async function failure(
  tag: string,
  details: Record<string, string>,
  over: Partial<LlmCall> = {},
): Promise<InterpreterError> {
  const rig = rigOf();
  rig.events.length = 0;
  const input = await callFor(tag, over);
  let caught: InterpreterError | undefined;
  await assert.rejects(rig.port.call(input), (error: unknown) => {
    assert.ok(error instanceof InterpreterError, "the call rejected with an InterpreterError");
    caught = error;
    return true;
  });
  assert.ok(caught !== undefined, "the call rejected");
  assert.equal(caught.code, "INTERPRETER_LLM_FAILED");
  assert.equal(caught.message, "llm call failed");
  assert.equal(caught.node, "extract");
  assert.deepEqual(caught.details, details);
  assert.ok(!JSON.stringify(caught).includes(MARKER), "the error holds no secret");
  assert.ok(!caught.message.includes(MARKER), "the message holds no secret");
  return caught;
}

async function rowsOf(tag: string): Promise<CallRow[]> {
  const rig = rigOf();
  return withTenantTx(rig.db.ownerPool, rig.ctx, async (tx) => {
    const result = await tx.query<CallRow>(
      `SELECT call_id, state, error_code, decision_id, request_ref, response_ref, attempts
         FROM ursitoare.llm_call
        WHERE tenant_id = $1 AND run_id = $2
        ORDER BY call_id`,
      [rig.ctx.tenantId, `r_${tag}`],
    );
    return result.rows;
  });
}

async function decisionsOf(tag: string): Promise<DecisionRow[]> {
  const rig = rigOf();
  return withTenantTx(rig.db.ownerPool, rig.ctx, async (tx) => {
    const result = await tx.query<DecisionRow>(
      `SELECT decision_id, decision
         FROM ursitoare.policy_decision
        WHERE tenant_id = $1 AND run_id = $2
        ORDER BY decided_at, decision_id`,
      [rig.ctx.tenantId, `r_${tag}`],
    );
    return result.rows;
  });
}

function fakeCallsOf(tag: string): number {
  return rigOf().fake.calls({ callHeader: `r_${tag}:extract:0:0:1:0` }).length;
}

function streamOf(status: number, body: string): GatewayStream {
  const bytes = new TextEncoder().encode(body);
  return {
    status,
    headers: { "content-type": "text/event-stream" },
    body: new ReadableStream<Uint8Array>({
      start(controller) {
        if (bytes.length > 0) controller.enqueue(bytes);
        controller.close();
      },
    }),
    async cancel(): Promise<void> {},
  };
}

const SSE_ERR =
  "event: error\n" +
  'data: {"type":"error","error":{"type":"overloaded_error","message":"' +
  MARKER +
  '"}}\n\n';

async function providerRow(
  tag: string,
  details: Record<string, string>,
  state: string,
  errorCode: string,
  fakeCalls: number,
  over: Partial<LlmCall> = {},
): Promise<void> {
  const error = await failure(tag, details, over);
  assert.equal(error.details["reason"], details["reason"]);
  const rows = await rowsOf(tag);
  assert.equal(rows.length, 1, "one journal row exists");
  const row = rows[0];
  assert.ok(row !== undefined);
  assert.equal(row.state, state);
  assert.equal(row.error_code, errorCode);
  const decisions = await decisionsOf(tag);
  assert.equal(decisions.length, 1, "one decision row exists");
  assert.equal(decisions[0]?.decision, "allow");
  assert.equal(row.decision_id, decisions[0]?.decision_id);
  assert.equal(fakeCallsOf(tag), fakeCalls);
}

async function noRow(tag: string, decisions: number): Promise<void> {
  assert.equal((await rowsOf(tag)).length, 0, "no journal row was written");
  assert.equal((await decisionsOf(tag)).length, decisions, "the decision rows match");
}

test("C-70229305 provider statuses fail the row with their code (F1 to F3 F7)", async () => {
  resetHooks();
  const rig = rigOf();
  await providerRow("f1", { reason: "llm_rate_limited", status: "429" }, "failed", "LLM_RATE_LIMITED", 1);
  assert.deepEqual(rig.events.slice(-2), ["sendStream", "fail"]);
  await providerRow("f2", { reason: "llm_provider_error", status: "500" }, "failed", "LLM_PROVIDER_ERROR", 1);
  await providerRow("f3", { reason: "llm_provider_refused", status: "401" }, "failed", "LLM_PROVIDER_REFUSED", 1);
  hooks.sendStream = async () => streamOf(302, "");
  await providerRow("f7", { reason: "llm_provider_error", status: "302" }, "failed", "LLM_PROVIDER_ERROR", 0);
  resetHooks();
});

test("C-70229305 a failing send, an error event and an unstorable answer fail the row (F4 to F6)", async () => {
  resetHooks();
  hooks.sendStream = async () => {
    throw new Error("offline " + MARKER);
  };
  await providerRow("f4", { reason: "llm_unavailable", stage: "send" }, "failed", "LLM_UNAVAILABLE", 0);

  hooks.sendStream = async () => streamOf(200, SSE_ERR);
  await providerRow(
    "f5",
    { reason: "llm_stream_invalid", cause: "error_event" },
    "failed",
    "LLM_STREAM_INVALID",
    0,
  );
  resetHooks();

  await providerRow("f6", { reason: "payload_store" }, "failed", "RUN_DATA_INVALID", 1);
  const row = (await rowsOf("f6"))[0];
  assert.ok(row !== undefined);
  assert.ok(row.request_ref !== null, "the request payload is stored");
  assert.ok(row.response_ref === null, "the answer payload is not stored");
  const stored = await rigOf().deps.store.getPayload(rigOf().ctx, row.request_ref);
  assert.ok(stored !== null, "the request payload is readable");
});

test("C-70229305 lookup, adapter and request failures leave no row (F8 to F12)", async () => {
  resetHooks();
  const rig = rigOf();

  hooks.providerGet = async () => null;
  await failure("f8", { reason: "llm_provider_not_found" });
  await noRow("f8", 0);
  assert.deepEqual(rig.events, []);

  hooks.providerGet = async () => ({ ...CLAUDE, state: "disabled" });
  await failure("f9", { reason: "llm_provider_refused", cause: "disabled" });
  await noRow("f9", 0);
  resetHooks();

  hooks.adapters = {};
  await failure("f10", { reason: "llm_adapter_missing" });
  await noRow("f10", 1);
  resetHooks();

  hooks.resolveProvider = async () => null;
  await failure("f11", { reason: "llm_credential_missing" });
  await noRow("f11", 1);
  resetHooks();

  await failure("f12", { reason: "llm_request_invalid", field: "maxTokens", cause: "bad_value" }, {
    maxTokens: 0,
  });
  await noRow("f12", 0);
  assert.deepEqual(rig.events, []);
});

test("C-70229305 an expired permit between begin and send closes the row as failed (F13)", async () => {
  resetHooks();
  const rig = rigOf();
  const real = createLlmJournal(rig.db.appPool);
  hooks.begin = async (ctx, input) => {
    const answer = await real.begin(ctx, input);
    hooks.skewMs = 60_001;
    return answer;
  };
  await providerRow("f13", { reason: "llm_request_invalid", cause: "expired" }, "failed", "LLM_REQUEST_INVALID", 0);
  assert.deepEqual(rig.events, ["check", "begin", "fail"]);
  resetHooks();
});

const NON_DENIAL_CODES = [
  "LLM_CREDENTIAL_MISSING",
  "LLM_ADAPTER_MISSING",
  "LLM_REQUEST_INVALID",
  "LLM_PROVIDER_REFUSED",
  "LLM_RATE_LIMITED",
  "LLM_PROVIDER_ERROR",
  "LLM_STREAM_INVALID",
  "LLM_UNAVAILABLE",
  "LLM_ORIGIN_REFUSED",
  "LLM_PROVIDER_EXISTS",
  "LLM_PROVIDER_NOT_FOUND",
  "LLM_CAPABILITY_MISSING",
] as const;

test("C-70229305 every LlmError code maps to its lower-cased reason with codes only (F14)", async () => {
  assert.equal(NON_DENIAL_CODES.length, 12);
  for (const code of NON_DENIAL_CODES) {
    resetHooks();
    const adapter: LlmProvider = {
      kind: "anthropic",
      build(): never {
        throw new LlmError(code, "x", {
          status: "429",
          stage: "idle",
          field: "Bad Field",
          reason: "r",
          id: MARKER,
        });
      },
      events(): AsyncIterable<LlmEvent> {
        throw new Error("unused");
      },
    };
    hooks.adapters = { anthropic: adapter };
    await failure("f14", { reason: code.toLowerCase(), status: "429", stage: "idle", cause: "r" });
    await noRow("f14", NON_DENIAL_CODES.indexOf(code) + 1);
  }
  resetHooks();
});

test("C-70229305 each JournalError from begin maps without a fail call (F15)", async () => {
  const rig = rigOf();
  const cases: [JournalError, Record<string, string>][] = [
    [new JournalError("JOURNAL_INVALID", "x", { field: "lineageId" }), { reason: "journal_invalid", field: "lineageId" }],
    [new JournalError("JOURNAL_MISMATCH", "x", { callId: "c" }), { reason: "journal_mismatch" }],
    [new JournalError("JOURNAL_SUPERSEDED", "x", { callId: "c" }), { reason: "journal_superseded" }],
    [new JournalError("JOURNAL_NOT_FOUND", "x", { callId: "c" }), { reason: "journal_not_found" }],
    [new JournalError("JOURNAL_UNAVAILABLE", "x", { reason: "57P01" }), { reason: "journal_unavailable" }],
  ];
  let seen = 0;
  for (const [thrown, details] of cases) {
    resetHooks();
    hooks.begin = async () => {
      throw thrown;
    };
    await failure("f15", details);
    seen += 1;
    assert.deepEqual(rig.events, ["check", "begin"]);
    await noRow("f15", seen);
  }
  resetHooks();
});

test("C-70229305 a failing complete closes the row as failed and a failing fail keeps the error (F16 F17)", async () => {
  resetHooks();
  const rig = rigOf();
  const broken = new JournalError("JOURNAL_MISMATCH", "x", { callId: "c", field: "request_digest" });
  hooks.complete = async () => {
    throw broken;
  };
  const details = { reason: "journal_mismatch", field: "request_digest" };
  await providerRow("f16", details, "failed", "JOURNAL_MISMATCH", 1);
  assert.deepEqual(rig.events, ["check", "begin", "sendStream", "complete", "fail"]);

  hooks.fail = async () => {
    throw new Error("db down " + MARKER);
  };
  await failure("f17", details);
  assert.deepEqual(rig.events.slice(-2), ["complete", "fail"]);
  const rows = await rowsOf("f17");
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.state, "sent");
  assert.equal(rows[0]?.attempts.length, 1);
  assert.equal(rows[0]?.attempts[0]?.outcome, "pending");
  resetHooks();
});

test("C-70229305 a plain error and an unstorable request map to port_failed and payload_store (F18 F19)", async () => {
  resetHooks();
  const rig = rigOf();
  hooks.begin = async () => {
    throw new Error("db password=hunter2 " + MARKER);
  };
  const error = await failure("f18", { reason: "port_failed" });
  assert.ok(!JSON.stringify(error).includes("hunter2"), "the error holds no password");
  await noRow("f18", 1);
  resetHooks();

  await failure("f19", { reason: "payload_store" }, {
    messages: [{ role: "user", content: "a\u0000b" }],
  });
  await noRow("f19", 1);
  assert.deepEqual(rig.events, ["check"]);
  assert.equal(fakeCallsOf("f19"), 0);
});

test("C-70229305 a missing or textless payload for text is response_missing (F20)", async () => {
  resetHooks();
  const rig = rigOf();
  const answer = async (responseRef: string): Promise<void> => {
    const outcome: LlmOutcome = {
      responseRef,
      usage: null,
      snapshotReported: null,
      costMicros: 0,
      currency: "USD",
      callId: "c",
      decisionId: null,
      reused: false,
    };
    let caught: InterpreterError | undefined;
    await assert.rejects(rig.port.text(rig.ctx, outcome), (error: unknown) => {
      assert.ok(error instanceof InterpreterError, "text rejected with an InterpreterError");
      caught = error;
      return true;
    });
    assert.ok(caught !== undefined);
    assert.equal(caught.code, "INTERPRETER_LLM_FAILED");
    assert.equal(caught.message, "llm call failed");
    assert.equal(caught.node, null);
    assert.deepEqual(caught.details, { reason: "response_missing" });
  };
  rig.events.length = 0;
  await answer("0".repeat(64));
  const digest = await rig.deps.store.putPayload(rig.ctx, { nope: 1 });
  await answer(digest);
  assert.deepEqual(rig.events, []);
});

test("C-70229305 an attempt or generation below its minimum is journal_invalid (F21)", async () => {
  resetHooks();
  const rig = rigOf();
  await failure("f21", { reason: "journal_invalid", field: "attempt" }, { schemaAttempt: 0 });
  assert.deepEqual(rig.events, ["check", "begin"]);
  await failure("f21", { reason: "journal_invalid", field: "generation" }, { stepAttempt: 0 });
  assert.deepEqual(rig.events, ["check", "begin"]);
  await noRow("f21", 2);
  assert.equal(fakeCallsOf("f21"), 0);
  assert.equal(CALL.schemaAttempt, 1);
});

test("C-70229305 no journal or decision row holds the secret marker", async () => {
  const rig = rigOf();
  const dump = await withTenantTx(rig.db.ownerPool, rig.ctx, async (tx) => {
    const calls = await tx.query("SELECT to_jsonb(c) AS j FROM ursitoare.llm_call c");
    const decisions = await tx.query("SELECT to_jsonb(d) AS j FROM ursitoare.policy_decision d");
    return JSON.stringify([calls.rows, decisions.rows]);
  });
  assert.ok(dump.length > 2, "rows were written");
  assert.ok(!dump.includes(MARKER), "no row holds the secret marker");
  assert.equal(fakeCallsOf("f1") + fakeCallsOf("f2") + fakeCallsOf("f3") + fakeCallsOf("f6"), 4);
});
