// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Api } from "../admin/shared.ts";
import type { MoveResultView } from "./models.ts";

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

export function parseProfile(_raw: unknown): ProfileSummary | null {
  throw new Error("not implemented");
}

export function parseProfileDetail(_raw: unknown): ProfileDetail | null {
  throw new Error("not implemented");
}

export function profileNameOk(_name: string): boolean {
  throw new Error("not implemented");
}

export function aliasNameOk(_alias: string): boolean {
  throw new Error("not implemented");
}

export function versionBody(
  _d: VersionDraft,
): { ok: true; body: unknown } | { ok: false; field: string; message: string } {
  throw new Error("not implemented");
}

export function newProfileCheck(
  _name: string,
  _existing: readonly ProfileSummary[],
): { ok: true; name: string } | { ok: false; message: string } {
  throw new Error("not implemented");
}

export function aliasMoveBody(_d: {
  alias: string;
  version: string;
}):
  | { ok: true; alias: string; body: { version: number } }
  | { ok: false; field: "alias" | "version"; message: string } {
  throw new Error("not implemented");
}

export function profileRows(
  _list: readonly ProfileSummary[],
): Record<"profile" | "aliases" | "latest", string>[] {
  throw new Error("not implemented");
}

export function versionRows(
  _d: ProfileDetail,
): Record<"version" | "modelAlias" | "params" | "retries" | "mismatch" | "notes", string>[] {
  throw new Error("not implemented");
}

export function profileMoveText(_r: MoveResultView): string {
  throw new Error("not implemented");
}

export function confirmNotes(_r: MoveResultView): { flowId: string; text: string }[] {
  throw new Error("not implemented");
}

export async function loadProfiles(
  _api: Api<"get">,
  _signal?: AbortSignal,
): Promise<readonly ProfileSummary[]> {
  throw new Error("not implemented");
}

export async function loadProfile(
  _api: Api<"get">,
  _name: string,
  _signal?: AbortSignal,
): Promise<ProfileDetail> {
  throw new Error("not implemented");
}

export async function saveProfileVersion(
  _api: Api<"post">,
  _name: string,
  _body: unknown,
  _key: string,
): Promise<number> {
  throw new Error("not implemented");
}

export async function moveProfileAlias(
  _api: Api<"put">,
  _name: string,
  _alias: string,
  _body: unknown,
  _key: string,
): Promise<MoveResultView> {
  throw new Error("not implemented");
}
