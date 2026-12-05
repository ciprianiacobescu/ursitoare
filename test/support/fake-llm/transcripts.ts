import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import type { FakeLlmReply, LlmShape } from "./index.ts";
import { isRecord, readEvents, SHAPES, type Usage } from "./events.ts";

export interface Transcript {
  version: 1;
  name: string;
  shape: LlmShape;
  provenance: "documented" | "recorded";
  request: { model: string; stream: boolean; body: unknown };
  response: {
    status: number;
    events: readonly unknown[];
    usage: { input: number; output: number } | null;
    text: string;
  };
}

const COMMITTED = fileURLToPath(new URL("./transcripts/", import.meta.url));
const NAME = /^(anthropic_messages|openai_responses|openai_chat|ollama_chat)-([a-z0-9][a-z0-9-]{0,39})$/;

function fail(file: string, member: string): never {
  throw new RangeError(`${file}: ${member}`);
}

function isShape(value: unknown): value is LlmShape {
  return typeof value === "string" && (SHAPES as readonly string[]).includes(value);
}

function sameUsage(actual: unknown, expected: Usage | null): boolean {
  if (expected === null) {
    return actual === null;
  }
  return isRecord(actual) && actual["input"] === expected.input && actual["output"] === expected.output;
}

function readTranscript(path: string, file: string): Transcript {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fail(file, "json");
  }
  if (!isRecord(parsed)) {
    return fail(file, "json");
  }
  if (parsed["version"] !== 1) {
    return fail(file, "version");
  }

  const name = parsed["name"];
  const stem = file.slice(0, -".json".length);
  if (typeof name !== "string" || name !== stem || !NAME.test(name)) {
    return fail(file, "name");
  }
  const shape = NAME.exec(name)?.[1];
  if (!isShape(shape) || parsed["shape"] !== shape) {
    return fail(file, "shape");
  }

  const provenance = parsed["provenance"];
  if (provenance !== "documented" && provenance !== "recorded") {
    return fail(file, "provenance");
  }

  const request = parsed["request"];
  if (!isRecord(request)) {
    return fail(file, "request.model");
  }
  const model = request["model"];
  if (typeof model !== "string" || model === "") {
    return fail(file, "request.model");
  }
  if (request["stream"] !== true) {
    return fail(file, "request.stream");
  }
  const body = request["body"];
  if (!isRecord(body) || body["model"] !== model || body["stream"] !== true) {
    return fail(file, "request.body");
  }

  const response = parsed["response"];
  if (!isRecord(response) || response["status"] !== 200) {
    return fail(file, "response.status");
  }
  const events = response["events"];
  if (!Array.isArray(events) || events.length === 0) {
    return fail(file, "response.events");
  }
  const reading = readEvents(shape, events);
  if (response["text"] !== reading.text) {
    return fail(file, "response.text");
  }
  if (!sameUsage(response["usage"], reading.usage)) {
    return fail(file, "response.usage");
  }

  return {
    version: 1,
    name,
    shape,
    provenance,
    request: { model, stream: true, body },
    response: { status: 200, events, usage: reading.usage, text: reading.text },
  };
}

export function loadTranscriptsFrom(dir: string): Transcript[] {
  const stat = statSync(dir, { throwIfNoEntry: false });
  if (stat === undefined || !stat.isDirectory()) {
    throw new RangeError("transcripts: directory not found");
  }
  const files = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => entry.name)
    .sort();
  return files.map((file) => readTranscript(join(dir, file), file));
}

export function loadTranscripts(): Transcript[] {
  return loadTranscriptsFrom(COMMITTED);
}

export function replyOfTranscript(t: Transcript): FakeLlmReply {
  const reading = readEvents(t.shape, t.response.events);
  const reply: FakeLlmReply = {
    text: t.response.text,
    model: reading.model ?? t.request.model,
    chunks: Math.min(1000, Math.max(1, reading.pieces.length)),
  };
  if (t.response.usage !== null) {
    reply.usage = { input: t.response.usage.input, output: t.response.usage.output };
  }
  return reply;
}

export function sanitise(text: string, secrets: readonly string[]): string {
  let result = text;
  const usable = secrets
    .filter(
      (secret) =>
        secret.length >= 8 &&
        ![...secret].some((ch) => {
          const code = ch.codePointAt(0) ?? 0;
          return ch === '"' || ch === "'" || ch === "\\" || code < 0x20 || code === 0x7f;
        }),
    )
    .slice()
    .sort((a, b) => b.length - a.length);
  for (const secret of usable) {
    result = result.split(secret).join("REDACTED");
  }
  result = result.replace(
    /("(?:id|request_id|organization|account)"\s*:\s*)"(?:[^"\\]|\\.)*"/g,
    '$1"REDACTED"',
  );
  result = result.replace(/\b(?:msg_|chatcmpl-|resp_|req_)[A-Za-z0-9_-]+/g, "REDACTED");
  return result;
}
