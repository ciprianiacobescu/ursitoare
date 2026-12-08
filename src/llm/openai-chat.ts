import { capabilitiesOf } from "./capabilities.ts";
import { count, isRecord, systemText, validateRequest } from "./build-common.ts";
import { LlmError } from "./errors.ts";
import { parseSse } from "./sse.ts";
import type { BuiltRequest, LlmEvent, LlmProvider, LlmRequest } from "./types.ts";

const HEADERS: Readonly<Record<string, string>> = Object.freeze({
  "content-type": "application/json",
  accept: "text/event-stream",
});

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

function badJson(): LlmError {
  return new LlmError("LLM_STREAM_INVALID", "provider stream held invalid JSON", {
    reason: "bad_json",
  });
}

export const openaiChatProvider: LlmProvider = {
  kind: "openai_chat",

  build(req: LlmRequest): BuiltRequest {
    validateRequest(req, 2);

    const schema = req.jsonSchema;
    const strict =
      schema !== undefined &&
      schema !== null &&
      capabilitiesOf("openai_chat", req.model).strictSchema;
    const system = strict ? req.system : systemText(req);

    const messages: ChatMessage[] = [];
    if (system !== "") messages.push({ role: "system", content: system });
    messages.push(...req.messages);

    const body: Record<string, unknown> = {
      model: req.model,
      messages,
      max_tokens: req.maxTokens,
      stream: true,
      stream_options: { include_usage: true },
    };
    if (req.temperature !== undefined) body.temperature = req.temperature;
    if (strict && schema !== undefined && schema !== null) {
      body.response_format = {
        type: "json_schema",
        json_schema: { name: "output", schema, strict: true },
      };
    }

    return {
      method: "POST",
      path: "/v1/chat/completions",
      headers: HEADERS,
      body: new TextEncoder().encode(JSON.stringify(body)),
    };
  },

  async *events(body: ReadableStream<Uint8Array>): AsyncGenerator<LlmEvent> {
    let snapshotSeen = false;
    for await (const sse of parseSse(body)) {
      if (sse.data === "[DONE]") return;
      let parsed: unknown;
      try {
        parsed = JSON.parse(sse.data);
      } catch {
        throw badJson();
      }
      if (!isRecord(parsed)) continue;

      const failure: unknown = parsed.error;
      if (failure !== null && failure !== undefined) {
        const code = isRecord(failure) && typeof failure.type === "string" ? failure.type : "unknown";
        const message =
          isRecord(failure) && typeof failure.message === "string"
            ? failure.message
            : typeof failure === "string"
              ? failure
              : "";
        yield { type: "error", code, message };
        continue;
      }

      if (!snapshotSeen && typeof parsed.model === "string" && parsed.model !== "") {
        snapshotSeen = true;
        yield { type: "snapshot", model: parsed.model };
      }

      const choices: unknown = parsed.choices;
      const first = Array.isArray(choices) ? choices[0] : undefined;
      if (isRecord(first)) {
        const delta: unknown = first.delta;
        if (isRecord(delta) && typeof delta.content === "string" && delta.content !== "") {
          yield { type: "text", delta: delta.content };
        }
      }

      const usage: unknown = parsed.usage;
      if (isRecord(usage)) {
        yield {
          type: "usage",
          inputTokens: count(usage.prompt_tokens),
          outputTokens: count(usage.completion_tokens),
        };
      }

      if (isRecord(first) && typeof first.finish_reason === "string") {
        yield { type: "stop", reason: first.finish_reason };
      }
    }
  },
};
