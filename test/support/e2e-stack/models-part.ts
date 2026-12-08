import { databaseApi } from "./database-part.ts";
import { egressApi } from "./egress-part.ts";
import { llmApi } from "./llm-part.ts";
import type { E2eStackPart, PartContext, PartHandle } from "./part.ts";
import { toolsApi } from "./tools-part.ts";

async function start(context: PartContext): Promise<PartHandle> {
  modelsApi(context.handles);
  return {
    env: {},
    close: async (): Promise<void> => {},
  };
}

export const modelsPart: E2eStackPart = {
  name: "models",
  start,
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

export function modelsApi(handles: ReadonlyMap<string, PartHandle>): typeof MODELS_SEED {
  databaseApi(handles);
  egressApi(handles);
  toolsApi(handles);
  llmApi(handles);
  return MODELS_SEED;
}
