// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { LlmProviderKind } from "./providers.ts";
import type { LlmProvider } from "./types.ts";

export type AdapterTable = Readonly<Partial<Record<LlmProviderKind, LlmProvider>>>;

export function defaultAdapters(): AdapterTable {
  throw new Error("not implemented");
}
