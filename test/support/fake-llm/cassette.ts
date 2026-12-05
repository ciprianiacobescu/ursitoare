// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import { createHash } from "node:crypto";

import type { FakeLlmReply, LlmShape } from "./index.ts";
import { replyOfTranscript, type Transcript } from "./transcripts.ts";
import { SHAPES } from "./events.ts";

export interface CassetteEntry {
  key: string;
  shape: LlmShape;
  model: string;
  reply: FakeLlmReply;
  provenance: "documented" | "recorded";
}

export interface Cassette {
  version: 1;
  entries: readonly CassetteEntry[];
}

const MAX_DEPTH = 64;

function write(value: unknown, depth: number): string {
  if (value === null) {
    return "null";
  }

  switch (typeof value) {
    case "boolean":
      return value ? "true" : "false";
    case "number":
      if (!Number.isFinite(value)) {
        throw new RangeError("cassetteKey: a number is not finite");
      }
      return Object.is(value, -0) ? "0" : JSON.stringify(value);
    case "string":
      return JSON.stringify(value);
    case "object":
      break;
    default:
      throw new RangeError("cassetteKey: body is not JSON");
  }

  if (depth >= MAX_DEPTH) {
    throw new RangeError("cassetteKey: body is nested too deeply");
  }

  if (Array.isArray(value)) {
    const entries: string[] = [];
    for (let index = 0; index < value.length; index += 1) {
      entries.push(write(value[index], depth + 1));
    }
    return `[${entries.join(",")}]`;
  }

  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  const entries = keys.map((key) => `${JSON.stringify(key)}:${write(record[key], depth + 1)}`);
  return `{${entries.join(",")}}`;
}

function isShape(value: unknown): value is LlmShape {
  return typeof value === "string" && (SHAPES as readonly string[]).includes(value);
}

export function cassetteKey(shape: LlmShape, body: Uint8Array): string {
  if (!isShape(shape)) {
    throw new RangeError("cassetteKey: unknown shape");
  }

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(body);
  } catch {
    throw new RangeError("cassetteKey: body is not JSON");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new RangeError("cassetteKey: body is not JSON");
  }

  const canonical = write(parsed, 0);
  return createHash("sha256").update(Buffer.from(canonical, "utf8")).digest("hex");
}

export function replayCassette(
  c: Cassette,
  shape: LlmShape,
  body: Uint8Array,
): CassetteEntry | null {
  let key: string;
  try {
    key = cassetteKey(shape, body);
  } catch {
    return null;
  }

  for (const entry of c.entries) {
    if (entry.shape === shape && entry.key === key) {
      return entry;
    }
  }
  return null;
}

const encoder = new TextEncoder();

export function cassetteOf(transcripts: readonly Transcript[]): Cassette {
  const entries: CassetteEntry[] = [];
  const seen = new Map<string, string>();
  for (const transcript of transcripts) {
    const key = cassetteKey(
      transcript.shape,
      encoder.encode(JSON.stringify(transcript.request.body)),
    );
    const identity = `${transcript.shape}\u0000${key}`;
    const earlier = seen.get(identity);
    if (earlier !== undefined) {
      throw new RangeError(
        `cassetteOf: ${earlier} and ${transcript.name} have the same request`,
      );
    }
    seen.set(identity, transcript.name);
    entries.push({
      key,
      shape: transcript.shape,
      model: transcript.request.model,
      reply: replyOfTranscript(transcript),
      provenance: transcript.provenance,
    });
  }
  return { version: 1, entries };
}
