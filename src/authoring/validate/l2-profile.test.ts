import assert from "node:assert/strict";
import { test } from "node:test";

import { emptyCatalogue } from "../format/catalogue.ts";
import type { Catalogue } from "../format/catalogue.ts";
import type { Issue, ValidationResult } from "./types.ts";
import { validateFlow } from "./validate.ts";

const SCHEMA = {
  type: "object",
  properties: { summary: { type: "string" } },
  required: ["summary"],
};

const EXTRACT = {
  kind: "llm.extract",
  input: { text: "${{ inputs.text }}" },
  instructions: "Extract.",
  output_schema: SCHEMA,
  next: "done",
};

const DECIDE = {
  kind: "llm.decide",
  input: { text: "${{ inputs.text }}" },
  instructions: "Decide.",
  outcomes: ["yes", "no"],
  cases: { yes: "done", no: "done" },
};

const AGENT = {
  kind: "agent",
  input: { text: "${{ inputs.text }}" },
  goal: "Do it.",
  tools: ["a.b@1"],
  max_steps: 3,
  output_schema: SCHEMA,
  next: "done",
};

function flow(node: Record<string, unknown>): Record<string, unknown> {
  return {
    ursitoare: "0.1",
    flow: "fixture",
    version: "1.0.0",
    inputs: {
      type: "object",
      properties: { text: { type: "string" } },
      required: ["text"],
    },
    start: "n",
    nodes: { n: node, done: { kind: "end", status: "completed" } },
  };
}

function recordingCatalogue(asked: string[]): Catalogue {
  const known = new Set(["invoice-extract@production", "fast@production"]);
  return {
    ...emptyCatalogue,
    modelProfile(ref: string) {
      asked.push(ref);
      if (known.has(ref)) return { ref };
      if (!ref.includes("@") && known.has(`${ref}@production`)) return { ref };
      return undefined;
    },
  };
}

function run(node: Record<string, unknown>, asked: string[]): ValidationResult {
  let result: ValidationResult | undefined;
  assert.doesNotThrow(() => {
    result = validateFlow(flow(node), recordingCatalogue(asked));
  });
  assert.ok(result);
  return result;
}

function err(path: string, message: string): Issue {
  return { layer: "L2", code: "L2_UNKNOWN_MODEL_PROFILE", node: "n", path, message };
}

test("C-db5f6eb7 L1 known profile is asked and L5 with neither field asks nothing", () => {
  const l1Asked: string[] = [];
  const l1 = run({ ...EXTRACT, profile: "invoice-extract@production" }, l1Asked);
  assert.equal(l1.ok, true);
  assert.deepEqual(l1.errors, []);
  assert.deepEqual(l1.layers_run, ["L1", "L2", "L3"]);
  assert.deepEqual(l1Asked, ["invoice-extract@production"]);

  const l5Asked: string[] = [];
  const l5 = run(EXTRACT, l5Asked);
  assert.deepEqual(l5.errors, []);
  assert.deepEqual(l5Asked, []);
});

test("C-db5f6eb7 L2 unknown profile is one error at profile", () => {
  const asked: string[] = [];
  const r = run({ ...EXTRACT, profile: "invoice-extract@candidate" }, asked);
  assert.equal(r.ok, false);
  assert.deepEqual(r.errors, [
    err("/nodes/n/profile", 'profile "invoice-extract@candidate" does not exist'),
  ]);
  assert.deepEqual(asked, ["invoice-extract@candidate"]);
});

test("C-db5f6eb7 L3 and L4 malformed profile must be name alias and are not asked", () => {
  for (const text of ["fast", "A@b"]) {
    const asked: string[] = [];
    const r = run({ ...EXTRACT, profile: text }, asked);
    assert.equal(r.ok, false, text);
    assert.deepEqual(r.errors, [
      err("/nodes/n/profile", `profile "${text}" must be name@alias`),
    ]);
    assert.deepEqual(asked, [], text);
  }
});

test("C-db5f6eb7 L6 L7 model profile is asked and L8 asks both fields", () => {
  const l6Asked: string[] = [];
  const l6 = run({ ...EXTRACT, model_profile: "fast" }, l6Asked);
  assert.deepEqual(l6.errors, []);
  assert.deepEqual(l6Asked, ["fast"]);

  const l7Asked: string[] = [];
  const l7 = run({ ...EXTRACT, model_profile: "turbo" }, l7Asked);
  assert.deepEqual(l7.errors, [
    err("/nodes/n/model_profile", 'model profile "turbo" does not exist'),
  ]);
  assert.deepEqual(l7Asked, ["turbo"]);

  const l8Asked: string[] = [];
  const l8 = run(
    { ...EXTRACT, profile: "invoice-extract@production", model_profile: "turbo" },
    l8Asked,
  );
  assert.deepEqual(l8.errors, [
    err("/nodes/n/model_profile", 'model profile "turbo" does not exist'),
  ]);
  assert.deepEqual(l8Asked, ["turbo", "invoice-extract@production"]);
});

test("C-db5f6eb7 L9 decide and agent report the same profile error", () => {
  const decideAsked: string[] = [];
  const decide = run({ ...DECIDE, profile: "nope@production" }, decideAsked);
  assert.deepEqual(decide.errors, [
    err("/nodes/n/profile", 'profile "nope@production" does not exist'),
  ]);
  assert.deepEqual(decideAsked, ["nope@production"]);

  const agentAsked: string[] = [];
  const agent = run({ ...AGENT, profile: "nope@production" }, agentAsked);
  assert.ok(
    agent.errors.some(
      (e) =>
        e.code === "L2_UNKNOWN_MODEL_PROFILE" &&
        e.path === "/nodes/n/profile" &&
        e.message === 'profile "nope@production" does not exist',
    ),
    JSON.stringify(agent.errors),
  );
  assert.deepEqual(agentAsked, ["nope@production"]);
});
