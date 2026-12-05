// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { SHAPE_PATHS } from "./index.ts";
import type { LlmShape } from "./index.ts";
import { parseWire, readEvents } from "./events.ts";
import { sanitise, type Transcript } from "./transcripts.ts";

const SHAPES: ReadonlySet<string> = new Set([
  "anthropic_messages",
  "openai_responses",
  "openai_chat",
  "ollama_chat",
]);

const NAME_PATTERN = /^[a-z0-9][a-z0-9-]{0,39}$/;

const USAGE = "usage: record.ts <shape> <name>\n";
const NO_KEY = "record: no key\n";
const NO_ORIGIN = "record: no origin\n";
const NO_MODEL = "record: no model\n";
const KEY_FOUND = "record: key found in output\n";
const UNREADABLE = "record: unreadable answer\n";
const UNREACHABLE = "record: unreachable\n";

const PROMPT = "Say hello.";
const OUTPUT_TOKENS = 16;

const COMMITTED = fileURLToPath(new URL("./transcripts/", import.meta.url));

function isShape(value: string): value is LlmShape {
  return SHAPES.has(value);
}

function usage(argv: readonly string[]): { shape: LlmShape; name: string } | null {
  if (argv.length !== 2) {
    return null;
  }
  const [shape, name] = argv;
  if (shape === undefined || name === undefined || !isShape(shape) || !NAME_PATTERN.test(name)) {
    return null;
  }
  return { shape, name };
}

function readKey(env: Readonly<Record<string, string | undefined>>): string | null {
  const path = env.RECORD_KEY_FILE;
  if (path === undefined || path === "") {
    return null;
  }
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return null;
  }
  const key = text.trim();
  return key === "" ? null : key;
}

function hasOrigin(value: string | undefined): boolean {
  if (value === undefined) {
    return false;
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (url.protocol === "http:" || url.protocol === "https:") && url.hostname !== "";
}

function requestBody(shape: LlmShape, model: string): Record<string, unknown> {
  const messages = [{ role: "user", content: PROMPT }];
  switch (shape) {
    case "anthropic_messages":
      return { model, max_tokens: OUTPUT_TOKENS, messages, stream: true };
    case "openai_responses":
      return { model, input: messages, max_output_tokens: OUTPUT_TOKENS, stream: true };
    case "openai_chat":
      return {
        model,
        messages,
        max_tokens: OUTPUT_TOKENS,
        stream: true,
        stream_options: { include_usage: true },
      };
    case "ollama_chat":
      return { model, messages, stream: true, options: { num_predict: OUTPUT_TOKENS } };
  }
}

function headersFor(shape: LlmShape, key: string): Record<string, string> {
  if (shape === "anthropic_messages") {
    return { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" };
  }
  return { "content-type": "application/json", authorization: `Bearer ${key}` };
}

function buildTranscript(
  shape: LlmShape,
  name: string,
  model: string,
  body: Record<string, unknown>,
  events: readonly unknown[],
): Transcript {
  const reading = readEvents(shape, events);
  return {
    version: 1,
    name: `${shape}-${name}`,
    shape,
    provenance: "recorded",
    request: { model, stream: true, body },
    response: { status: 200, events, usage: reading.usage, text: reading.text },
  };
}

export async function recordMain(
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
  io: { stdout(t: string): void; stderr(t: string): void },
): Promise<number> {
  const parsed = usage(argv);
  if (parsed === null) {
    io.stderr(USAGE);
    return 64;
  }
  const key = readKey(env);
  if (key === null) {
    io.stderr(NO_KEY);
    return 64;
  }
  const origin = env.RECORD_ORIGIN;
  if (origin === undefined || !hasOrigin(origin)) {
    io.stderr(NO_ORIGIN);
    return 64;
  }
  const model = env.RECORD_MODEL;
  if (model === undefined || model.trim() === "") {
    io.stderr(NO_MODEL);
    return 64;
  }

  const { shape, name } = parsed;
  const body = requestBody(shape, model);

  let status: number;
  let raw: string;
  let headerValues: string[];
  try {
    const response = await fetch(new URL(SHAPE_PATHS[shape], origin), {
      method: "POST",
      headers: headersFor(shape, key),
      body: JSON.stringify(body),
    });
    status = response.status;
    raw = await response.text();
    headerValues = [...response.headers.values()];
  } catch {
    io.stderr(UNREACHABLE);
    return 1;
  }

  if (status !== 200) {
    io.stderr(`record: provider answered ${status}\n`);
    return 1;
  }

  const events = parseWire(shape, raw);
  if (events === null) {
    io.stderr(UNREADABLE);
    return 1;
  }

  const transcript = buildTranscript(shape, name, model, body, events);
  const serialised = JSON.stringify(transcript, null, 2);
  if (
    raw.includes(key) ||
    headerValues.some((value) => value.includes(key)) ||
    serialised.includes(key)
  ) {
    io.stderr(KEY_FOUND);
    return 1;
  }

  const text = sanitise(`${serialised}\n`, [key]);
  const outDir = env.RECORD_OUT_DIR ?? COMMITTED;
  const file = join(outDir, `${transcript.name}.json`);
  writeFileSync(file, text, { mode: 0o644 });
  chmodSync(file, 0o644);
  io.stdout(`record: ok ${transcript.name}.json\n`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await recordMain(process.argv.slice(2), process.env, {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  });
}
