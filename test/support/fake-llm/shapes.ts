import type { FakeLlmReply, LlmShape } from "./index.ts";

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasMessages(body: JsonObject): boolean {
  const messages = body.messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    return false;
  }
  return messages.every((message) => isObject(message) && typeof message.role === "string");
}

export function parseRequest(shape: LlmShape, body: Buffer, strict: boolean): JsonObject | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body.toString("utf8"));
  } catch {
    return null;
  }
  if (!isObject(parsed)) {
    return null;
  }
  if (!strict) {
    return parsed;
  }

  if (typeof parsed.model !== "string" || parsed.model === "") {
    return null;
  }
  if (parsed.stream !== undefined && typeof parsed.stream !== "boolean") {
    return null;
  }

  if (shape === "anthropic_messages") {
    const maxTokens = parsed.max_tokens;
    if (typeof maxTokens !== "number" || !Number.isInteger(maxTokens) || maxTokens < 1) {
      return null;
    }
    if (!hasMessages(parsed)) {
      return null;
    }
  } else if (shape === "openai_chat" || shape === "ollama_chat") {
    if (!hasMessages(parsed)) {
      return null;
    }
  } else {
    const input = parsed.input;
    if (typeof input !== "string" && !Array.isArray(input)) {
      return null;
    }
  }

  return parsed;
}

export interface ResolvedReply {
  text: string;
  usage: { input: number; output: number };
  model: string;
  stop: string;
  chunks: number;
}

export interface FakeLlmEvent {
  event: string | null;
  data: unknown;
}

function contentText(content: unknown): string {
  if (typeof content === "string") {
    return content;
  }
  if (!Array.isArray(content)) {
    return "";
  }
  let text = "";
  for (const part of content) {
    if (isObject(part) && typeof part.text === "string") {
      text += part.text;
    }
  }
  return text;
}

function anthropicPrompt(body: JsonObject): { system: string; user: string } {
  const system =
    typeof body.system === "string" ? body.system : contentText(body.system);

  const user: string[] = [];
  const messages = body.messages;
  if (Array.isArray(messages)) {
    for (const message of messages) {
      if (isObject(message) && message.role === "user") {
        user.push(contentText(message.content));
      }
    }
  }
  return { system, user: user.join("\n") };
}

function chatPrompt(body: JsonObject): { system: string; user: string } {
  const system: string[] = [];
  const user: string[] = [];
  const messages = body.messages;
  if (Array.isArray(messages)) {
    for (const message of messages) {
      if (!isObject(message)) {
        continue;
      }
      if (message.role === "system" || message.role === "developer") {
        system.push(contentText(message.content));
      } else if (message.role === "user") {
        user.push(contentText(message.content));
      }
    }
  }
  return { system: system.join("\n"), user: user.join("\n") };
}

function responsesPrompt(body: JsonObject): { system: string; user: string } {
  const system: string[] = [];
  const user: string[] = [];
  if (typeof body.instructions === "string") {
    system.push(body.instructions);
  }
  const input = body.input;
  if (typeof input === "string") {
    user.push(input);
  } else if (Array.isArray(input)) {
    for (const item of input) {
      if (!isObject(item)) {
        continue;
      }
      if (item.role === "system" || item.role === "developer") {
        system.push(contentText(item.content));
      } else if (item.role === "user") {
        user.push(contentText(item.content));
      }
    }
  }
  return { system: system.join("\n"), user: user.join("\n") };
}

export function flattenPrompt(shape: LlmShape, request: JsonObject): { system: string; user: string } {
  if (shape === "anthropic_messages") {
    return anthropicPrompt(request);
  }
  if (shape === "openai_responses") {
    return responsesPrompt(request);
  }
  if (shape === "openai_chat" || shape === "ollama_chat") {
    return chatPrompt(request);
  }
  return { system: "", user: "" };
}

function schemaProperties(schema: unknown): string[] {
  if (!isObject(schema)) {
    return [];
  }
  const properties = schema.properties;
  if (!isObject(properties)) {
    return [];
  }
  return Object.keys(properties).sort();
}

export function schemaKeysOf(shape: LlmShape, request: JsonObject): string[] {
  if (shape === "openai_chat") {
    const responseFormat = request.response_format;
    if (isObject(responseFormat) && isObject(responseFormat.json_schema)) {
      return schemaProperties(responseFormat.json_schema.schema);
    }
    return [];
  }
  if (shape === "openai_responses") {
    const text = request.text;
    if (isObject(text) && isObject(text.format)) {
      return schemaProperties(text.format.schema);
    }
    return [];
  }
  if (shape === "ollama_chat") {
    return schemaProperties(request.format);
  }
  return [];
}

function defaultStop(shape: LlmShape): string {
  if (shape === "anthropic_messages") {
    return "end_turn";
  }
  if (shape === "openai_responses") {
    return "completed";
  }
  return "stop";
}

