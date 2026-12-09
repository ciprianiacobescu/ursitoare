import assert from "node:assert/strict";
import { test } from "node:test";

import type {
  FlowNode,
  JsonValue,
  LlmExtractNode,
  LlmGenerateNode,
  NodeKind,
} from "../../authoring/index.ts";
import { InterpreterError } from "../errors.ts";
import type {
  EffectMode,
  LlmCall,
  LlmPin,
  NodeOutcome,
  NodeRuntime,
  NodeServices,
} from "../types.ts";
import type { NodeHooks } from "../hooks/types.ts";
import {
  DEC,
  DECIDE_SCHEMA,
  EX,
  GEN,
  PIN,
  PINS,
  llmServices,
  scriptedPort,
  stepCtx,
} from "../../../test/support/llm-runtime/fixtures.ts";
import type {
  ScriptedAnswer,
  ScriptedPort,
} from "../../../test/support/llm-runtime/fixtures.ts";
import {
  LLM_LIMITS,
  llmDecideRuntime,
  llmExtractRuntime,
  llmGenerateRuntime,
} from "./llm.ts";

const EXTRACT_SUFFIX =
  "Use only the text in the user message. Reply with one JSON object that matches the output schema and nothing else.";
const GENERATE_SUFFIX =
  "Reply with one JSON object that matches the output schema and nothing else.";
const DECIDE_SUFFIX =
  'Choose exactly one outcome from: approve, reject. Reply with one JSON object {"outcome": <one of them>, "rationale": <one short sentence>} and nothing else.';

interface RunOptions {
  pins?: Readonly<Record<string, LlmPin>>;
  inputs?: JsonValue;
  taint?: readonly string[];
  ownerTeam?: string;
}

interface RunResult {
  outcome: NodeOutcome;
  port: ScriptedPort;
  steps: string[];
  stored: JsonValue[];
}

function llmCallAt(port: ScriptedPort, index: number): LlmCall {
  const call = port.calls[index];
  assert.ok(call !== undefined, `call ${index + 1} was recorded`);
  return call;
}

async function run(
  runtime: NodeRuntime,
  node: FlowNode,
  kind: NodeKind,
  mode: EffectMode,
  answers: readonly ScriptedAnswer[],
  options: RunOptions = {},
): Promise<RunResult> {
  let outcome: NodeOutcome | undefined = undefined;
  let port: ScriptedPort | undefined = undefined;
  let steps: string[] = [];
  let stored: JsonValue[] = [];
  await assert.doesNotReject(async () => {
    port = scriptedPort(answers);
    const built = llmServices({
      port,
      pins: options.pins ?? PINS.profiles,
      inputs: options.inputs ?? { text: "Acme invoice" },
      ...(options.taint === undefined ? {} : { taint: options.taint }),
      ...(options.ownerTeam === undefined ? {} : { ownerTeam: options.ownerTeam }),
    });
    steps = built.steps;
    stored = built.stored;
    outcome = await runtime.execute(node, stepCtx(kind, mode), built.services);
  });
  assert.ok(outcome !== undefined, "the runtime returned an outcome");
  assert.ok(port !== undefined, "the port was built");
  return { outcome, port, steps, stored };
}

async function failure(
  runtime: NodeRuntime,
  node: FlowNode,
  kind: NodeKind,
  answers: readonly ScriptedAnswer[],
  pins: Readonly<Record<string, LlmPin>>,
  inputs: JsonValue,
): Promise<{ error: InterpreterError; port: ScriptedPort }> {
  const port = scriptedPort(answers);
  const built = llmServices({ port, pins, inputs });
  let error: InterpreterError | undefined = undefined;
  await assert.rejects(
    runtime.execute(node, stepCtx(kind, "stub"), built.services),
    (thrown: unknown) => {
      assert.ok(thrown instanceof InterpreterError, "the runtime threw an InterpreterError");
      error = thrown;
      return true;
    },
  );
  assert.ok(error !== undefined, "the rejection carried the error");
  return { error, port };
}

