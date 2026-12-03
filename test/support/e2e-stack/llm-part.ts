// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { FakeLlm } from "../fake-llm/index.ts";
import type { E2eStackPart, PartHandle } from "./part.ts";

export const llmPart: E2eStackPart = {
  name: "llm",
  async start() {
    throw new Error("not implemented");
  },
};

export function llmApi(_handles: ReadonlyMap<string, PartHandle>): { llm: FakeLlm } {
  throw new Error("not implemented");
}
