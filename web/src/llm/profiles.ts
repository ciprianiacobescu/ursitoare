import type { Api } from "../admin/shared.ts";
import { checkKey, int, invalid, isRecord, loadAll, member, str } from "./common.ts";
import { moveBody, parseMoveResult, type MoveResultView } from "./models.ts";

const NAME = /^[a-z][a-z0-9_-]{0,63}$/;
const ALIAS = /^[a-z][a-z0-9_-]{0,31}$/;
const MAX_INT32 = 2147483647;
const MAX_NOTES = 2000;

const NAME_MESSAGE =
  "Use 1 to 64 characters: lower-case letters, digits, hyphens and underscores, starting with a letter.";
const ALIAS_MESSAGE =
  "Use 1 to 32 characters: lower-case letters, digits, hyphens and underscores, starting with a letter.";
const TEMPERATURE_MESSAGE = "Enter a number from 0 to 2, with at most 3 decimals.";
const MAX_TOKENS_MESSAGE = "Enter a whole number from 1 to 65536.";
const SCHEMA_RETRIES_MESSAGE = "Enter a whole number from 0 to 5.";
const NOTES_MESSAGE = "Enter notes of at most 2000 characters, with no NUL.";
const MODEL_ALIAS_MESSAGE = "Choose a model alias.";
const EXISTS_MESSAGE = "A profile with that name exists. Open it to save a version.";

export interface ProfileSummary {
  name: string;
  aliases: { alias: string; version: number }[];
  latestVersion: number;
}

export interface ProfileVersionView {
  version: number;
  modelAlias: string;
  params: { temperature?: number; max_tokens?: number };
  schemaRetries: number;
  onJournalMismatch: "fail" | "live";
  notes: string | null;
  createdBy: string;
  createdAt: string;
}

export interface ProfileDetail {
  name: string;
  versions: ProfileVersionView[];
  aliases: { alias: string; version: number }[];
}

export interface VersionDraft {
  modelAlias: string;
  temperature: string;
  maxTokens: string;
  schemaRetries: string;
  onJournalMismatch: "" | "fail" | "live";
  notes: string;
}

function parseAliasList(raw: unknown): { alias: string; version: number }[] | null {
  if (!Array.isArray(raw)) return null;
  const aliases: { alias: string; version: number }[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) return null;
    const alias = str(member(entry, "alias"), 1, 32);
    if (alias === null || !ALIAS.test(alias)) return null;
    const version = int(member(entry, "version"), 1, MAX_INT32);
    if (version === null) return null;
    aliases.push({ alias, version });
  }
  return aliases;
}

function parseParams(raw: unknown): { temperature?: number; max_tokens?: number } | null {
  if (!isRecord(raw)) return null;
  for (const key of Object.keys(raw)) {
    if (key !== "temperature" && key !== "max_tokens") return null;
  }
  const params: { temperature?: number; max_tokens?: number } = {};
  if (Object.hasOwn(raw, "temperature")) {
    const value = raw["temperature"];
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 2) {
      return null;
    }
    params.temperature = value;
  }
  if (Object.hasOwn(raw, "max_tokens")) {
    const value = int(raw["max_tokens"], 1, 65536);
    if (value === null) return null;
    params.max_tokens = value;
  }
  return params;
}

function parseVersionView(raw: unknown): ProfileVersionView | null {
  if (!isRecord(raw)) return null;
  const version = int(member(raw, "version"), 1, MAX_INT32);
  if (version === null) return null;
  const modelAlias = str(member(raw, "modelAlias"), 1, 64);
  if (modelAlias === null || !NAME.test(modelAlias)) return null;
  const params = parseParams(member(raw, "params"));
  if (params === null) return null;
  const schemaRetries = int(member(raw, "schemaRetries"), 0, 5);
  if (schemaRetries === null) return null;
  const mismatch = member(raw, "onJournalMismatch");
  if (mismatch !== "fail" && mismatch !== "live") return null;
  const rawNotes = member(raw, "notes");
  let notes: string | null;
  if (rawNotes === null) {
    notes = null;
  } else {
    notes = str(rawNotes, 0, MAX_NOTES);
    if (notes === null) return null;
  }
  const createdBy = str(member(raw, "createdBy"), 1, 128);
  if (createdBy === null) return null;
  const createdAt = str(member(raw, "createdAt"), 1, 64);
  if (createdAt === null) return null;
  return {
    version,
    modelAlias,
    params,
    schemaRetries,
    onJournalMismatch: mismatch,
    notes,
    createdBy,
    createdAt,
  };
}

