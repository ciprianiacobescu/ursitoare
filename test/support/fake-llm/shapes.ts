import type { LlmShape } from "./index.ts";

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