test("C-b9630fa2 extract generate and decide build their calls and answer", async () => {
  assert.equal(typeof llmExtractRuntime.execute, "function");
  assert.equal(typeof llmGenerateRuntime.execute, "function");
  assert.equal(typeof llmDecideRuntime.execute, "function");
  assert.equal(typeof LLM_LIMITS, "object");

  assert.equal(Object.isFrozen(LLM_LIMITS), true);
  assert.deepEqual(LLM_LIMITS, { defaultMaxTokens: 1024, maxRetries: 5, maxBudgetCalls: 10 });

  const e1 = await run(llmExtractRuntime, EX, "llm.extract", "stub", [
    { text: '{"vendor":"Acme"}', costMicros: 303, snapshotReported: "haiku-2026-12-01-b" },
  ]);
  assert.deepEqual(e1.outcome, {
    output: { vendor: "Acme" },
    outcome: null,
    next: "done",
    end: null,
    llm: {
      modelAlias: "haiku-fast",
      snapshotResolved: "haiku-2026-12-01",
      snapshotReported: "haiku-2026-12-01-b",
      costMicros: 303,
      currency: "USD",
    },
  });
  assert.deepEqual(llmCallAt(e1.port, 0), {
    tenant: { tenantId: "tenant_a", reviewProfile: "solo" },
    runId: "conformance",
    lineageId: "conformance",
    flowId: "conformance",
    ownerTeam: "",
    nodeId: "node_under_test",
    kind: "llm.extract",
    mode: "stub",
    principal: { userId: "u_conformance", kind: "human" },
    stepAttempt: 1,
    schemaAttempt: 1,
    pin: PIN,
    system: `Extract the vendor.\n\n${EXTRACT_SUFFIX}`,
    messages: [{ role: "user", content: '{"text":"Acme invoice"}' }],
    maxTokens: 256,
    temperature: 0,
    jsonSchema: (EX as LlmExtractNode).output_schema,
    taint: ["untrusted"],
  });
  assert.equal(e1.port.calls.length, 1);
  assert.deepEqual(e1.steps, ["node_under_test:llm:1"]);
  assert.deepEqual(e1.stored, [
    {
      responseRef: "resp:1",
      usage: null,
      snapshotReported: "haiku-2026-12-01-b",
      costMicros: 303,
      currency: "USD",
      callId: "call:1",
      decisionId: null,
      reused: false,
    },
  ]);
  assert.ok(!JSON.stringify(e1.stored).includes("Acme"), "the stored step holds no answer text");

  const e2 = await run(
    llmGenerateRuntime,
    GEN,
    "llm.generate",
    "stub",
    [{ text: '{"summary":"Q3 is up."}' }],
    { inputs: { topic: "Q3" } },
  );
  assert.deepEqual(e2.outcome.output, { summary: "Q3 is up." });
  assert.equal(e2.outcome.outcome, null);
  assert.equal(e2.outcome.next, "done");
  assert.equal(e2.outcome.end, null);
  assert.deepEqual(e2.outcome.llm, {
    modelAlias: "haiku-fast",
    snapshotResolved: "haiku-2026-12-01",
    snapshotReported: null,
    costMicros: null,
    currency: null,
  });
  const genCall = llmCallAt(e2.port, 0);
  assert.equal(genCall.system, `Write a one-line summary.\n\n${GENERATE_SUFFIX}`);
  assert.deepEqual(genCall.messages, [{ role: "user", content: '{"topic":"Q3"}' }]);

  const e3 = await run(
    llmDecideRuntime,
    DEC,
    "llm.decide",
    "stub",
    [{ text: '{"outcome":"reject","rationale":"Blocked vendor."}' }],
    { inputs: { status: "blocked" } },
  );
  assert.deepEqual(e3.outcome.output, { outcome: "reject", rationale: "Blocked vendor." });
  assert.equal(e3.outcome.outcome, "reject");
  assert.equal(e3.outcome.next, "stop");
  const decCall = llmCallAt(e3.port, 0);
  assert.equal(decCall.system, `Reject blocked vendors.\n\n${DECIDE_SUFFIX}`);
  assert.deepEqual(decCall.jsonSchema, DECIDE_SCHEMA);
  assert.deepEqual(decCall.messages, [{ role: "user", content: '{"status":"blocked"}' }]);

  const e4 = await run(
    llmExtractRuntime,
    EX,
    "llm.extract",
    "mock",
    [{ text: '{"vendor":"Acme"}' }],
    { pins: {}, inputs: { text: "Acme invoice" } },
  );
  assert.deepEqual(e4.outcome, {
    output: { vendor: "Acme" },
    outcome: null,
    next: "done",
    end: null,
  });
  const mockCall = llmCallAt(e4.port, 0);
  assert.equal(mockCall.pin, null);
  assert.equal(mockCall.maxTokens, 1024);
  assert.equal(Object.hasOwn(mockCall, "temperature"), false);
});

