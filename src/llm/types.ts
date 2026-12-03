// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { JsonSchema } from "../tools/index.ts";
import type { LlmProviderKind } from "./providers.ts";

export interface LlmMessage {
  role: "user" | "assistant";
  content: string;
}

export interface LlmRequest {
  model: string;
  system: string;
  messages: readonly LlmMessage[];
  maxTokens: number;
  temperature?: number;
  jsonSchema?: JsonSchema | null;
}

export interface BuiltRequest {
  method: "POST";
  path: string;
  headers: Readonly<Record<string, string>>;
  body: Uint8Array;
}

export type LlmEvent =
  | { type: "snapshot"; model: string }
  | { type: "text"; delta: string }
  | { type: "usage"; inputTokens: number | null; outputTokens: number | null }
  | { type: "stop"; reason: string }
  | { type: "error"; code: string; message: string };

export interface LlmResult {
  text: string;
  snapshotReported: string | null;
  usage: { inputTokens: number; outputTokens: number } | null;
  stopReason: string | null;
}

export interface LlmProvider {
  readonly kind: LlmProviderKind;
  build(req: LlmRequest): BuiltRequest;
  events(body: ReadableStream<Uint8Array>): AsyncIterable<LlmEvent>;
}

export async function collectEvents(_events: AsyncIterable<LlmEvent>): Promise<LlmResult> {
  throw new Error("not implemented");
}
