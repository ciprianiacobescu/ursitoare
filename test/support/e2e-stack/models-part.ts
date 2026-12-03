// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { E2eStackPart, PartHandle } from "./part.ts";

export const modelsPart: E2eStackPart = {
  name: "models",
  async start() {
    throw new Error("not implemented");
  },
};

export const MODELS_SEED: {
  providerId: "fake_llm";
  modelAlias: "haiku-fast";
  profiles: readonly ["default", "fast", "careful"];
  region: "eu";
} = {
  providerId: "fake_llm",
  modelAlias: "haiku-fast",
  profiles: ["default", "fast", "careful"],
  region: "eu",
};

export function modelsApi(_handles: ReadonlyMap<string, PartHandle>): typeof MODELS_SEED {
  throw new Error("not implemented");
}
