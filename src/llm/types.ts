import type { JsonSchema } from "../tools/index.ts";
import { LlmError } from "./errors.ts";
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

export async function collectEvents(events: AsyncIterable<LlmEvent>): Promise<LlmResult> {
  let text = "";
  let snapshotReported: string | null = null;
  let inputTokens = 0;
  let outputTokens = 0;
  let inputSeen = false;
  let outputSeen = false;
  let stopReason: string | null = null;

  for await (const event of events) {
    switch (event.type) {
      case "text":
        text += event.delta;
        break;
      case "snapshot":
        snapshotReported = event.model;
        break;
      case "usage":
        if (event.inputTokens !== null) {
          inputTokens = event.inputTokens;
          inputSeen = true;
        }
        if (event.outputTokens !== null) {
          outputTokens = event.outputTokens;
          outputSeen = true;
        }
        break;
      case "stop":
        stopReason = event.reason;
        break;
      case "error":
        throw new LlmError("LLM_STREAM_INVALID", "provider error event", { reason: "error_event" });
    }
  }

  if (stopReason === null) {
    throw new LlmError("LLM_STREAM_INVALID", "provider stream ended without a stop", { reason: "no_stop" });
  }
  const usage = inputSeen && outputSeen ? { inputTokens, outputTokens } : null;
  return { text, snapshotReported, usage, stopReason };
}
