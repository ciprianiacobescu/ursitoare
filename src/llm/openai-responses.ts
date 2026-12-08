import { capabilitiesOf } from "./capabilities.ts";
import { count, isRecord, systemText, validateRequest } from "./build-common.ts";
import { LlmError } from "./errors.ts";
import { parseSse } from "./sse.ts";
import type { BuiltRequest, LlmEvent, LlmProvider, LlmRequest } from "./types.ts";

const HEADERS: Readonly<Record<string, string>> = Object.freeze({
  "content-type": "application/json",
  accept: "text/event-stream",
});

function badJson(): LlmError {
  return new LlmError("LLM_STREAM_INVALID", "provider stream held invalid JSON", {
    reason: "bad_json",
  });
}

function errorFields(source: unknown): { code: string; message: string } {
  return {
    code: isRecord(source) && typeof source.code === "string" ? source.code : "unknown",
    message: isRecord(source) && typeof source.message === "string" ? source.message : "",
  };
}

export const openaiResponsesProvider: LlmProvider = {
  kind: "openai_responses",

  build(req: LlmRequest): BuiltRequest {
    validateRequest(req, 2);

    const schema = req.jsonSchema;
    const strict =
      schema !== undefined &&
      schema !== null &&
      capabilitiesOf("openai_responses", req.model).strictSchema;
    const instructions = strict ? req.system : systemText(req);

    const body: Record<string, unknown> = { model: req.model };
    if (instructions !== "") body.instructions = instructions;
    body.input = req.messages;
    body.max_output_tokens = req.maxTokens;
    body.stream = true;
    if (req.temperature !== undefined) body.temperature = req.temperature;
    if (strict && schema !== undefined && schema !== null) {
      body.text = {
        format: { type: "json_schema", name: "output", schema, strict: true },
      };
    }

    return {
      method: "POST",
      path: "/v1/responses",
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
        throw badJson();
      }
      if (!isRecord(parsed)) continue;

      const type: unknown = parsed.type;
      if (type === "response.created") {
        const response: unknown = parsed.response;
        if (isRecord(response) && typeof response.model === "string" && response.model !== "") {
          yield { type: "snapshot", model: response.model };
        }
      } else if (type === "response.output_text.delta") {
        if (typeof parsed.delta === "string" && parsed.delta !== "") {
          yield { type: "text", delta: parsed.delta };
        }
      } else if (type === "response.completed" || type === "response.incomplete") {
        const response: Record<string, unknown> = isRecord(parsed.response) ? parsed.response : {};
        const usage: unknown = response.usage;
        if (isRecord(usage)) {
          yield {
            type: "usage",
            inputTokens: count(usage.input_tokens),
            outputTokens: count(usage.output_tokens),
          };
        }
        const reason =
          type === "response.completed"
            ? typeof response.status === "string"
              ? response.status
              : "completed"
            : isRecord(response.incomplete_details) &&
                typeof response.incomplete_details.reason === "string"
              ? response.incomplete_details.reason
              : "incomplete";
        yield { type: "stop", reason };
      } else if (type === "response.failed" || type === "error") {
        const source: unknown =
          type === "response.failed"
            ? isRecord(parsed.response)
              ? parsed.response.error
              : undefined
            : parsed;
        const { code, message } = errorFields(source);
        yield { type: "error", code, message };
      }
    }
  },
};
