import assert from "node:assert/strict";
import { test } from "node:test";

import { NODE_KINDS } from "../authoring/index.ts";
import type { LlmExtractNode, LlmGenerateNode, NodeKind } from "../authoring/index.ts";
import {
  InterpreterError,
  nodeRuntimeFor,
  registerNodeRuntime,
  SUPPORTED_KINDS,
} from "./index.ts";
import type { NodeOutcome, NodeRuntime } from "./index.ts";
import { codeRuntime } from "./runtimes/code.ts";
import {
  llmDecideRuntime,
  llmExtractRuntime,
  llmGenerateRuntime,
  llmOutputSchema,
} from "./runtimes/llm.ts";
import {
  DEC,
  DECIDE_SCHEMA,
  EX,
  GEN,
  LOOKUP,
} from "../../test/support/llm-runtime/fixtures.ts";

const OUTCOME: NodeOutcome = { output: null, outcome: null, next: null, end: null };
const RT: NodeRuntime = { execute: async () => OUTCOME };

function codeAndKind(run: () => void): { code: string; kind: unknown } {
  try {
    run();
  } catch (error) {
    assert.ok(error instanceof InterpreterError, "throws InterpreterError");
    return { code: error.code, kind: error.details["kind"] };
  }
  return { code: "NONE", kind: undefined };
}

const EIGHT_KINDS: readonly NodeKind[] = [
  "block",
  "code",
  "end",
  "llm.decide",
  "llm.extract",
  "llm.generate",
  "switch",
  "wait",
];

test("C-93074340 The three LLM kinds have their own runtimes", () => {
  assert.equal(typeof llmOutputSchema, "function");
  assert.ok(
    nodeRuntimeFor("llm.extract") === llmExtractRuntime,
    "llm.extract resolves to llmExtractRuntime",
  );
  assert.ok(
    nodeRuntimeFor("llm.generate") === llmGenerateRuntime,
    "llm.generate resolves to llmGenerateRuntime",
  );
  assert.ok(
    nodeRuntimeFor("llm.decide") === llmDecideRuntime,
    "llm.decide resolves to llmDecideRuntime",
  );
  assert.equal(nodeRuntimeFor("agent"), undefined);
  assert.equal(typeof llmExtractRuntime.execute, "function");
  assert.equal(typeof llmGenerateRuntime.execute, "function");
  assert.equal(typeof llmDecideRuntime.execute, "function");
  assert.deepEqual(codeAndKind(() => registerNodeRuntime("llm.extract", RT)), {
    code: "NODE_RUNTIME_DUPLICATE",
    kind: "llm.extract",
  });
  assert.ok(
    llmOutputSchema(EX) === (EX as LlmExtractNode).output_schema,
    "EX keeps its schema object",
  );
  assert.ok(
    llmOutputSchema(GEN) === (GEN as LlmGenerateNode).output_schema,
    "GEN keeps its schema object",
  );
  assert.deepEqual(llmOutputSchema(DEC), DECIDE_SCHEMA);
  assert.equal(llmOutputSchema(LOOKUP), null);
});

test("C-f3de9ac6 built-in kinds are registered and the rest are not", () => {
  assert.deepEqual(SUPPORTED_KINDS, [...EIGHT_KINDS]);
  assert.equal(NODE_KINDS.length, 14);
  for (const kind of NODE_KINDS) {
    const runtime = nodeRuntimeFor(kind);
    if (SUPPORTED_KINDS.includes(kind)) {
      assert.equal(typeof runtime?.execute, "function", `${kind} has a runtime`);
    } else {
      assert.equal(runtime, undefined, `${kind} has none`);
    }
  }
  assert.equal(nodeRuntimeFor("constructor" as NodeKind), undefined);
});

test("C-f3de9ac6 the eight built-in kinds and their runtimes", () => {
  assert.deepEqual(SUPPORTED_KINDS, [...EIGHT_KINDS]);
  for (const kind of EIGHT_KINDS) {
    assert.equal(typeof nodeRuntimeFor(kind)?.execute, "function", `${kind} has a runtime`);
  }
  for (const kind of NODE_KINDS) {
    if (!EIGHT_KINDS.includes(kind)) {
      assert.equal(nodeRuntimeFor(kind), undefined, `${kind} has none`);
    }
  }
  assert.equal(nodeRuntimeFor("code"), codeRuntime);
});

test("C-f3de9ac6 code is built in and runs codeRuntime", () => {
  assert.ok(SUPPORTED_KINDS.includes("code"), "code is a supported kind");
  assert.equal(nodeRuntimeFor("code"), codeRuntime);
});

test("C-f3de9ac6 registration refuses duplicates and invalid runtimes", () => {
  assert.deepEqual(codeAndKind(() => registerNodeRuntime("block", RT)), {
    code: "NODE_RUNTIME_DUPLICATE",
    kind: "block",
  });
  assert.deepEqual(
    codeAndKind(() => registerNodeRuntime("human.form", {} as NodeRuntime)),
    { code: "NODE_RUNTIME_INVALID", kind: "human.form" },
  );
  assert.deepEqual(codeAndKind(() => registerNodeRuntime("nope" as NodeKind, RT)), {
    code: "NODE_RUNTIME_INVALID",
    kind: "nope",
  });
  assert.equal(nodeRuntimeFor("human.form"), undefined);
  registerNodeRuntime("human.form", RT);
  assert.equal(nodeRuntimeFor("human.form"), RT);
  assert.deepEqual(codeAndKind(() => registerNodeRuntime("human.form", RT)), {
    code: "NODE_RUNTIME_DUPLICATE",
    kind: "human.form",
  });
});
