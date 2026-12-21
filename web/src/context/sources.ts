// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Api } from "../admin/shared.ts";
import { checkKey, invalid, isRecord } from "../llm/common.ts";
import { parseCursorPage } from "../kit/data/page-fetcher.ts";
import { checkOwnerTeam } from "../flows/flows.ts";
import { CONTEXT_NAMES } from "./messages.ts";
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

async function postDetail(
  api: Api<"post">,
  path: string,
  body: unknown,
  key: string,
): Promise<ContextDetailRow> {
  checkKey(key);
  const answer: unknown = await api.post(path, body, { headers: { "Idempotency-Key": key } });
  const detail = parseContextDetail(answer);
  if (detail === null) throw invalid("context source");
  return detail;
}

export async function registerContextSource(
  api: Api<"post">,
  body: unknown,
  key: string,
): Promise<ContextDetailRow> {
  if (!isRecord(body)) throw new RangeError("The source body is not valid.");
  return postDetail(api, "/context-sources", body, key);
}

export async function addContextVersion(
  api: Api<"post">,
  id: string,
  text: string,
  key: string,
): Promise<ContextDetailRow> {
  if (!SOURCE_ID_PATTERN.test(id)) throw new RangeError("The source id is not valid.");
  return postDetail(api, `/context-sources/${id}/versions`, { text }, key);
}

export async function retireContextSource(
  api: Api<"post">,
  id: string,
  key: string,
): Promise<ContextDetailRow> {
  if (!SOURCE_ID_PATTERN.test(id)) throw new RangeError("The source id is not valid.");
  return postDetail(api, `/context-sources/${id}/retire`, {}, key);
}

const LONE_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;
const CONTROL_CHARACTER = {
  test(value: string): boolean {
    for (const ch of value) {
      const code = ch.codePointAt(0) ?? 0;
      if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) return true;
    }
    return false;
  },
};
const URI_MESSAGE = "The URI starts with resource:// and uses letters, digits and . _ ~ / -.";
const DELIMITER_MESSAGE = "The text cannot hold <approved_facts> or </approved_facts>.";

function textProblem(text: string): string | null {
  if (text === "") return "Enter the text of the fact.";
  if (text.includes("\u0000")) return "The text cannot hold a null character.";
  if (LONE_SURROGATE.test(text)) return "The text holds a character that cannot be stored.";
  if (text.includes("<approved_facts>") || text.includes("</approved_facts>")) return DELIMITER_MESSAGE;
  if (new TextEncoder().encode(text).length > MAX_TEXT_BYTES) {
    return "The text is over 32,768 bytes. Shorten it.";
  }
  return null;
}

export function checkRegisterForm(form: RegisterForm):
  | {
      ok: true;
      body: { uri: string; title: string; ownerTeam: string; dataClass: DataClass; text: string };
    }
  | { ok: false; fields: Record<string, string> } {
  const fields: Record<string, string> = {};
  const uri = form.uri.trim();
  const title = form.title.trim();
  const team = checkOwnerTeam(form.ownerTeam);
  if (!URI_PATTERN.test(uri)) fields["uri"] = URI_MESSAGE;
  if (title === "") fields["title"] = "Enter a title.";
  else if (CONTROL_CHARACTER.test(title) || LONE_SURROGATE.test(title)) {
    fields["title"] = "The title cannot hold control characters.";
  } else if (codePoints(title) > 120) fields["title"] = "Use a title of at most 120 characters.";
  if (!team.ok) fields["ownerTeam"] = team.message;
  if (form.dataClass !== "public" && form.dataClass !== "private") {
    fields["dataClass"] = "Choose Private or Public.";
  }
  const problem = textProblem(form.text);
  if (problem !== null) fields["text"] = problem;
  if (Object.keys(fields).length > 0 || !team.ok) return { ok: false, fields };
  return {
    ok: true,
    body: { uri, title, ownerTeam: team.value, dataClass: form.dataClass, text: form.text },
  };
}

export function checkVersionText(
  text: string,
  current: string,
): { ok: true } | { ok: false; message: string } {
  const problem = textProblem(text);
  if (problem !== null) return { ok: false, message: problem };
  if (text === current) return { ok: false, message: "That text is the current version." };
  return { ok: true };
}

const CLIP_LENGTH = 80;

function className(dataClass: DataClass): string {
  return dataClass === "private" ? CONTEXT_NAMES["private"] ?? "" : CONTEXT_NAMES["public"] ?? "";
}

function stateName(state: "active" | "retired"): string {
  return (state === "active" ? CONTEXT_NAMES["active"] : CONTEXT_NAMES["retired"]) ?? "";
}

function clipUri(uri: string): string {
  const chars = Array.from(uri);
  return chars.length > CLIP_LENGTH ? chars.slice(0, CLIP_LENGTH - 1).join("") + "…" : uri;
}

function savedAt(stamp: string): string {
  return `${stamp.slice(0, 10)} ${stamp.slice(11, 16)} UTC`;
}

export function sourceRows(list: readonly ContextSourceRow[]): SourceTableRow[] {
  return list.map((s) => ({
    id: s.id,
    source: s.uri,
    title: s.title,
    team: s.ownerTeam,
    dataClass: className(s.dataClass),
    version: String(s.currentVersion),
    state: stateName(s.state),
  }));
}

export function versionRows(detail: ContextDetailRow): VersionTableRow[] {
  return [...detail.versions]
    .sort((a, b) => b.version - a.version)
    .map((v) => ({
      version: String(v.version),
      saved: savedAt(v.createdAt),
      savedBy: v.createdBy,
      tokens: String(v.tokens),
      state: v.retired
        ? (CONTEXT_NAMES["retired"] ?? "")
        : v.version === detail.currentVersion
          ? (CONTEXT_NAMES["current"] ?? "")
          : (CONTEXT_NAMES["earlier"] ?? ""),
    }));
}

export function sourceFacts(detail: ContextDetailRow): { term: string; value: string }[] {
  return [
    { term: "URI", value: detail.uri },
    { term: "State", value: stateName(detail.state) },
    { term: "Version", value: String(detail.currentVersion) },
    { term: "Tokens", value: String(detail.tokens) },
    { term: "Digest", value: detail.digest },
    { term: "Data class", value: className(detail.dataClass) },
    { term: "Team", value: detail.ownerTeam },
  ];
}

export function currentText(detail: ContextDetailRow): string {
  const head = detail.versions.find((v) => v.version === detail.currentVersion);
  return head?.text ?? "";
}

export function panelHeading(uri: string): string {
  return `Source ${clipUri(uri)}`;
}

export function retireDialogText(uri: string): {
  title: string;
  description: string;
  action: string;
} {
  return {
    title: CONTEXT_NAMES["retireTitle"] ?? "",
    description: (CONTEXT_NAMES["retireDescription"] ?? "").replace("{uri}", () => clipUri(uri)),
    action: CONTEXT_NAMES["retireConfirm"] ?? "",
  };
}
