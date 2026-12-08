import { LlmError } from "./errors.ts";

const MAX_LINE_CHARS = 1048576;

interface LineState {
  pending: string;
  size: number;
  skipLf: boolean;
}

function tooLarge(): LlmError {
  return new LlmError("LLM_STREAM_INVALID", "ndjson line is too large", { reason: "line_too_large" });
}

function badJson(): LlmError {
  return new LlmError("LLM_STREAM_INVALID", "ndjson line is not json", { reason: "bad_json" });
}

function parseLine(line: string): unknown {
  try {
    return JSON.parse(line);
  } catch {
    throw badJson();
  }
}

function* consume(state: LineState, text: string): Generator<unknown> {
  for (const char of text) {
    if (state.skipLf) {
      state.skipLf = false;
      if (char === "\n") continue;
    }
    if (char === "\r") {
      state.skipLf = true;
    } else if (char !== "\n") {
      state.pending += char;
      state.size += 1;
      if (state.size > MAX_LINE_CHARS) throw tooLarge();
      continue;
    }
    const line = state.pending;
    state.pending = "";
    state.size = 0;
    if (line !== "") yield parseLine(line);
  }
}

export async function* parseNdjson(body: ReadableStream<Uint8Array>): AsyncIterable<unknown> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const state: LineState = { pending: "", size: 0, skipLf: false };
  let finished = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        finished = true;
        break;
      }
      yield* consume(state, decoder.decode(value, { stream: true }));
    }
    yield* consume(state, decoder.decode());
    if (state.pending !== "") {
      const line = state.pending;
      state.pending = "";
      state.size = 0;
      yield parseLine(line);
    }
  } finally {
    if (!finished) await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
