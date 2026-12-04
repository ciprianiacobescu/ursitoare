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
}

export interface FakeLlmEvent {
  event: string;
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
  const text = reply.text ?? "";
  const prompt = anthropicPrompt(request);
  const usage = reply.usage ?? {
    input: Math.ceil((prompt.system.length + prompt.user.length) / 4),
    output: Math.ceil(text.length / 4),
  };
  const model = reply.model ?? (typeof request.model === "string" ? request.model : "");
  return { text, usage, model, stop: reply.stop ?? defaultStop(shape) };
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

  for (const text of splitText(reply.text, 3)) {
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