test("C-1eb3fd5d a fenced or invalid answer is retried with the error text and the retries are bounded", async () => {
  assert.equal(typeof llmExtractRuntime.execute, "function");
  assert.equal(typeof llmGenerateRuntime.execute, "function");
  assert.equal(typeof llmDecideRuntime.execute, "function");

  const pinsWith = (schemaRetries: number): Readonly<Record<string, LlmPin>> => ({
    "default@production": { ...PIN, schemaRetries },
  });

  const r1 = await run(
    llmExtractRuntime,
    EX,
    "llm.extract",
    "stub",
    [{ text: "not json" }, { text: '```json\n{"vendor":"Acme"}\n```' }],
    { pins: pinsWith(2), inputs: { text: "Acme invoice" } },
  );
  assert.deepEqual(r1.outcome.output, { vendor: "Acme" });
  assert.deepEqual(r1.steps, ["node_under_test:llm:1", "node_under_test:llm:2"]);
  assert.equal(r1.port.calls.length, 2);
  const r1Second = llmCallAt(r1.port, 1);
  assert.equal(r1Second.schemaAttempt, 2);
  assert.deepEqual(r1Second.messages, [
    { role: "user", content: '{"text":"Acme invoice"}' },
    { role: "assistant", content: "not json" },
    {
      role: "user",
      content:
        "That answer does not match the schema (parse at /). Reply with one corrected JSON object and nothing else.",
    },
  ]);

  const r2 = await failure(
    llmExtractRuntime,
    EX,
    "llm.extract",
    [{ text: '{"vendor":5}' }, { text: '{"vendor":5}' }, { text: '{"vendor":5}' }],
    pinsWith(2),
    { text: "Acme invoice" },
  );
  assert.equal(r2.error.code, "INTERPRETER_LLM_OUTPUT_INVALID");
  assert.deepEqual(r2.error.details, { attempts: "3", path: "/vendor", keyword: "type" });
  assert.ok(!r2.error.message.includes("Acme"), "the message holds no model text");
  assert.equal(r2.port.calls.length, 3);
  assert.equal(llmCallAt(r2.port, 2).messages.length, 5);

  const r3 = await failure(
    llmExtractRuntime,
    EX,
    "llm.extract",
    [{ text: '{"vendor":5}' }],
    pinsWith(0),
    { text: "Acme invoice" },
  );
  assert.deepEqual(r3.error.details, { attempts: "1", path: "/vendor", keyword: "type" });
  assert.equal(r3.port.calls.length, 1);

  const r4 = await failure(
    llmDecideRuntime,
    DEC,
    "llm.decide",
    [
      { text: '{"outcome":"maybe","rationale":"r"}' },
      { text: '{"outcome":"maybe","rationale":"r"}' },
      { text: '{"outcome":"maybe","rationale":"r"}' },
    ],
    pinsWith(2),
    { status: "blocked" },
  );
  assert.deepEqual(r4.error.details, { attempts: "3", path: "/outcome", keyword: "enum" });
  assert.equal(r4.port.calls.length, 3);

  const r5 = await failure(
    llmExtractRuntime,
    EX,
    "llm.extract",
    Array.from({ length: 8 }, () => ({ text: '{"vendor":5}' })),
    pinsWith(9),
    { text: "Acme invoice" },
  );
  assert.deepEqual(r5.error.details, { attempts: "6", path: "/vendor", keyword: "type" });
  assert.equal(r5.port.calls.length, 6);

  const r6 = await failure(
    llmExtractRuntime,
    EX,
    "llm.extract",
    [{ text: "```\n```" }],
    pinsWith(0),
    { text: "Acme invoice" },
  );
  assert.deepEqual(r6.error.details, { attempts: "1", path: "/", keyword: "parse" });
  assert.equal(r6.port.calls.length, 1);

  const r7 = await failure(
    llmExtractRuntime,
    EX,
    "llm.extract",
    [
      { text: '{"vendor":"A\\u0000"}' },
      { text: '{"vendor":"A\\u0000"}' },
      { text: '{"vendor":"A\\u0000"}' },
    ],
    pinsWith(2),
    { text: "Acme invoice" },
  );
  assert.deepEqual(r7.error.details, { attempts: "3", path: "/", keyword: "payload" });
  assert.equal(r7.port.calls.length, 3);

  const mapNode: LlmGenerateNode = {
    ...(GEN as LlmGenerateNode),
    output_schema: { type: "object", additionalProperties: { type: "integer" } },
  };
  const r8 = await failure(
    llmGenerateRuntime,
    mapNode,
    "llm.generate",
    [{ text: '{"\\ud800x":"s"}' }],
    pinsWith(0),
    { topic: "Q3" },
  );
  assert.deepEqual(r8.error.details, { attempts: "1", path: "/", keyword: "type" });
  assert.equal(r8.port.calls.length, 1);
});

