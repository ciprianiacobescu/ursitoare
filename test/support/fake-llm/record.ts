// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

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

function usage(argv: readonly string[]): { shape: string; name: string } | null {
  if (argv.length !== 2) {
    return null;
  }
  const [shape, name] = argv;
  if (shape === undefined || name === undefined || !SHAPES.has(shape) || !NAME_PATTERN.test(name)) {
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

export async function recordMain(
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
  io: { stdout(t: string): void; stderr(t: string): void },
): Promise<number> {
  if (usage(argv) === null) {
    io.stderr(USAGE);
    return 64;
  }
  if (readKey(env) === null) {
    io.stderr(NO_KEY);
    return 64;
  }
  if (!hasOrigin(env.RECORD_ORIGIN)) {
    io.stderr(NO_ORIGIN);
    return 64;
  }
  if (env.RECORD_MODEL === undefined || env.RECORD_MODEL.trim() === "") {
    io.stderr(NO_MODEL);
    return 64;
  }
  throw new Error("not implemented");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await recordMain(process.argv.slice(2), process.env, {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  });
}
