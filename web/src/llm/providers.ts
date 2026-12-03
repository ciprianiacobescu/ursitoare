// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Api } from "../admin/shared.ts";

export type ProviderKind = "anthropic" | "openai_responses" | "openai_chat" | "ollama";

export const PROVIDER_KINDS: readonly ProviderKind[] = [];

export interface ProviderView {
  id: string;
  kind: ProviderKind;
  origin: string;
  basePath: string | null;
  local: boolean;
  region: string;
  state: "active" | "disabled";
  noKeyNeeded: boolean;
  credential: {
    id: string;
    authScheme: "API_KEY_HEADER" | "BEARER_TOKEN";
    headerName: string | null;
    keyVersion: number;
  } | null;
}

export interface ProviderDraft {
  id: string;
  kind: ProviderKind | "";
  origin: string;
  basePath: string;
  region: string;
  local: boolean;
  noKeyNeeded: boolean;
}

export interface KeyDraft {
  value: string;
  headerName: string;
}

export function parseProvider(_raw: unknown): ProviderView | null {
  throw new Error("not implemented");
}

export function providerBody(
  _d: ProviderDraft,
): { ok: true; body: unknown } | { ok: false; field: string; message: string } {
  throw new Error("not implemented");
}

export function keyBody(
  _kind: ProviderKind,
  _d: KeyDraft,
): { ok: true; body: unknown } | { ok: false; field: "headerName" | "value"; message: string } {
  throw new Error("not implemented");
}

export function rotateBody(
  _d: KeyDraft,
): { ok: true; body: { value: string } } | { ok: false; field: "value"; message: string } {
  throw new Error("not implemented");
}

export function keyAction(_p: ProviderView): "store" | "rotate" | "none" {
  throw new Error("not implemented");
}

export function keyText(_p: ProviderView): string {
  throw new Error("not implemented");
}

export function keyDetail(_p: ProviderView): string | null {
  throw new Error("not implemented");
}

export function providerRows(
  _list: readonly ProviderView[],
): { id: string; kind: string; origin: string; region: string; state: string; key: string }[] {
  throw new Error("not implemented");
}

export async function loadProviders(
  _api: Api<"get">,
  _signal?: AbortSignal,
): Promise<readonly ProviderView[]> {
  throw new Error("not implemented");
}

export async function registerProvider(
  _api: Api<"post">,
  _body: unknown,
  _key: string,
): Promise<ProviderView> {
  throw new Error("not implemented");
}

export async function storeProviderKey(
  _api: Api<"post">,
  _providerId: string,
  _body: unknown,
  _key: string,
): Promise<number> {
  throw new Error("not implemented");
}

export async function rotateProviderKey(
  _api: Api<"post">,
  _providerId: string,
  _body: unknown,
  _key: string,
): Promise<number> {
  throw new Error("not implemented");
}

export interface RegionResultView {
  providerId: string;
  from: string;
  to: string;
  authorityChange: boolean;
  affectedFlows: { flowId: string; flags: string[]; diffHash: string }[];
}

export function regionBody(
  _region: string,
): { ok: true; body: { region: string } } | { ok: false; message: string } {
  throw new Error("not implemented");
}

export function parseRegionResult(_raw: unknown): RegionResultView | null {
  throw new Error("not implemented");
}

export function regionResultText(_r: RegionResultView): { summary: string; lines: string[] } {
  throw new Error("not implemented");
}

export async function changeProviderRegion(
  _api: Api<"put">,
  _providerId: string,
  _body: unknown,
  _key: string,
): Promise<RegionResultView> {
  throw new Error("not implemented");
}