function withBudget(budget: { max_calls?: number; max_cost_micros?: number }): FlowNode {
  return { ...(EX as LlmExtractNode), budget } as FlowNode;
}

const BAD: ScriptedAnswer = { text: '{"vendor":5}' };
const OK: ScriptedAnswer = { text: '{"vendor":"Acme"}' };
const EXTRACT_INPUT = { text: "Acme invoice" };

test("C-f61fd05b call and cost budgets stop a visit", async () => {
  const b1 = await failure(llmExtractRuntime, withBudget({ max_calls: 1 }), "llm.extract", [BAD], PINS.profiles, EXTRACT_INPUT);
  assert.equal(b1.error.code, "INTERPRETER_LLM_BUDGET");
  assert.deepEqual(b1.error.details, { limit: "max_calls" });
  assert.equal(b1.port.calls.length, 1);

  const b2 = await failure(
    llmExtractRuntime,
    withBudget({ max_cost_micros: 100 }),
    "llm.extract",
    [{ ...OK, costMicros: 300 }],
    PINS.profiles,
    EXTRACT_INPUT,
  );
  assert.equal(b2.error.code, "INTERPRETER_LLM_BUDGET");
  assert.deepEqual(b2.error.details, { limit: "max_cost_micros", reason: "exceeded" });
  assert.equal(b2.port.calls.length, 1);

  const b3 = await failure(
    llmExtractRuntime,
    withBudget({ max_cost_micros: 300 }),
    "llm.extract",
    [{ ...BAD, costMicros: 300 }],
    PINS.profiles,
    EXTRACT_INPUT,
  );
  assert.deepEqual(b3.error.details, { limit: "max_cost_micros", reason: "reached" });
  assert.equal(b3.port.calls.length, 1);

  const b4 = await failure(llmExtractRuntime, withBudget({ max_cost_micros: 0 }), "llm.extract", [OK], PINS.profiles, EXTRACT_INPUT);
  assert.equal(b4.error.code, "INTERPRETER_LLM_BUDGET");
  assert.deepEqual(b4.error.details, { limit: "max_cost_micros", reason: "reached" });
  assert.equal(b4.port.calls.length, 0);

  const b5 = await run(llmExtractRuntime, withBudget({ max_cost_micros: 100 }), "llm.extract", "stub", [BAD, OK], {
    inputs: EXTRACT_INPUT,
  });
  assert.deepEqual(b5.outcome.output, { vendor: "Acme" });
  assert.equal(b5.port.calls.length, 2);
  assert.equal(b5.outcome.llm?.costMicros, null);
  assert.equal(b5.outcome.llm?.currency, null);
});

