import type { BlockDef, JsonValue } from "../authoring/index.ts";
import { hostOf, toDecimal, type ToolArgType, type ToolArgs } from "../pdp/index.ts";

const TOOL_ARG_NAME_PATTERN = /^[a-z][a-z0-9_]{0,63}$/;
const RESERVED_TOOL_ARGS: ReadonlySet<string> = new Set(["url", "url_host"]);
const MAX_TOOL_ARG_NAMES = 256;
const MAX_DECIMAL = 922337203685477;

function isPlainObject(value: unknown): value is Record<string, JsonValue> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function propertyType(value: JsonValue): ToolArgType | undefined {
  if (!isPlainObject(value)) return undefined;
  const type = Object.hasOwn(value, "type") ? value["type"] : undefined;
  switch (type) {
    case "string":
      return "String";
    case "integer":
      return "Long";
    case "number":
      return "decimal";
    case "boolean":
      return "Bool";
    case "array": {
      const items = Object.hasOwn(value, "items") ? value["items"] : undefined;
      if (isPlainObject(items) && items["type"] === "string") return "Set<String>";
      return undefined;
    }
    default:
      return undefined;
  }
}

export function toolArgTypes(blocks: readonly BlockDef[]): Readonly<Record<string, ToolArgType>> {
  const seen = new Map<string, ToolArgType | null>();
  for (const block of blocks) {
    const input = block.input;
    if (!isPlainObject(input) || !Object.hasOwn(input, "properties")) continue;
    const properties = input["properties"];
    if (!isPlainObject(properties)) continue;
    for (const name of Object.keys(properties)) {
      if (!TOOL_ARG_NAME_PATTERN.test(name) || RESERVED_TOOL_ARGS.has(name)) continue;
      const type = propertyType(properties[name] as JsonValue);
      if (type === undefined) continue;
      if (!seen.has(name)) {
        seen.set(name, type);
      } else if (seen.get(name) !== type) {
        seen.set(name, null);
      }
    }
  }
  const names = [...seen.entries()]
    .filter((entry): entry is [string, ToolArgType] => entry[1] !== null)
    .map(([name]) => name)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    .slice(0, MAX_TOOL_ARG_NAMES);
  const result: Record<string, ToolArgType> = {};
  for (const name of names) {
    result[name] = seen.get(name) as ToolArgType;
  }
  return result;
}

export type CedarArgs =
  | { ok: true; args: ToolArgs; unconstrained: string[] }
  | { ok: false; arg: string; reason: "type" | "precision" | "reserved" };

function convertDecimal(value: JsonValue): "precision" | "type" | { __extn: { fn: "decimal"; arg: string } } {
  if (typeof value !== "number") return "type";
  if (Math.abs(value) > MAX_DECIMAL) return "precision";
  try {
    return toDecimal(value);
  } catch {
    return "precision";
  }
}

function convert(value: JsonValue, type: ToolArgType): "type" | JsonValue {
  switch (type) {
    case "String":
      return typeof value === "string" ? value : "type";
    case "Long":
      return typeof value === "number" && Number.isSafeInteger(value) ? value : "type";
    case "Bool":
      return typeof value === "boolean" ? value : "type";
    case "Set<String>":
      return Array.isArray(value) && value.every((item) => typeof item === "string") ? value : "type";
    case "decimal": {
      const converted = convertDecimal(value);
      if (converted === "type" || converted === "precision") return converted;
      return converted;
    }
    default:
      return "type";
  }
}

