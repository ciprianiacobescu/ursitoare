import { LlmError } from "./errors.ts";
import { parseSse } from "./sse.ts";
import type { BuiltRequest, LlmEvent, LlmProvider, LlmRequest } from "./types.ts";

const HEADERS: Readonly<Record<string, string>> = {
  "content-type": "application/json",
  accept: "text/event-stream",
  "anthropic-version": "2023-06-01",
};

const SCHEMA_PARAGRAPH =
  "Reply with one JSON object and no other text. The object must match this JSON Schema: ";

function invalid(field: string, reason: string): LlmError {
  return new LlmError("LLM_REQUEST_INVALID", "invalid Anthropic request", { field, reason });
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function tokenCount(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function systemText(req: LlmRequest): string {
  const schema = req.jsonSchema;
  if (schema === undefined || schema === null) return req.system;
  const prefix = req.system === "" ? "" : req.system + "\n\n";
  return prefix + SCHEMA_PARAGRAPH + JSON.stringify(schema);
}

export const anthropicProvider: LlmProvider = {
  kind: "anthropic",

  build(req: LlmRequest): BuiltRequest {
    if (!Array.isArray(req.messages) || req.messages.length === 0) {
      throw invalid("messages", "empty");
    }
    if (
      typeof req.maxTokens !== "number" ||
      !Number.isSafeInteger(req.maxTokens) ||
      req.maxTokens <= 0
    ) {
      throw invalid("maxTokens", "bad_value");
    }
    if (
      req.temperature !== undefined &&
      (typeof req.temperature !== "number" ||
        !Number.isFinite(req.temperature) ||
        req.temperature < 0 ||
        req.temperature > 1)
    ) {
      throw invalid("temperature", "bad_value");
    }

    const body: Record<string, unknown> = {
      model: req.model,
      max_tokens: req.maxTokens,
      system: systemText(req),
      messages: req.messages,
      stream: true,
    };
    if (req.temperature !== undefined) body.temperature = req.temperature;

    return {
      method: "POST",
      path: "/v1/messages",
      headers: HEADERS,
      body: new TextEncoder().encode(JSON.stringify(body)),
    };
  },

  async *events(body: ReadableStream<Uint8Array>): AsyncGenerator<LlmEvent> {
    for await (const sse of parseSse(body)) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(sse.data);
      } catch {
        throw new LlmError("LLM_STREAM_INVALID", "provider stream held invalid JSON", {
          reason: "bad_json",
        });
      }
      if (!isObject(parsed)) continue;
      const type: unknown = parsed.type;

      if (type === "message_start") {
        const message: unknown = parsed.message;
        if (!isObject(message)) continue;
        if (typeof message.model === "string") yield { type: "snapshot", model: message.model };
        const usage: unknown = message.usage;
        if (isObject(usage)) {
          yield {
            type: "usage",
            inputTokens: tokenCount(usage.input_tokens),
            outputTokens: tokenCount(usage.output_tokens),
          };
        }
      } else if (type === "content_block_delta") {
        const delta: unknown = parsed.delta;
        if (isObject(delta) && delta.type === "text_delta" && typeof delta.text === "string") {
          yield { type: "text", delta: delta.text };
        }
      } else if (type === "message_delta") {
        const usage: unknown = parsed.usage;
        if (isObject(usage)) {
          yield { type: "usage", inputTokens: null, outputTokens: tokenCount(usage.output_tokens) };
        }
        const delta: unknown = parsed.delta;
        if (isObject(delta) && typeof delta.stop_reason === "string") {
          yield { type: "stop", reason: delta.stop_reason };
        }
      } else if (type === "error") {
        const error: unknown = parsed.error;
        const code = isObject(error) && typeof error.type === "string" ? error.type : "unknown";
        const message = isObject(error) && typeof error.message === "string" ? error.message : "";
        yield { type: "error", code, message };
      }
    }
  },
};