test("C-d72ff0bf failures carry codes and reasons only", async () => {
  const f1 = await failure(llmExtractRuntime, EX, "llm.extract", [OK], {}, EXTRACT_INPUT);
  assert.equal(f1.error.code, "INTERPRETER_NO_LLM");
  assert.deepEqual(f1.error.details, { reason: "pin_missing", ref: "default@production" });
  assert.equal(f1.port.calls.length, 0);

  const noPort = llmServices({ pins: PINS.profiles, inputs: EXTRACT_INPUT });
  await assert.rejects(llmExtractRuntime.execute(EX, stepCtx("llm.extract", "stub"), noPort.services), (e: unknown) => {
    assert.ok(e instanceof InterpreterError);
    assert.equal(e.code, "INTERPRETER_NO_LLM");
    assert.deepEqual(e.details, { reason: "port_missing" });
    return true;
  });

  const failing = (base: ScriptedPort, callError: Error | null, textError: Error | null): ScriptedPort => ({
    calls: base.calls,
    call: async (call) => {
      if (callError !== null) throw callError;
      return base.call(call);
    },
    text: async (tenant, outcome) => {
      if (textError !== null) throw textError;
      return base.text(tenant, outcome);
    },
  });
  const exec = async (port: ScriptedPort): Promise<InterpreterError> => {
    const built = llmServices({ port, pins: PINS.profiles, inputs: EXTRACT_INPUT });
    let caught: InterpreterError | undefined = undefined;
    await assert.rejects(llmExtractRuntime.execute(EX, stepCtx("llm.extract", "stub"), built.services), (e: unknown) => {
      assert.ok(e instanceof InterpreterError);
      caught = e;
      return true;
    });
    assert.ok(caught !== undefined);
    return caught;
  };

  const f3 = await exec(failing(scriptedPort([OK]), new Error("provider said secret-text"), null));
  assert.equal(f3.code, "INTERPRETER_LLM_FAILED");
  assert.deepEqual(f3.details, { reason: "port_failed" });
  assert.ok(!f3.message.includes("secret-text"));

  const denied = new InterpreterError("INTERPRETER_LLM_DENIED", "denied", null, { reason: "policy", decisionId: "pd_1" });
  const f4 = await exec(failing(scriptedPort([OK]), denied, null));
  assert.equal(f4.code, "INTERPRETER_LLM_DENIED");
  assert.deepEqual(f4.details, { reason: "policy", decisionId: "pd_1" });

  const missing = new InterpreterError("INTERPRETER_LLM_FAILED", "missing", null, { reason: "response_missing" });
  const f5 = await exec(failing(scriptedPort([OK]), null, missing));
  assert.equal(f5.code, "INTERPRETER_LLM_FAILED");
  assert.deepEqual(f5.details, { reason: "response_missing" });

  const decided: string[] = [];
  const built = llmServices({ port: scriptedPort([{ ...OK, decisionId: "pd_7" }]), pins: PINS.profiles, inputs: EXTRACT_INPUT });
  const services = { ...built.services, decided: (id: string): void => void decided.push(id) };
  const done = await llmExtractRuntime.execute(EX, stepCtx("llm.extract", "stub"), services);
  assert.deepEqual(done.output, { vendor: "Acme" });
  assert.deepEqual(decided, ["pd_7"]);
});

test("C-d09d39e4 an LLM runtime refuses hooks before any hook, port call or step", async () => {
  const port = scriptedPort([OK]);
  const built = llmServices({ port, pins: PINS.profiles, inputs: EXTRACT_INPUT });
  const called: string[] = [];
  const hooks: NodeHooks = {
    async pre(_input: JsonValue | null): Promise<never> {
      called.push("pre");
      throw new Error("the pre hook ran");
    },
    async post(_result: {
      output: JsonValue | null;
      outcome: string | null;
      next: string | null;
    }): Promise<never> {
      called.push("post");
      throw new Error("the post hook ran");
    },
  };
  const services: NodeServices = { ...built.services, hooks };
  await assert.rejects(
    llmExtractRuntime.execute(EX, stepCtx("llm.extract", "stub"), services),
    (thrown: unknown) => {
      assert.ok(thrown instanceof InterpreterError);
      assert.equal(thrown.code, "INTERPRETER_LLM_FAILED");
      assert.equal(thrown.node, "node_under_test");
      assert.deepEqual(thrown.details, { reason: "hooks_unsupported" });
      return true;
    },
  );
  assert.deepEqual(called, [], "no hook ran");
  assert.deepEqual(port.calls, [], "the port was not called");
  assert.deepEqual(built.steps, [], "no step was recorded");
});
