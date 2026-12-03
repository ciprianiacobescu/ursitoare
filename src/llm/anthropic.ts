// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { BuiltRequest, LlmEvent, LlmProvider, LlmRequest } from "./types.ts";

export const anthropicProvider: LlmProvider = {
  kind: "anthropic",
  build(_req: LlmRequest): BuiltRequest {
    throw new Error("not implemented");
  },
  events(_body: ReadableStream<Uint8Array>): AsyncIterable<LlmEvent> {
    throw new Error("not implemented");
  },
};
