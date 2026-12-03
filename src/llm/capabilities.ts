// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { LlmProviderKind } from "./providers.ts";

export interface ModelCapabilities {
  strictSchema: boolean;
  tools: boolean;
  reasoning: boolean;
  caching: boolean;
  toolChoice: boolean;
}

export function capabilitiesOf(_kind: LlmProviderKind, _model: string): ModelCapabilities {
  throw new Error("not implemented");
}

export function assertCapabilities(
  _kind: LlmProviderKind,
  _model: string,
  _need: Partial<ModelCapabilities>,
): void {
  throw new Error("not implemented");
}