export function resolveReply(
  shape: LlmShape,
  request: JsonObject,
  reply: FakeLlmReply,
): ResolvedReply {
  const text = reply.text ?? (reply.json === undefined ? "" : JSON.stringify(reply.json));
  const prompt = flattenPrompt(shape, request);
  const usage = reply.usage ?? {
    input: Math.ceil((prompt.system.length + prompt.user.length) / 4),
    output: Math.ceil(text.length / 4),
  };
  const model = reply.model ?? (typeof request.model === "string" ? request.model : "");
  return { text, usage, model, stop: reply.stop ?? defaultStop(shape), chunks: reply.chunks ?? 3 };
}

function anthropicErrorType(status: number): string {
  if (status === 400) return "invalid_request_error";
  if (status === 401) return "authentication_error";
  if (status === 403) return "permission_error";
  if (status === 404) return "not_found_error";
  if (status === 429) return "rate_limit_error";
  if (status === 529) return "overloaded_error";
  return "api_error";
}

function openaiErrorType(status: number): string {
  if (status === 400 || status === 401 || status === 403 || status === 404) {
    return "invalid_request_error";
  }
  if (status === 429) return "rate_limit_error";
  return "server_error";
}

export function errorBody(shape: LlmShape, status: number): JsonObject {
  const message = `fake llm error ${status}`;
  if (shape === "anthropic_messages") {
    return { type: "error", error: { type: anthropicErrorType(status), message } };
  }
  if (shape === "openai_chat" || shape === "openai_responses") {
    return { error: { message, type: openaiErrorType(status), param: null, code: null } };
  }
  return { error: message };
}

export function splitText(text: string, chunks: number): string[] {
  const codePoints = Array.from(text);
  const count = Math.max(1, Math.min(chunks, codePoints.length));
  const base = Math.floor(codePoints.length / count);
  const extra = codePoints.length % count;
  const parts: string[] = [];
  let offset = 0;
  for (let index = 0; index < count; index += 1) {
    const length = base + (index < extra ? 1 : 0);
    parts.push(codePoints.slice(offset, offset + length).join(""));
    offset += length;
  }
  return parts;
}

export function anthropicBuffered(seq: number, reply: ResolvedReply): JsonObject {
  return {
    id: `msg_fake_${seq}`,
    type: "message",
    role: "assistant",
    model: reply.model,
    content: [{ type: "text", text: reply.text }],
    stop_reason: reply.stop,
    stop_sequence: null,
    usage: {
      input_tokens: reply.usage.input,
      output_tokens: reply.usage.output,
    },
  };
}

export function anthropicStream(seq: number, reply: ResolvedReply): FakeLlmEvent[] {
  const id = `msg_fake_${seq}`;
  const events: FakeLlmEvent[] = [
    {
      event: "message_start",
      data: {
        type: "message_start",
        message: {
          id,
          type: "message",
          role: "assistant",
          content: [],
          model: reply.model,
          stop_reason: null,
          stop_sequence: null,
          usage: {
            input_tokens: reply.usage.input,
            output_tokens: Math.min(1, reply.usage.output),
          },
        },
      },
    },
    {
      event: "content_block_start",
      data: {
        type: "content_block_start",
        index: 0,
        content_block: { type: "text", text: "" },
      },
    },
    { event: "ping", data: { type: "ping" } },
  ];

  for (const text of splitText(reply.text, reply.chunks)) {
    events.push({
      event: "content_block_delta",
      data: {
        type: "content_block_delta",
        index: 0,
        delta: { type: "text_delta", text },
      },
    });
  }

  events.push(
    {
      event: "content_block_stop",
      data: { type: "content_block_stop", index: 0 },
    },
    {
      event: "message_delta",
      data: {
        type: "message_delta",
        delta: { stop_reason: reply.stop, stop_sequence: null },
        usage: { output_tokens: reply.usage.output },
      },
    },
    { event: "message_stop", data: { type: "message_stop" } },
  );
  return events;
}

export function chatBuffered(seq: number, reply: ResolvedReply): JsonObject {
  return {
    id: `chatcmpl-fake-${seq}`,
    object: "chat.completion",
    created: 1700000000,
    model: reply.model,
    choices: [
      {
        index: 0,
        message: { role: "assistant", content: reply.text, refusal: null },
        finish_reason: reply.stop,
      },
    ],
    usage: {
      prompt_tokens: reply.usage.input,
      completion_tokens: reply.usage.output,
      total_tokens: reply.usage.input + reply.usage.output,
    },
  };
}

export function chatStream(
  seq: number,
  reply: ResolvedReply,
  includeUsage: boolean,
): FakeLlmEvent[] {
  const base = {
    id: `chatcmpl-fake-${seq}`,
    object: "chat.completion.chunk",
    created: 1700000000,
    model: reply.model,
  };
  const withUsage = (fields: JsonObject): JsonObject =>
    includeUsage ? { ...fields, usage: null } : fields;

  const events: FakeLlmEvent[] = [
    {
      event: null,
      data: withUsage({
        ...base,
        choices: [
          { index: 0, delta: { role: "assistant", content: "" }, finish_reason: null },
        ],
      }),
    },
  ];

  for (const text of splitText(reply.text, reply.chunks)) {
    events.push({
      event: null,
      data: withUsage({
        ...base,
        choices: [{ index: 0, delta: { content: text }, finish_reason: null }],
      }),
    });
  }

  events.push({
    event: null,
    data: withUsage({
      ...base,
      choices: [{ index: 0, delta: {}, finish_reason: reply.stop }],
    }),
  });

  if (includeUsage) {
    events.push({
      event: null,
      data: {
        ...base,
        choices: [],
        usage: {
          prompt_tokens: reply.usage.input,
          completion_tokens: reply.usage.output,
          total_tokens: reply.usage.input + reply.usage.output,
        },
      },
    });
  }

  events.push({ event: null, data: "[DONE]" });
  return events;
}