export function parseProfile(raw: unknown): ProfileSummary | null {
  if (!isRecord(raw)) return null;
  const name = str(member(raw, "name"), 1, 64);
  if (name === null || !NAME.test(name)) return null;
  const aliases = parseAliasList(member(raw, "aliases"));
  if (aliases === null) return null;
  const latestVersion = int(member(raw, "latestVersion"), 1, MAX_INT32);
  if (latestVersion === null) return null;
  return { name, aliases, latestVersion };
}

export function parseProfileDetail(raw: unknown): ProfileDetail | null {
  if (!isRecord(raw)) return null;
  const name = str(member(raw, "name"), 1, 64);
  if (name === null || !NAME.test(name)) return null;
  const rawVersions = member(raw, "versions");
  if (!Array.isArray(rawVersions)) return null;
  const versions: ProfileVersionView[] = [];
  for (const entry of rawVersions) {
    const version = parseVersionView(entry);
    if (version === null) return null;
    versions.push(version);
  }
  const aliases = parseAliasList(member(raw, "aliases"));
  if (aliases === null) return null;
  return { name, versions, aliases };
}

export function profileNameOk(name: string): boolean {
  return NAME.test(name);
}

export function aliasNameOk(alias: string): boolean {
  return ALIAS.test(alias);
}

function parseTemperature(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+(?:\.\d{1,3})?$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 2) return null;
  return parsed;
}

function parseWhole(value: string, min: number, max: number): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}

export function versionBody(
  d: VersionDraft,
): { ok: true; body: unknown } | { ok: false; field: string; message: string } {
  if (!NAME.test(d.modelAlias)) {
    return { ok: false, field: "modelAlias", message: MODEL_ALIAS_MESSAGE };
  }
  const body: Record<string, unknown> = { modelAlias: d.modelAlias };
  const params: { temperature?: number; max_tokens?: number } = {};
  if (d.temperature.trim() !== "") {
    const temperature = parseTemperature(d.temperature);
    if (temperature === null) {
      return { ok: false, field: "temperature", message: TEMPERATURE_MESSAGE };
    }
    params.temperature = temperature;
  }
  if (d.maxTokens.trim() !== "") {
    const maxTokens = parseWhole(d.maxTokens, 1, 65536);
    if (maxTokens === null) {
      return { ok: false, field: "maxTokens", message: MAX_TOKENS_MESSAGE };
    }
    params.max_tokens = maxTokens;
  }
  if (Object.keys(params).length > 0) body["params"] = params;
  if (d.schemaRetries.trim() !== "") {
    const schemaRetries = parseWhole(d.schemaRetries, 0, 5);
    if (schemaRetries === null) {
      return { ok: false, field: "schemaRetries", message: SCHEMA_RETRIES_MESSAGE };
    }
    body["schemaRetries"] = schemaRetries;
  }
  if (d.onJournalMismatch !== "") body["onJournalMismatch"] = d.onJournalMismatch;
  if (d.notes !== "") {
    if (d.notes.length > MAX_NOTES || d.notes.includes("\u0000")) {
      return { ok: false, field: "notes", message: NOTES_MESSAGE };
    }
    body["notes"] = d.notes;
  }
  return { ok: true, body };
}

export function newProfileCheck(
  name: string,
  existing: readonly ProfileSummary[],
): { ok: true; name: string } | { ok: false; message: string } {
  const trimmed = name.trim();
  if (!profileNameOk(trimmed)) return { ok: false, message: NAME_MESSAGE };
  if (existing.some((profile) => profile.name === trimmed)) {
    return { ok: false, message: EXISTS_MESSAGE };
  }
  return { ok: true, name: trimmed };
}

export function aliasMoveBody(d: {
  alias: string;
  version: string;
}):
  | { ok: true; alias: string; body: { version: number } }
  | { ok: false; field: "alias" | "version"; message: string } {
  const alias = d.alias.trim();
  if (!aliasNameOk(alias)) return { ok: false, field: "alias", message: ALIAS_MESSAGE };
  const trimmed = d.version.trim();
  const parsed = /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN;
  const moved = moveBody(parsed);
  if (!moved.ok) return { ok: false, field: "version", message: moved.message };
  return { ok: true, alias, body: moved.body };
}

