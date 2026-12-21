// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Api } from "../admin/shared.ts";
import { invalid, isRecord } from "../llm/common.ts";
import { parseCursorPage } from "../kit/data/page-fetcher.ts";
import { SOURCE_ID_PATTERN } from "./pages.ts";

export type DataClass = "public" | "private";

export interface ContextSourceRow {
  id: string;
  uri: string;
  title: string;
  ownerTeam: string;
  dataClass: DataClass;
  tier: "approved";
  state: "active" | "retired";
  currentVersion: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContextVersionRow {
  version: number;
  digest: string;
  tokens: number;
  retired: boolean;
  createdBy: string;
  createdAt: string;
  text: string;
}

export interface ContextDetailRow extends ContextSourceRow {
  digest: string;
  tokens: number;
  versions: ContextVersionRow[];
}

export interface RegisterForm {
  uri: string;
  title: string;
  ownerTeam: string;
  dataClass: DataClass;
  text: string;
}

export interface SourceTableRow {
  id: string;
  source: string;
  title: string;
  team: string;
  dataClass: string;
  version: string;
  state: string;
}

export interface VersionTableRow {
  version: string;
  saved: string;
  savedBy: string;
  tokens: string;
  state: string;
}

const URI_PATTERN = /^resource:\/\/[A-Za-z0-9._~/-]{1,200}$/;
const TEAM_PATTERN = /^[a-z][a-z0-9_-]{0,63}$/;
const STAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/;
const DIGEST_PATTERN = /^sha256:[0-9a-f]{64}$/;
const MAX_VERSIONS = 101;
const MAX_TEXT_BYTES = 32768;
const LIST_LIMIT = 200;
const MAX_PAGES = 20;

function field(record: Record<string, unknown>, key: string): unknown {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

function codePoints(s: string): number {
  return Array.from(s).length;
}

function parseVersion(raw: unknown): ContextVersionRow | null {
  if (!isRecord(raw)) return null;
  const version = field(raw, "version");
  const digest = field(raw, "digest");
  const tokens = field(raw, "tokens");
  const retired = field(raw, "retired");
  const createdBy = field(raw, "createdBy");
  const createdAt = field(raw, "createdAt");
  const text = field(raw, "text");
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1 || version > MAX_VERSIONS) {
    return null;
  }
  if (typeof digest !== "string" || !DIGEST_PATTERN.test(digest)) return null;
  if (typeof tokens !== "number" || !Number.isInteger(tokens) || tokens < 1) return null;
  if (typeof retired !== "boolean") return null;
  if (typeof createdBy !== "string" || createdBy === "") return null;
  if (typeof createdAt !== "string" || !STAMP_PATTERN.test(createdAt)) return null;
  if (typeof text !== "string" || text === "" || new TextEncoder().encode(text).length > MAX_TEXT_BYTES) {
    return null;
  }
  return { version, digest, tokens, retired, createdBy, createdAt, text };
}

export function parseContextSource(raw: unknown): ContextSourceRow | null {
  if (!isRecord(raw)) return null;
  const id = field(raw, "id");
  const uri = field(raw, "uri");
  const title = field(raw, "title");
  const ownerTeam = field(raw, "ownerTeam");
  const dataClass = field(raw, "dataClass");
  const tier = field(raw, "tier");
  const state = field(raw, "state");
  const currentVersion = field(raw, "currentVersion");
  const createdBy = field(raw, "createdBy");
  const createdAt = field(raw, "createdAt");
  const updatedAt = field(raw, "updatedAt");
  if (typeof id !== "string" || !SOURCE_ID_PATTERN.test(id)) return null;
  if (typeof uri !== "string" || !URI_PATTERN.test(uri)) return null;
  if (typeof title !== "string" || title === "" || codePoints(title) > 120) return null;
  if (typeof ownerTeam !== "string" || !TEAM_PATTERN.test(ownerTeam)) return null;
  if (dataClass !== "public" && dataClass !== "private") return null;
  if (tier !== "approved") return null;
  if (state !== "active" && state !== "retired") return null;
  if (
    typeof currentVersion !== "number" ||
    !Number.isInteger(currentVersion) ||
    currentVersion < 1 ||
    currentVersion > MAX_VERSIONS
  ) {
    return null;
  }
  if (typeof createdBy !== "string" || createdBy === "") return null;
  if (typeof createdAt !== "string" || !STAMP_PATTERN.test(createdAt)) return null;
  if (typeof updatedAt !== "string" || !STAMP_PATTERN.test(updatedAt)) return null;
  return {
    id,
    uri,
    title,
    ownerTeam,
    dataClass,
    tier,
    state,
    currentVersion,
    createdBy,
    createdAt,
    updatedAt,
  };
}

export function parseContextDetail(raw: unknown): ContextDetailRow | null {
  const source = parseContextSource(raw);
  if (source === null || !isRecord(raw)) return null;
  const digest = field(raw, "digest");
  const tokens = field(raw, "tokens");
  const rawVersions = field(raw, "versions");
  if (typeof digest !== "string" || !DIGEST_PATTERN.test(digest)) return null;
  if (typeof tokens !== "number" || !Number.isInteger(tokens) || tokens < 1) return null;
  if (!Array.isArray(rawVersions) || rawVersions.length < 1 || rawVersions.length > MAX_VERSIONS) {
    return null;
  }
  const versions: ContextVersionRow[] = [];
  for (const item of rawVersions as unknown[]) {
    const version = parseVersion(item);
    if (version === null) return null;
    versions.push(version);
  }
  return { ...source, digest, tokens, versions };
}

export async function loadContextSources(api: Api<"get">): Promise<readonly ContextSourceRow[]> {
  const rows: ContextSourceRow[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const query: Record<string, string | number> = { limit: LIST_LIMIT };
    if (cursor !== undefined) query["cursor"] = cursor;
    const body: unknown = await api.get("/context-sources", { query });
    const parsed = parseCursorPage(body);
    if (parsed === null) throw invalid("context source list");
    for (const raw of parsed.items) {
      const row = parseContextSource(raw);
      if (row === null) throw invalid("context source list");
      rows.push(row);
    }
    if (parsed.next_cursor === null) return rows;
    cursor = parsed.next_cursor;
  }
  throw invalid("context source list");
}

export async function loadContextDetail(api: Api<"get">, id: string): Promise<ContextDetailRow> {
  if (!SOURCE_ID_PATTERN.test(id)) throw new RangeError("The source id is not valid.");
  const body: unknown = await api.get("/context-sources/" + id);
  const detail = parseContextDetail(body);
  if (detail === null) throw invalid("context source");
  return detail;
}

export function registerContextSource(
  _api: Api<"post">,
  _body: unknown,
  _key: string,
): Promise<ContextDetailRow> {
  throw new Error("not implemented");
}

export function addContextVersion(
  _api: Api<"post">,
  _id: string,
  _text: string,
  _key: string,
): Promise<ContextDetailRow> {
  throw new Error("not implemented");
}

export function retireContextSource(
  _api: Api<"post">,
  _id: string,
  _key: string,
): Promise<ContextDetailRow> {
  throw new Error("not implemented");
}

export function checkRegisterForm(_form: RegisterForm):
  | {
      ok: true;
      body: { uri: string; title: string; ownerTeam: string; dataClass: DataClass; text: string };
    }
  | { ok: false; fields: Record<string, string> } {
  throw new Error("not implemented");
}

export function checkVersionText(
  _text: string,
  _current: string,
): { ok: true } | { ok: false; message: string } {
  throw new Error("not implemented");
}

export function sourceRows(_list: readonly ContextSourceRow[]): SourceTableRow[] {
  throw new Error("not implemented");
}

export function versionRows(_detail: ContextDetailRow): VersionTableRow[] {
  throw new Error("not implemented");
}

export function sourceFacts(_detail: ContextDetailRow): { term: string; value: string }[] {
  throw new Error("not implemented");
}

export function currentText(_detail: ContextDetailRow): string {
  throw new Error("not implemented");
}

export function panelHeading(_uri: string): string {
  throw new Error("not implemented");
}

export function retireDialogText(_uri: string): {
  title: string;
  description: string;
  action: string;
} {
  throw new Error("not implemented");
}
