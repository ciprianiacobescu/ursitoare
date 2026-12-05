import http from "node:http";
import https from "node:https";

import { SHAPE_PATHS } from "./index.ts";
import type { LlmShape } from "./index.ts";
import { parseWire, readEvents, type Usage } from "./events.ts";
import { loadTranscripts, type Transcript } from "./transcripts.ts";

type ContractTarget = {
  origin: string;
  host?: string;
  credential: (shape: LlmShape) => Record<string, string>;
};

type ContractRow = { name: string; ok: boolean; detail: string };

type Answer = { status: number; headers: http.IncomingHttpHeaders; body: string };

const SHAPES: readonly LlmShape[] = ["anthropic_messages", "openai_responses", "openai_chat", "ollama_chat"];
const REQUEST_LIMIT_MS = 15_000;

class Unreachable extends Error {}

function send(target: ContractTarget, path: string, headers: Record<string, string>, body: string): Promise<Answer> {
  const url = new URL(target.origin);
  const lib = url.protocol === "https:" ? https : http;
  const host = target.host ?? url.host;
  return new Promise<Answer>((resolve, reject) => {
    const req = lib.request(
      {
        hostname: url.hostname,
        port: url.port,
        path,
        method: "POST",
        agent: false,
        headers: { ...headers, host, "content-type": "application/json", "content-length": String(Buffer.byteLength(body)) },
      },
      (res) => {
        const parts: Buffer[] = [];
        res.on("data", (part: Buffer) => parts.push(part));
        res.on("end", () =>
          resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(parts).toString("utf8") }),
        );
        res.on("error", (error: NodeJS.ErrnoException) => reject(new Unreachable(error.code ?? error.message)));
        res.on("aborted", () => reject(new Unreachable("aborted")));
      },
    );
    req.setTimeout(REQUEST_LIMIT_MS, () => req.destroy(new Error("timed out")));
    req.on("error", (error: NodeJS.ErrnoException) => {
      const code = error.code ?? error.message;
      reject(new Unreachable(code === "" ? "error" : code));
    });
    req.end(body);
  });
}

