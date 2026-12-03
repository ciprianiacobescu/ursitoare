// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { FlowNode, JsonSchema } from "../../authoring/index.ts";
import type { NodeRuntime } from "../types.ts";

export const llmExtractRuntime: NodeRuntime = {
  async execute() {
    throw new Error("not implemented");
  },
};

export const llmGenerateRuntime: NodeRuntime = {
  async execute() {
    throw new Error("not implemented");
  },
};

export const llmDecideRuntime: NodeRuntime = {
  async execute() {
    throw new Error("not implemented");
  },
};

export function llmOutputSchema(_node: FlowNode): JsonSchema | null {
  throw new Error("not implemented");
}

export const LLM_LIMITS: Readonly<{
  defaultMaxTokens: number;
  maxRetries: number;
  maxBudgetCalls: number;
}> = Object.freeze({ defaultMaxTokens: 0, maxRetries: 0, maxBudgetCalls: 0 });
