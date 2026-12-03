// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Api } from "../admin/shared.ts";

export interface ModelAliasView {
  alias: string;
  currentVersion: number;
  providerId: string;
  region: string;
  model: string;
  snapshot: string;
  price: { inputMicrosPerMtok: number; outputMicrosPerMtok: number; currency: string };
  retireOn: string | null;
  versions: number;
  updatedBy: string;
  updatedAt: string;
}

export interface ModelDraft {
  alias: string | null;
  providerId: string;
  model: string;
  snapshot: string;
  inputPrice: string;
  outputPrice: string;
  currency: string;
  retireOn: string;
}

export interface MoveResultView {
  name: string;
  alias: string;
  kind: "model_alias" | "profile";
  from: number | null;
  to: number;
  authorityChange: boolean;
  guardsConsequential: boolean;
  affectedFlows: {
    flowId: string;
    flags: string[];
    needsConfirmation: boolean;
    diffHash: string;
    firstBinding?: true;
  }[];
}

export function parseModelAlias(_raw: unknown): ModelAliasView | null {
  throw new Error("not implemented");
}

export function modelBody(
  _d: ModelDraft,
): { ok: true; body: unknown } | { ok: false; field: string; message: string } {
  throw new Error("not implemented");
}

export function moveBody(
  _version: number,
): { ok: true; body: { version: number } } | { ok: false; message: string } {
  throw new Error("not implemented");
}

export function parseMoveResult(_raw: unknown): MoveResultView | null {
  throw new Error("not implemented");
}

export function moveText(_r: MoveResultView): string {
  throw new Error("not implemented");
}

export function moveLines(_r: MoveResultView): string[] {
  throw new Error("not implemented");
}

export function aliasRows(_list: readonly ModelAliasView[]): {
  alias: string;
  head: string;
  provider: string;
  region: string;
  model: string;
  snapshot: string;
  price: string;
  retires: string;
}[] {
  throw new Error("not implemented");
}

export function versionDraft(_view: ModelAliasView): ModelDraft {
  throw new Error("not implemented");
}

export async function loadModels(
  _api: Api<"get">,
  _signal?: AbortSignal,
): Promise<readonly ModelAliasView[]> {
  throw new Error("not implemented");
}

export async function createModel(
  _api: Api<"post">,
  _body: unknown,
  _key: string,
): Promise<ModelAliasView> {
  throw new Error("not implemented");
}

export async function addModelVersion(
  _api: Api<"post">,
  _alias: string,
  _body: unknown,
  _key: string,
): Promise<number> {
  throw new Error("not implemented");
}

export async function moveModel(
  _api: Api<"put">,
  _alias: string,
  _body: unknown,
  _key: string,
): Promise<MoveResultView> {
  throw new Error("not implemented");
}
