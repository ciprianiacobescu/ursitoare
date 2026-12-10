import type { Api } from "../admin/shared.ts";
import { ApiRequestError } from "../api/client.ts";
import { parseCursorPage } from "../kit/data/page-fetcher.ts";

const PAGE_LIMIT = 200;
const MAX_PAGES = 50;

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function member(s: Record<string, unknown>, k: string): unknown {
  return Object.hasOwn(s, k) ? s[k] : undefined;
}

export function str(v: unknown, min: number, max: number): string | null {
  if (typeof v !== "string" || v.length < min || v.length > max) return null;
  return v;
}

export function int(v: unknown, min: number, max?: number): number | null {
  if (typeof v !== "number" || !Number.isInteger(v) || v < min) return null;
  if (max !== undefined && v > max) return null;
  return v;
}

export function invalid(what: string): ApiRequestError {
  return new ApiRequestError(200, "INVALID_RESPONSE", `Invalid ${what}`);
}

export async function loadAll<T>(
  api: Api<"get">,
  path: string,
  parse: (raw: unknown) => T | null,
  what: string,
  signal?: AbortSignal,
): Promise<readonly T[]> {
  const items: T[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const query: Record<string, string | number> = { limit: PAGE_LIMIT };
    if (cursor !== undefined) query["cursor"] = cursor;
    const opts = signal === undefined ? { query } : { query, signal };
    const body: unknown = await api.get(path, opts);
    const parsed = parseCursorPage(body);
    if (parsed === null) throw invalid(what);
    for (const raw of parsed.items) {
      const item = parse(raw);
      if (item === null) throw invalid(what);
      items.push(item);
    }
    if (parsed.next_cursor === null) return items;
    cursor = parsed.next_cursor;
  }
  throw invalid(what);
}

export function checkKey(key: string): void {
  if (key.length < 1 || key.length > 128 || !/^[\x21-\x7e]+$/.test(key)) {
    throw new RangeError("The idempotency key is not valid.");
  }
}
