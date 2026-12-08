// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import type { Price } from "./price.ts";
import type { ProfileRefCopy } from "./profile-ref.ts";

export interface ConfirmationReader {
  modelVersion(ctx: TenantContext, flowId: string, aliasName: string): Promise<number | null>;
  profileVersion(ctx: TenantContext, flowId: string, profileRef: string): Promise<number | null>;
}

export interface PinnedProfile {
  ref: string;
  profileName: string;
  profileAlias: string;
  profileVersion: number;
  modelAlias: string;
  modelVersion: number;
  providerId: string;
  model: string;
  snapshot: string;
  region: string;
  price: Price;
  retireOn: string | null;
  params: { temperature?: number; max_tokens?: number };
  schemaRetries: number;
  onJournalMismatch: "fail" | "live";
}

export interface RunPins {
  v: 1;
  profiles: Readonly<Record<string, PinnedProfile>>;
}

export type ProfileErrorCode =
  | "PROFILE_UNKNOWN"
  | "MODEL_ALIAS_UNKNOWN"
  | "PROVIDER_UNAVAILABLE"
  | "PROFILE_INVALID"
  | "PROFILE_EXISTS";

export class ProfileError extends Error {
  readonly code: ProfileErrorCode;
  readonly details: Readonly<Record<string, string>>;

  constructor(code: ProfileErrorCode, message: string, details?: Record<string, string>) {
    super(message);
    this.name = "ProfileError";
    this.code = code;
    this.details = details ?? {};
  }
}

export interface PinDeps {
  pool: TenantPool;
  confirmations?: ConfirmationReader;
}

export async function resolveProfile(
  _deps: PinDeps,
  _ctx: TenantContext,
  _ref: ProfileRefCopy,
  _flowId: string | null,
): Promise<PinnedProfile> {
  throw new Error("not implemented");
}

export async function pinsFor(
  _deps: PinDeps,
  _ctx: TenantContext,
  _flowId: string,
  _refs: readonly { nodeId: string; field: "profile" | "model_profile"; text: string }[],
): Promise<RunPins> {
  throw new Error("not implemented");
}
