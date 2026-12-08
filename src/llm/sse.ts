import { LlmError } from "./errors.ts";

const MAX_EVENT_CHARS = 1048576;

type SseEvent = { event: string | null; data: string };

interface SseState {
  event: string | null;
  data: string[];
  size: number;
  pending: string;
  skipLf: boolean;
}

function tooLarge(): LlmError {
  return new LlmError("LLM_STREAM_INVALID", "sse event is too large", { reason: "event_too_large" });
}

function applyLine(state: SseState, line: string): SseEvent | null {
  if (line === "") {
    if (state.data.length === 0) return null;
    const event: SseEvent = { event: state.event, data: state.data.join("\n") };
    state.event = null;
    state.data = [];
    state.size = 0;
    return event;
  }
  state.size += 1;
  if (state.size > MAX_EVENT_CHARS) throw tooLarge();
  const colon = line.indexOf(":");
  const field = colon === -1 ? line : line.slice(0, colon);
  const raw = colon === -1 ? "" : line.slice(colon + 1);
  const value = raw.startsWith(" ") ? raw.slice(1) : raw;
  if (field === "data") state.data.push(value);
  else if (field === "event") state.event = value;
  return null;
}

function consume(state: SseState, text: string): SseEvent[] {
  const produced: SseEvent[] = [];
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
      if (state.size > MAX_EVENT_CHARS) throw tooLarge();
      continue;
    }
    const event = applyLine(state, state.pending);
    state.pending = "";
    if (event !== null) produced.push(event);
  }
  return produced;
}

export async function* parseSse(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<SseEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const state: SseState = { event: null, data: [], size: 0, pending: "", skipLf: false };
  let finished = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        finished = true;
        break;
      }
      for (const event of consume(state, decoder.decode(value, { stream: true }))) yield event;
    }
    for (const event of consume(state, decoder.decode())) yield event;
  } finally {
    if (!finished) await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
