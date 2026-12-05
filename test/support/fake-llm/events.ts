import type { LlmShape } from "./index.ts";

export const SHAPES: readonly LlmShape[] = [
  "anthropic_messages",
  "openai_responses",
  "openai_chat",
  "ollama_chat",
];

export interface Usage {
  input: number;
  output: number;
}

export interface EventReading {
  pieces: string[];
  text: string;
  usage: Usage | null;
  model: string | null;
  outline: string[];
}

interface EventView {
  piece: string | null;
  usage: Usage | null;
  startUsage: Usage | null;
  outputTokens: number | null;
  model: string | null;
  token: string | null;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function get(value: unknown, ...path: readonly (string | number)[]): unknown {
  let current = value;
  for (const key of path) {
    if (Array.isArray(current) && typeof key === "number") {
      current = current[key];
    } else if (isRecord(current) && typeof key === "string") {
      current = current[key];
    } else {
      return undefined;
    }
  }
  return current;
}

function nonEmptyText(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

function modelName(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

function count(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function usageFrom(input: unknown, output: unknown): Usage | null {
  const inTokens = count(input);
  const outTokens = count(output);
  return inTokens === null || outTokens === null ? null : { input: inTokens, output: outTokens };
}

function sseRecords(wire: string): string[] | null {
  const records: string[] = [];
  for (const block of wire.split(/\r?\n\r?\n/)) {
    if (block.trim() === "") {
      continue;
    }
    const data: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith("data:")) {
        const rest = line.slice(5);
        data.push(rest.startsWith(" ") ? rest.slice(1) : rest);
      }
    }
    if (data.length === 0) {
      return null;
    }
    records.push(data.join("\n"));
  }
  return records;
}

export function parseWire(shape: LlmShape, wire: string): unknown[] | null {
  const records = shape === "ollama_chat"
    ? wire.split(/\r?\n/).filter((line) => line.trim() !== "")
    : sseRecords(wire);
  if (records === null || records.length === 0) {
    return null;
  }
  const events: unknown[] = [];
  for (const record of records) {
    if (record === "[DONE]") {
      events.push("[DONE]");
      continue;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(record);
    } catch {
      return null;
    }
    events.push(parsed);
  }
  return events;
}

function viewOf(shape: LlmShape, event: unknown): EventView {
  const none: EventView = {
    piece: null,
    usage: null,
    startUsage: null,
    outputTokens: null,
    model: null,
    token: null,
  };
  switch (shape) {
    case "anthropic_messages": {
      if (!isRecord(event)) {
        return { ...none, token: "other" };
      }
      const type = event["type"];
      if (type === "ping") {
        return none;
      }
      if (type === "content_block_delta") {
        return {
          ...none,
          piece: get(event, "delta", "type") === "text_delta"
            ? nonEmptyText(get(event, "delta", "text"))
            : null,
          token: "delta",
        };
      }
      if (type === "message_start") {
        return {
          ...none,
          startUsage: usageFrom(
            get(event, "message", "usage", "input_tokens"),
            get(event, "message", "usage", "output_tokens"),
          ),
          model: modelName(get(event, "message", "model")),
          token: typeof type === "string" ? type : "other",
        };
      }
      if (type === "message_delta") {
        return {
          ...none,
          outputTokens: count(get(event, "usage", "output_tokens")),
          token: typeof type === "string" ? type : "other",
        };
      }
      return { ...none, token: typeof type === "string" ? type : "other" };
    }
    case "openai_responses": {
      if (!isRecord(event)) {
        return { ...none, token: event === "[DONE]" ? "done" : "other" };
      }
      const type = event["type"];
      if (type === "response.output_text.delta") {
        return { ...none, piece: nonEmptyText(event["delta"]), token: "delta" };
      }
      if (type === "response.completed" || type === "response.incomplete") {
        return {
          ...none,
          usage: usageFrom(
            get(event, "response", "usage", "input_tokens"),
            get(event, "response", "usage", "output_tokens"),
          ),
          model: modelName(get(event, "response", "model")),
          token: typeof type === "string" ? type : "other",
        };
      }
      return {
        ...none,
        model: modelName(get(event, "response", "model")),
        token: typeof type === "string" ? type : "other",
      };
    }
    case "openai_chat": {
      if (event === "[DONE]") {
        return { ...none, token: "done" };
      }
      if (!isRecord(event)) {
        return { ...none, token: "other" };
      }
      const choices = event["choices"];
      if (Array.isArray(choices) && choices.length === 0) {
        const raw = event["usage"];
        const usage = isRecord(raw)
          ? usageFrom(raw["prompt_tokens"], raw["completion_tokens"])
          : null;
        return { ...none, usage, model: modelName(event["model"]), token: "usage" };
      }
      const first = Array.isArray(choices) ? choices[0] : undefined;
      const delta = get(first, "delta");
      const token = isRecord(delta) && "role" in delta
        ? "role"
        : typeof get(first, "finish_reason") === "string"
          ? "finish"
          : "delta";
      return {
        ...none,
        piece: nonEmptyText(get(delta, "content")),
        model: modelName(event["model"]),
        token,
      };
    }
    case "ollama_chat": {
      if (!isRecord(event)) {
        return { ...none, token: "other" };
      }
      if (event["done"] === true) {
        return {
          ...none,
          usage: usageFrom(event["prompt_eval_count"], event["eval_count"]),
          model: modelName(event["model"]),
          token: "done",
        };
      }
      return {
        ...none,
        piece: nonEmptyText(get(event, "message", "content")),
        model: modelName(event["model"]),
        token: "delta",
      };
    }
  }
}

export function readEvents(shape: LlmShape, events: readonly unknown[]): EventReading {
  const pieces: string[] = [];
  const outline: string[] = [];
  let usage: Usage | null = null;
  let startUsage: Usage | null = null;
  let lastOutput: number | null = null;
  let model: string | null = null;
  for (const event of events) {
    const view = viewOf(shape, event);
    if (view.piece !== null) {
      pieces.push(view.piece);
    }
    if (view.model !== null && model === null) {
      model = view.model;
    }
    if (view.startUsage !== null) {
      startUsage = view.startUsage;
    }
    if (view.outputTokens !== null) {
      lastOutput = view.outputTokens;
    }
    if (view.usage !== null) {
      usage = view.usage;
    }
    if (view.token !== null && !(view.token === "delta" && outline[outline.length - 1] === "delta")) {
      outline.push(view.token);
    }
  }
  if (startUsage !== null) {
    usage = { input: startUsage.input, output: lastOutput ?? startUsage.output };
  }
  return { pieces, text: pieces.join(""), usage, model, outline };
}