export function profileRows(
  list: readonly ProfileSummary[],
): Record<"profile" | "aliases" | "latest", string>[] {
  return list.map((profile) => ({
    profile: profile.name,
    aliases:
      profile.aliases.length === 0
        ? "none"
        : profile.aliases.map((entry) => `${entry.alias}: version ${entry.version}`).join(", "),
    latest: `Version ${profile.latestVersion}`,
  }));
}

export function versionRows(
  d: ProfileDetail,
): Record<"version" | "modelAlias" | "params" | "retries" | "mismatch" | "notes", string>[] {
  return d.versions.map((version) => {
    const parts: string[] = [];
    if (version.params.temperature !== undefined) {
      parts.push(`temperature ${version.params.temperature}`);
    }
    if (version.params.max_tokens !== undefined) {
      parts.push(`max tokens ${version.params.max_tokens}`);
    }
    return {
      version: String(version.version),
      modelAlias: version.modelAlias,
      params: parts.length === 0 ? "defaults" : parts.join(", "),
      retries: String(version.schemaRetries),
      mismatch: version.onJournalMismatch,
      notes: version.notes ?? "none",
    };
  });
}

export function profileMoveText(r: MoveResultView): string {
  const ref = `${r.name}@${r.alias}`;
  if (r.from === null) {
    return `Bound ${ref} to version ${r.to} (first binding). It takes effect at once.`;
  }
  if (r.from === r.to) return `${ref} is already at version ${r.to}.`;
  return `Moved ${ref} from version ${r.from} to ${r.to}.`;
}

export function confirmNotes(r: MoveResultView): { flowId: string; text: string }[] {
  return r.affectedFlows
    .filter((flow) => flow.needsConfirmation)
    .map((flow) => ({
      flowId: flow.flowId,
      text: `This change needs the owner team to confirm it before ${flow.flowId} uses it.`,
    }));
}

export async function loadProfiles(
  api: Api<"get">,
  signal?: AbortSignal,
): Promise<readonly ProfileSummary[]> {
  return loadAll(api, "/profiles", parseProfile, "profile list", signal);
}

function checkProfileName(name: string): void {
  if (!profileNameOk(name)) throw new RangeError("The profile name is not valid.");
}

function checkProfileAlias(alias: string): void {
  if (!aliasNameOk(alias)) throw new RangeError("The profile alias is not valid.");
}

export async function loadProfile(
  api: Api<"get">,
  name: string,
  signal?: AbortSignal,
): Promise<ProfileDetail> {
  checkProfileName(name);
  const answer: unknown = await api.get(
    `/profiles/${name}`,
    signal === undefined ? undefined : { signal },
  );
  const view = parseProfileDetail(answer);
  if (view === null || view.name !== name) throw invalid("profile");
  return view;
}

export async function saveProfileVersion(
  api: Api<"post">,
  name: string,
  body: unknown,
  key: string,
): Promise<number> {
  checkProfileName(name);
  checkKey(key);
  if (!isRecord(body)) throw new RangeError("The profile version body is not valid.");
  const answer: unknown = await api.post(`/profiles/${name}/versions`, body, {
    headers: { "Idempotency-Key": key },
  });
  if (!isRecord(answer)) throw invalid("profile version");
  const answeredName = str(member(answer, "name"), 1, 64);
  const version = int(member(answer, "version"), 1, MAX_INT32);
  if (answeredName !== name || version === null) throw invalid("profile version");
  return version;
}

export async function moveProfileAlias(
  api: Api<"put">,
  name: string,
  alias: string,
  body: unknown,
  key: string,
): Promise<MoveResultView> {
  checkProfileName(name);
  checkProfileAlias(alias);
  checkKey(key);
  if (!isRecord(body)) throw new RangeError("The profile alias body is not valid.");
  const answer: unknown = await api.put(`/profiles/${name}/aliases/${alias}`, body, {
    headers: { "Idempotency-Key": key },
  });
  const view = parseMoveResult(answer);
  if (view === null || view.kind !== "profile" || view.name !== name || view.alias !== alias) {
    throw invalid("move result");
  }
  return view;
}