export function toCedarArgs(
  args: JsonValue,
  types: Readonly<Record<string, ToolArgType>>,
): CedarArgs {
  if (!isPlainObject(args)) return { ok: false, arg: "", reason: "type" };
  if (Object.hasOwn(args, "url_host")) {
    return { ok: false, arg: "url_host", reason: "reserved" };
  }

  const converted = new Map<string, JsonValue>();
  const typeNames = Object.keys(types).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (const name of typeNames) {
    if (!Object.hasOwn(args, name)) continue;
    const type = types[name];
    if (type === undefined) continue;
    const value = convert(args[name] as JsonValue, type);
    if (value === "type") return { ok: false, arg: name, reason: "type" };
    if (value === "precision") return { ok: false, arg: name, reason: "precision" };
    converted.set(name, value);
  }

  if (Object.hasOwn(args, "url")) {
    const url = args["url"];
    if (typeof url !== "string") return { ok: false, arg: "url", reason: "type" };
    let host: string;
    try {
      host = hostOf(url);
    } catch {
      return { ok: false, arg: "url", reason: "type" };
    }
    converted.set("url", url);
    converted.set("url_host", host);
  }

  const unconstrained = Object.keys(args)
    .filter(
      (name) =>
        name !== "url" &&
        name !== "url_host" &&
        !Object.hasOwn(types, name),
    )
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  const result: ToolArgs = {};
  for (const [name, value] of converted) {
    Object.defineProperty(result, name, {
      value,
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  return { ok: true, args: result, unconstrained };
}

const WORD_PATTERN = /[A-Za-z0-9_]/;

function isWordChar(ch: string): boolean {
  return WORD_PATTERN.test(ch);
}

function isGap(ch: string): boolean {
  return ch === " " || ch === "\t" || ch === "\r" || ch === "\n";
}

function skipGap(text: string, pos: number): number {
  let index = pos;
  while (index < text.length && isGap(text.charAt(index))) index += 1;
  return index;
}

function wordAt(text: string, pos: number): string {
  let end = pos;
  while (end < text.length && isWordChar(text.charAt(end))) end += 1;
  return text.slice(pos, end);
}

function matchesHas(text: string, pos: number): boolean {
  if (text.slice(pos, pos + 3) !== "has") return false;
  const after = text.charAt(pos + 3);
  return after === "" || !isWordChar(after);
}

interface CleanedText {
  readonly text: string;
  readonly terminated: boolean;
}

function cleanText(text: string): CleanedText {
  let result = "";
  let index = 0;
  while (index < text.length) {
    const ch = text.charAt(index);
    if (ch === '"') {
      let end = index + 1;
      while (end < text.length && text.charAt(end) !== '"') end += 1;
      if (end >= text.length) return { text: result, terminated: false };
      result += text.slice(index + 1, end) === "args" ? '"args"' : '""';
      index = end + 1;
    } else if (ch === "/" && text.charAt(index + 1) === "/") {
      result += "//";
      while (index < text.length && text.charAt(index) !== "\n") index += 1;
    } else {
      result += ch;
      index += 1;
    }
  }
  return { text: result, terminated: true };
}

function stringEnd(text: string, pos: number): number {
  let end = pos + 1;
  while (end < text.length && text.charAt(end) !== '"') end += 1;
  return end;
}

function argsFollowIsValid(text: string, pos: number): boolean {
  const start = skipGap(text, pos);
  if (start >= text.length) return false;
  const ch = text.charAt(start);
  if (ch === ".") {
    return wordAt(text, skipGap(text, start + 1)) !== "";
  }
  if (ch === "[") {
    return text.charAt(skipGap(text, start + 1)) === '"';
  }
  return matchesHas(text, start);
}

function contextFollowIsValid(text: string, end: number): boolean {
  const start = skipGap(text, end);
  if (matchesHas(text, start)) return true;
  const ch = text.charAt(start);
  if (ch === ".") {
    const nameStart = skipGap(text, start + 1);
    const name = wordAt(text, nameStart);
    if (name === "") return false;
    if (name === "args") return argsFollowIsValid(text, nameStart + name.length);
    return true;
  }
  if (ch === "[") {
    const quote = skipGap(text, start + 1);
    if (text.charAt(quote) !== '"') return false;
    const close = stringEnd(text, quote);
    if (close >= text.length) return false;
    const name = text.slice(quote + 1, close);
    const bracket = skipGap(text, close + 1);
    if (text.charAt(bracket) !== "]") return false;
    if (name === "args") return argsFollowIsValid(text, bracket + 1);
    return true;
  }
  return false;
}

export function policyTokens(texts: readonly string[]): ReadonlySet<string> {
  const result = new Set<string>();
  for (const text of texts) {
    for (const match of text.matchAll(/[A-Za-z0-9_]+/g)) {
      const token = match[0];
      if (token !== undefined) result.add(token);
    }
  }
  return result;
}

export function usesWholeArgs(texts: readonly string[]): boolean {
  for (const text of texts) {
    if (text.includes("\\")) return true;
  }
  for (const raw of texts) {
    const cleaned = cleanText(raw);
    if (!cleaned.terminated) return true;
    const text = cleaned.text;
    for (const match of text.matchAll(/[A-Za-z0-9_]+/g)) {
      const token = match[0];
      const start = match.index;
      if (token === "context" && start !== undefined && !contextFollowIsValid(text, start + token.length)) {
        return true;
      }
    }
  }
  return false;
}

export function narrowDecimalArgs(
  types: Readonly<Record<string, ToolArgType>>,
  named: ReadonlySet<string>,
  keepAll?: boolean,
): Readonly<Record<string, ToolArgType>> {
  const result: Record<string, ToolArgType> = {};
  for (const [name, type] of Object.entries(types)) {
    if (type === "decimal" && keepAll !== true && !named.has(name)) continue;
    result[name] = type;
  }
  return result;
}
