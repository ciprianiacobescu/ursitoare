// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Api } from "../admin/shared.ts";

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

export function parseContextSource(_raw: unknown): ContextSourceRow | null {
  throw new Error("not implemented");
}

export function parseContextDetail(_raw: unknown): ContextDetailRow | null {
  throw new Error("not implemented");
}

export function loadContextSources(_api: Api<"get">): Promise<readonly ContextSourceRow[]> {
  throw new Error("not implemented");
}

export function loadContextDetail(_api: Api<"get">, _id: string): Promise<ContextDetailRow> {
  throw new Error("not implemented");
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