function responsesItem(seq: number, text: string, status: string): JsonObject {
  return {
    type: "message",
    id: `msg_fake_${seq}`,
    status,
    role: "assistant",
    content: [{ type: "output_text", text, annotations: [], logprobs: [] }],
  };
}

export function responsesBuffered(seq: number, reply: ResolvedReply): JsonObject {
  const response: JsonObject = {
    id: `resp_fake_${seq}`,
    object: "response",
    created_at: 1700000000,
    status: reply.stop === "completed" ? "completed" : "incomplete",
    model: reply.model,
    output: [responsesItem(seq, reply.text, "completed")],
    usage: {
      input_tokens: reply.usage.input,
      output_tokens: reply.usage.output,
      total_tokens: reply.usage.input + reply.usage.output,
    },
  };
  if (reply.stop !== "completed") {
    response.incomplete_details = { reason: reply.stop };
  }
  return response;
}

export function responsesStream(seq: number, reply: ResolvedReply): FakeLlmEvent[] {
  const itemId = `msg_fake_${seq}`;
  const inProgress: JsonObject = {
    id: `resp_fake_${seq}`,
    object: "response",
    created_at: 1700000000,
    status: "in_progress",
    model: reply.model,
    output: [],
    usage: null,
  };
  const deltas = splitText(reply.text, reply.chunks);
  const events: FakeLlmEvent[] = [
    {
      event: "response.created",
      data: { type: "response.created", sequence_number: 1, response: { ...inProgress } },
    },
    {
      event: "response.in_progress",
      data: { type: "response.in_progress", sequence_number: 2, response: { ...inProgress } },
    },
    {
      event: "response.output_item.added",
      data: {
        type: "response.output_item.added",
        sequence_number: 3,
        output_index: 0,
        item: { type: "message", id: itemId, status: "in_progress", role: "assistant", content: [] },
      },
    },
    {
      event: "response.content_part.added",
      data: {
        type: "response.content_part.added",
        sequence_number: 4,
        item_id: itemId,
        output_index: 0,
        content_index: 0,
        part: { type: "output_text", text: "", annotations: [] },
      },
    },
  ];

  deltas.forEach((delta, index) => {
    events.push({
      event: "response.output_text.delta",
      data: {
        type: "response.output_text.delta",
        sequence_number: 5 + index,
        item_id: itemId,
        output_index: 0,
        content_index: 0,
        delta,
        logprobs: [],
      },
    });
  });

  const n = deltas.length;
  const terminal = reply.stop === "completed" ? "response.completed" : "response.incomplete";
  events.push(
    {
      event: "response.output_text.done",
      data: {
        type: "response.output_text.done",
        sequence_number: 5 + n,
        item_id: itemId,
        output_index: 0,
        content_index: 0,
        text: reply.text,
        logprobs: [],
      },
    },
    {
      event: "response.content_part.done",
      data: {
        type: "response.content_part.done",
        sequence_number: 6 + n,
        item_id: itemId,
        output_index: 0,
        content_index: 0,
        part: { type: "output_text", text: reply.text, annotations: [] },
      },
    },
    {
      event: "response.output_item.done",
      data: {
        type: "response.output_item.done",
        sequence_number: 7 + n,
        output_index: 0,
        item: responsesItem(seq, reply.text, "completed"),
      },
    },
    {
      event: terminal,
      data: {
        type: terminal,
        sequence_number: 8 + n,
        response: responsesBuffered(seq, reply),
      },
    },
  );
  return events;
}

function ollamaFinal(reply: ResolvedReply, content: string): JsonObject {
  return {
    model: reply.model,
    created_at: "2026-01-01T00:00:00Z",
    message: { role: "assistant", content },
    done: true,
    done_reason: reply.stop,
    total_duration: 1,
    load_duration: 1,
    prompt_eval_count: reply.usage.input,
    prompt_eval_duration: 1,
    eval_count: reply.usage.output,
    eval_duration: 1,
  };
}

export function ollamaBuffered(reply: ResolvedReply): JsonObject {
  return ollamaFinal(reply, reply.text);
}

export function ollamaStream(reply: ResolvedReply): FakeLlmEvent[] {
  const events: FakeLlmEvent[] = [];
  for (const text of splitText(reply.text, reply.chunks)) {
    events.push({
      event: null,
      data: {
        model: reply.model,
        created_at: "2026-01-01T00:00:00Z",
        message: { role: "assistant", content: text },
        done: false,
      },
    });
  }
  events.push({ event: null, data: ollamaFinal(reply, "") });
  return events;
}
