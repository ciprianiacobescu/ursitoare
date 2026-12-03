// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Api } from "../admin/shared.ts";

export interface AliasGrantView {
  id: string;
  subject: { kind: "role"; role: string } | { kind: "user"; userId: string };
  modelAlias: string;
  state: "active" | "revoked";
  createdBy: string;
  createdAt: string;
  revokedAt: string | null;
  deployed: boolean;
}

export function parseAliasGrant(_raw: unknown): AliasGrantView | null {
  throw new Error("not implemented");
}

export function grantBody(_d: {
  kind: "role" | "user";
  role: string;
  userId: string;
  modelAlias: string;
}):
  | { ok: true; body: unknown }
  | { ok: false; field: "role" | "userId" | "modelAlias"; message: string } {
  throw new Error("not implemented");
}

export function grantStateText(_g: AliasGrantView): string {
  throw new Error("not implemented");
}

export function waitingCount(_list: readonly AliasGrantView[]): number {
  throw new Error("not implemented");
}

export function waitingText(_n: number): string {
  throw new Error("not implemented");
}

export function grantRows(
  _list: readonly AliasGrantView[],
): Record<"grant" | "subject" | "modelAlias" | "state", string>[] {
  throw new Error("not implemented");
}

export async function loadAliasGrants(
  _api: Api<"get">,
  _signal?: AbortSignal,
): Promise<readonly AliasGrantView[]> {
  throw new Error("not implemented");
}

export async function createAliasGrant(
  _api: Api<"post">,
  _body: unknown,
  _key: string,
): Promise<AliasGrantView> {
  throw new Error("not implemented");
}

export async function revokeAliasGrant(_api: Api<"post">, _id: string): Promise<AliasGrantView> {
  throw new Error("not implemented");
}