function requestBody(shape: LlmShape, stream: boolean): string {
  const prompt = "contract ping";
  const messages = [{ role: "user", content: prompt }];
  switch (shape) {
    case "anthropic_messages":
      return JSON.stringify({ model: "contract-model", max_tokens: 16, stream, messages });
    case "openai_responses":
      return JSON.stringify({ model: "contract-model", stream, input: prompt });
    case "openai_chat":
      return JSON.stringify({
        model: "contract-model",
        stream,
        messages,
        ...(stream ? { stream_options: { include_usage: true } } : {}),
      });
    case "ollama_chat":
      return JSON.stringify({ model: "contract-model", stream, messages });
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonNegInt(value: unknown): boolean {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function get(value: unknown, ...path: (string | number)[]): unknown {
  let current: unknown = value;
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

function sseRecords(text: string): { event: string | null; data: string }[] {
  const out: { event: string | null; data: string }[] = [];
  for (const block of text.split(/\r?\n\r?\n/)) {
    if (block.trim() === "") {
      continue;
    }
    let event: string | null = null;
    const data: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith("event:")) {
        event = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        data.push(line.slice(5).trim());
      }
    }
    out.push({ event, data: data.join("\n") });
  }
  return out;
}

function expectedAuth(creds: Record<string, string>): string {
  const names = Object.keys(creds).map((name) => name.toLowerCase());
  if (names.includes("x-api-key")) {
    return "x-api-key";
  }
  if (names.includes("authorization")) {
    return "authorization";
  }
  return "none";
}

// Each check returns null when fine, else the first failure.
function checkBuffered(shape: LlmShape, answer: Answer): string | null {
  if (!String(answer.headers["content-type"] ?? "").startsWith("application/json")) {
    return "content type is not application/json";
  }
  const json = parseJson(answer.body);
  if (!isRecord(json)) {
    return "body is not a JSON object";
  }
  switch (shape) {
    case "anthropic_messages":
      if (json["type"] !== "message") return "type is not message";
      if (typeof get(json, "content", 0, "text") !== "string") return "content text missing";
      if (!nonNegInt(get(json, "usage", "input_tokens")) || !nonNegInt(get(json, "usage", "output_tokens"))) {
        return "usage tokens missing";
      }
      return null;
    case "openai_responses":
      if (json["object"] !== "response") return "object is not response";
      if (typeof get(json, "output", 0, "content", 0, "text") !== "string") return "output text missing";
      if (!nonNegInt(get(json, "usage", "input_tokens")) || !nonNegInt(get(json, "usage", "output_tokens"))) {
        return "usage tokens missing";
      }
      return null;
    case "openai_chat":
      if (json["object"] !== "chat.completion") return "object is not chat.completion";
      if (typeof get(json, "choices", 0, "message", "content") !== "string") return "message content missing";
      if (!nonNegInt(get(json, "usage", "prompt_tokens")) || !nonNegInt(get(json, "usage", "completion_tokens"))) {
        return "usage tokens missing";
      }
      return null;
    case "ollama_chat":
      if (json["done"] !== true) return "done is not true";
      if (typeof get(json, "message", "content") !== "string") return "message content missing";
      if (!nonNegInt(json["prompt_eval_count"]) || !nonNegInt(json["eval_count"])) return "eval counts missing";
      return null;
  }
}

function checkStream(shape: LlmShape, answer: Answer): string | null {
  const type = String(answer.headers["content-type"] ?? "");
  if (shape === "ollama_chat") {
    if (!type.startsWith("application/x-ndjson")) return "content type is not application/x-ndjson";
    const lines = answer.body.split("\n").filter((line) => line !== "");
    const objects = lines.map((line) => parseJson(line));
    if (objects.length < 2 || !objects.every(isRecord)) return "lines are not JSON objects";
    const last = objects[objects.length - 1];
    if (get(last, "done") !== true) return "last line is not done";
    if (!nonNegInt(get(last, "prompt_eval_count")) || !nonNegInt(get(last, "eval_count"))) {
      return "eval counts missing";
    }
    return null;
  }
  if (!type.startsWith("text/event-stream")) return "content type is not text/event-stream";
  const records = sseRecords(answer.body);
  if (records.length === 0) return "no events";
  if (shape === "anthropic_messages") {
    const events = records.map((record) => ({ type: record.event, json: parseJson(record.data) }));
    const types = events.map((event) => event.type);
    for (const need of ["message_start", "content_block_delta", "message_delta", "message_stop"]) {
      if (!types.includes(need)) return `event ${need} missing`;
    }
    const start = events.find((event) => event.type === "message_start");
    const delta = events.find((event) => event.type === "message_delta");
    if (!nonNegInt(get(start?.json, "message", "usage", "input_tokens"))) return "message_start usage missing";
    if (!nonNegInt(get(delta?.json, "usage", "output_tokens"))) return "message_delta usage missing";
    return null;
  }
  if (shape === "openai_responses") {
    const events = records.map((record) => ({ type: record.event, json: parseJson(record.data) }));
    if (!events.some((event) => event.type === "response.output_text.delta")) return "text delta missing";
    const last = events[events.length - 1];
    if (last?.type !== "response.completed") return "last event is not response.completed";
    if (!nonNegInt(get(last.json, "response", "usage", "input_tokens"))) return "completed usage missing";
    if (!nonNegInt(get(last.json, "response", "usage", "output_tokens"))) return "completed usage missing";
    return null;
  }
  const lastRecord = records[records.length - 1];
  if (lastRecord?.data !== "[DONE]") return "last event is not [DONE]";
  const chunks = records.slice(0, -1).map((record) => parseJson(record.data));
  if (chunks.length === 0 || !chunks.every(isRecord)) return "chunks are not JSON objects";
  const usageChunk = chunks.find((chunk) => {
    const choices = get(chunk, "choices");
    return Array.isArray(choices) && choices.length === 0 && isRecord(get(chunk, "usage"));
  });
  if (usageChunk === undefined) return "usage chunk missing";
  if (!nonNegInt(get(usageChunk, "usage", "prompt_tokens")) || !nonNegInt(get(usageChunk, "usage", "completion_tokens"))) {
    return "usage tokens missing";
  }
  return null;
}

async function happyRow(target: ContractTarget, shape: LlmShape, stream: boolean): Promise<ContractRow> {
  const name = `${shape} ${stream ? "stream" : "buffered"}`;
  const creds = target.credential(shape);
  try {
    const answer = await send(target, SHAPE_PATHS[shape], creds, requestBody(shape, stream));
    if (answer.status !== 200) return { name, ok: false, detail: `status ${answer.status}` };
    const seen = answer.headers["x-fake-llm-auth"];
    const want = expectedAuth(creds);
    if (seen !== want) return { name, ok: false, detail: `x-fake-llm-auth ${String(seen)} is not ${want}` };
    const failure = stream ? checkStream(shape, answer) : checkBuffered(shape, answer);
    if (failure !== null) return { name, ok: false, detail: failure };
    return { name, ok: true, detail: "status 200" };
  } catch (error) {
    return unreachableRow(name, error);
  }
}

function unreachableRow(name: string, error: unknown): ContractRow {
  const reason = error instanceof Error ? error.message : "error";
  return { name, ok: false, detail: `unreachable: ${reason}` };
}

async function refusalRow(
  target: ContractTarget,
  name: string,
  status: number,
  code: string,
  headers: Record<string, string>,
  body: string,
  host?: string,
): Promise<ContractRow> {
  try {
    const answer = await send(host === undefined ? target : { ...target, host }, SHAPE_PATHS.anthropic_messages, headers, body);
    if (answer.status !== status) return { name, ok: false, detail: `status ${answer.status} is not ${status}` };
    const json = parseJson(answer.body);
    if (get(json, "error") !== code) return { name, ok: false, detail: `error is not ${code}` };
    return { name, ok: true, detail: `status ${status} ${code}` };
  } catch (error) {
    return unreachableRow(name, error);
  }
}

export async function fakeLlmContract(target: ContractTarget): Promise<ContractRow[]> {
  const rows: ContractRow[] = [];
  for (const shape of SHAPES) {
    rows.push(await happyRow(target, shape, false));
    rows.push(await happyRow(target, shape, true));
  }
  const anthropic = target.credential("anthropic_messages");
  const body = requestBody("anthropic_messages", false);
  const withoutKey = Object.fromEntries(Object.entries(anthropic).filter(([name]) => name.toLowerCase() !== "x-api-key"));
  rows.push(
    await refusalRow(
      target,
      "two credentials are refused",
      400,
      "two_credentials",
      { ...anthropic, "x-api-key": anthropic["x-api-key"] ?? "contract-key", authorization: "Bearer contract-token" },
      body,
    ),
  );
  rows.push(
    await refusalRow(
      target,
      "a missing credential is refused",
      401,
      "missing_credential",
      { ...withoutKey, "anthropic-version": "2023-06-01" },
      body,
    ),
  );
  rows.push(
    await refusalRow(target, "a body that does not parse is refused", 400, "invalid_body", anthropic, "not json"),
  );
  rows.push(
    await refusalRow(target, "a foreign Host is refused", 421, "misdirected_request", anthropic, body, "foreign.invalid"),
  );
  return rows;
}

function sameUsage(actual: Usage | null, expected: Usage | null): boolean {
  if (actual === null || expected === null) {
    return actual === expected;
  }
  return actual.input === expected.input && actual.output === expected.output;
}

function sameOutline(actual: readonly string[], expected: readonly string[]): boolean {
  return actual.length === expected.length && actual.every((token, index) => token === expected[index]);
}

function expectedContentType(shape: LlmShape): string {
  return shape === "ollama_chat" ? "application/x-ndjson" : "text/event-stream";
}

async function transcriptRow(target: ContractTarget, transcript: Transcript): Promise<ContractRow> {
  const name = `replay ${transcript.name}`;
  const shape = transcript.shape;
  const body = JSON.stringify(transcript.request.body);
  let answer: Answer;
  try {
    answer = await send(target, SHAPE_PATHS[shape], target.credential(shape), body);
  } catch (error) {
    return unreachableRow(name, error);
  }
  if (answer.status !== 200) {
    return { name, ok: false, detail: `status: ${answer.status}, not 200` };
  }
  const expectedType = expectedContentType(shape);
  const type = String(answer.headers["content-type"] ?? "");
  if (!type.startsWith(expectedType)) {
    return { name, ok: false, detail: `content-type: ${type === "" ? "missing" : type}, not ${expectedType}` };
  }
  const events = parseWire(shape, answer.body);
  if (events === null) {
    return { name, ok: false, detail: "events: no readable event" };
  }
  const actual = readEvents(shape, events);
  const expected = readEvents(shape, transcript.response.events);
  if (!sameOutline(actual.outline, expected.outline)) {
    return {
      name,
      ok: false,
      detail: `order: ${JSON.stringify(actual.outline)}, not ${JSON.stringify(expected.outline)}`,
    };
  }
  if (actual.text !== expected.text) {
    return {
      name,
      ok: false,
      detail: `text: ${JSON.stringify(actual.text)}, not ${JSON.stringify(expected.text)}`,
    };
  }
  if (!sameUsage(actual.usage, expected.usage)) {
    return {
      name,
      ok: false,
      detail: `usage: ${JSON.stringify(actual.usage)}, not ${JSON.stringify(expected.usage)}`,
    };
  }
  return { name, ok: true, detail: `${events.length} events` };
}

export async function transcriptContract(target: ContractTarget): Promise<ContractRow[]> {
  const rows: ContractRow[] = [];
  for (const transcript of loadTranscripts()) {
    rows.push(await transcriptRow(target, transcript));
  }
  return rows;
}
