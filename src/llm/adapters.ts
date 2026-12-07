import { anthropicProvider } from "./anthropic.ts";
import type { LlmProviderKind } from "./providers.ts";
import type { LlmProvider } from "./types.ts";

export type AdapterTable = Readonly<Partial<Record<LlmProviderKind, LlmProvider>>>;

export function defaultAdapters(): AdapterTable {
  return { anthropic: anthropicProvider };
}
