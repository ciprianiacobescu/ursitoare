// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Api } from "../admin/shared.ts";
import { checkKey, invalid, isRecord, loadAll, member, str } from "./common.ts";

const ID_PATTERN = /^alias_grant_[a-z0-9-]{1,48}$/;
const ROLE_PATTERN = /^[a-z][a-z0-9_]{0,31}$/;
const USER_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const ALIAS_PATTERN = /^[a-z][a-z0-9_-]{0,63}$/;

const ROLE_MESSAGE =
  "Enter a role name: 1 to 32 characters, lower-case letters, digits and underscores, starting with a letter.";
const USER_MESSAGE = "Enter a user id: 1 to 64 letters, digits, underscores and hyphens.";
const ALIAS_MESSAGE = "Enter the name of a model alias.";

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

function parseSubject(raw: unknown): AliasGrantView["subject"] | null {
  if (!isRecord(raw)) return null;
  const kind = member(raw, "kind");
  if (kind === "role") {
    const role = str(member(raw, "role"), 1, 32);
    if (role === null || !ROLE_PATTERN.test(role)) return null;
    return { kind, role };
  }
  if (kind === "user") {
    const userId = str(member(raw, "userId"), 1, 64);
    if (userId === null || !USER_PATTERN.test(userId)) return null;
    return { kind, userId };
  }
  return null;
}

export function parseAliasGrant(raw: unknown): AliasGrantView | null {
  if (!isRecord(raw)) return null;
  const id = str(member(raw, "id"), 1, 80);
  if (id === null || !ID_PATTERN.test(id)) return null;
  const subject = parseSubject(member(raw, "subject"));
  if (subject === null) return null;
  const modelAlias = str(member(raw, "modelAlias"), 1, 64);
  if (modelAlias === null || !ALIAS_PATTERN.test(modelAlias)) return null;
  const state = member(raw, "state");
  if (state !== "active" && state !== "revoked") return null;
  const createdBy = str(member(raw, "createdBy"), 1, 128);
  if (createdBy === null) return null;
  const createdAt = str(member(raw, "createdAt"), 1, 64);
  if (createdAt === null) return null;
  const givenRevokedAt = member(raw, "revokedAt");
  let revokedAt: string | null;
  if (state === "revoked") {
    revokedAt = str(givenRevokedAt, 1, 64);
    if (revokedAt === null) return null;
  } else {
    if (givenRevokedAt !== null) return null;
    revokedAt = null;
  }
  const deployed = member(raw, "deployed");
  if (typeof deployed !== "boolean") return null;
  return { id, subject, modelAlias, state, createdBy, createdAt, revokedAt, deployed };
}

export function grantBody(d: {
  kind: "role" | "user";
  role: string;
  userId: string;
  modelAlias: string;
}):
  | { ok: true; body: unknown }
  | { ok: false; field: "role" | "userId" | "modelAlias"; message: string } {
  let subject: AliasGrantView["subject"];
  if (d.kind === "role") {
    const role = d.role.trim();
    if (!ROLE_PATTERN.test(role)) return { ok: false, field: "role", message: ROLE_MESSAGE };
    subject = { kind: "role", role };
  } else {
    const userId = d.userId.trim();
    if (!USER_PATTERN.test(userId)) {
      return { ok: false, field: "userId", message: USER_MESSAGE };
    }
    subject = { kind: "user", userId };
  }
  const modelAlias = d.modelAlias.trim();
  if (!ALIAS_PATTERN.test(modelAlias)) {
    return { ok: false, field: "modelAlias", message: ALIAS_MESSAGE };
  }
  return { ok: true, body: { subject, modelAlias } };
}

export function grantStateText(g: AliasGrantView): string {
  if (g.state === "active") {
    return g.deployed ? "Active, deployed" : "Active, waiting for deploy";
  }
  return g.deployed ? "Revoked" : "Revoked, still in force until the next deploy";
}

export function waitingCount(list: readonly AliasGrantView[]): number {
  return list.filter((grant) => !grant.deployed).length;
}

export function waitingText(n: number): string {
  return `Waiting for deploy: ${n}`;
}

export function grantRows(
  list: readonly AliasGrantView[],
): Record<"grant" | "subject" | "modelAlias" | "state", string>[] {
  return list.map((grant) => ({
    grant: grant.id,
    subject:
      grant.subject.kind === "role"
        ? `Role ${grant.subject.role}`
        : `User ${grant.subject.userId}`,
    modelAlias: grant.modelAlias,
    state: grantStateText(grant),
  }));
}

export async function loadAliasGrants(
  api: Api<"get">,
  signal?: AbortSignal,
): Promise<readonly AliasGrantView[]> {
  return loadAll(api, "/model-grants", parseAliasGrant, "alias grant list", signal);
}

function checkGrantId(id: string): void {
  if (!ID_PATTERN.test(id)) throw new RangeError("The alias grant id is not valid.");
}

export async function createAliasGrant(
  api: Api<"post">,
  body: unknown,
  key: string,
): Promise<AliasGrantView> {
  checkKey(key);
  if (!isRecord(body)) throw new RangeError("The alias grant body is not valid.");
  const answer: unknown = await api.post("/model-grants", body, {
    headers: { "Idempotency-Key": key },
  });
  const view = parseAliasGrant(answer);
  if (view === null) throw invalid("alias grant");
  return view;
}

export async function revokeAliasGrant(api: Api<"post">, id: string): Promise<AliasGrantView> {
  checkGrantId(id);
  const answer: unknown = await api.post(`/model-grants/${id}/revoke`, {});
  const view = parseAliasGrant(answer);
  if (view === null || view.id !== id) throw invalid("alias grant");
  return view;
}
