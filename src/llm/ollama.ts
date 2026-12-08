import { capabilitiesOf } from "./capabilities.ts";
import { count, isRecord, systemText, validateRequest } from "./build-common.ts";
import { parseNdjson } from "./ndjson.ts";
import type { BuiltRequest, LlmEvent, LlmProvider, LlmRequest } from "./types.ts";

const HEADERS: Readonly<Record<string, string>> = Object.freeze({
  "content-type": "application/json",
  accept: "application/x-ndjson",
});

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export const ollamaProvider: LlmProvider = {
  kind: "ollama",

  build(req: LlmRequest): BuiltRequest {
    validateRequest(req, 2);

    const capabilities = capabilitiesOf("ollama", req.model);
    const schema = req.jsonSchema;
    const strict = schema !== undefined && schema !== null && capabilities.strictSchema;
    const system = strict ? req.system : systemText(req);

    const messages: ChatMessage[] = [];
    if (system !== "") messages.push({ role: "system", content: system });
    messages.push(...req.messages);

    const options: Record<string, unknown> = { num_predict: req.maxTokens };
    if (req.temperature !== undefined) options.temperature = req.temperature;

    const body: Record<string, unknown> = {
      model: req.model,
      messages,
      stream: true,
      options,
    };
    if (strict && schema !== undefined && schema !== null) body.format = schema;
    if (capabilities.reasoning) body.think = false;

    return {
      method: "POST",
      path: "/api/chat",
      headers: HEADERS,
      body: new TextEncoder().encode(JSON.stringify(body)),
    };
  },

  async *events(body: ReadableStream<Uint8Array>): AsyncGenerator<LlmEvent> {
    let snapshotSeen = false;
    for await (const line of parseNdjson(body)) {
      if (!isRecord(line)) continue;

      if (typeof line.error === "string") {
        yield { type: "error", code: "unknown", message: line.error };
        continue;
      }

      if (!snapshotSeen && typeof line.model === "string" && line.model !== "") {
        snapshotSeen = true;
        yield { type: "snapshot", model: line.model };
      }

      const message: unknown = line.message;
      if (isRecord(message) && typeof message.content === "string" && message.content !== "") {
        yield { type: "text", delta: message.content };
      }

      if (line.done === true) {
        yield {
          type: "usage",
          inputTokens: count(line.prompt_eval_count),
          outputTokens: count(line.eval_count),
        };
        yield {
          type: "stop",
          reason: typeof line.done_reason === "string" ? line.done_reason : "stop",
        };
        return;
      }
    }
  },
};
