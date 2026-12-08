import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import type { Price } from "./price.ts";
import { parseProfileRefCopy } from "./profile-ref.ts";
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

interface ProfileVersionRow {
  model_alias: string;
  params: { temperature?: unknown; max_tokens?: unknown } | null;
  schema_retries: number;
  on_journal_mismatch: "fail" | "live";
}

interface ModelVersionRow {
  llm_provider_id: string;
  model: string;
  snapshot: string;
  input_micros_per_mtok: string;
  output_micros_per_mtok: string;
  currency: string;
  retire_on: string | null;
  region: string;
  state: string;
}

const NODE_ID_PATTERN = /^[a-z][a-z0-9_]{0,127}$/;

export async function resolveProfile(
  deps: PinDeps,
  ctx: TenantContext,
  ref: ProfileRefCopy,
  flowId: string | null,
): Promise<PinnedProfile> {
  const profileName = ref.name;
  const profileAlias = ref.kind === "profile_alias" ? ref.alias : "production";
  const refText = `${profileName}@${profileAlias}`;
  const reader = flowId === null ? undefined : deps.confirmations;
  const unknownProfile = (): ProfileError =>
    new ProfileError("PROFILE_UNKNOWN", "profile is unknown", { ref: refText });
  const unknownModel = (modelAlias: string): ProfileError =>
    new ProfileError("MODEL_ALIAS_UNKNOWN", "model alias is unknown", { ref: refText, modelAlias });

  const profileHead = await withTenantTx(deps.pool, ctx, async (tx) => {
    const { rows } = await tx.query<{ version: number }>(
      "SELECT version FROM ursitoare.node_profile_alias WHERE tenant_id = $1 AND profile_name = $2 AND alias_name = $3",
      [ctx.tenantId, profileName, profileAlias],
    );
    return rows[0]?.version;
  });
  if (profileHead === undefined) throw unknownProfile();

  const heldProfile =
    reader !== undefined && flowId !== null ? await reader.profileVersion(ctx, flowId, refText) : null;
  const profileVersion = heldProfile ?? profileHead;

  const stage2 = await withTenantTx(deps.pool, ctx, async (tx) => {
    const { rows } = await tx.query<ProfileVersionRow>(
      "SELECT model_alias, params, schema_retries, on_journal_mismatch FROM ursitoare.node_profile_version WHERE tenant_id = $1 AND profile_name = $2 AND version = $3",
      [ctx.tenantId, profileName, profileVersion],
    );
    const row = rows[0];
    if (row === undefined) return undefined;
    const head = await tx.query<{ current_version: number }>(
      "SELECT current_version FROM ursitoare.model_alias WHERE tenant_id = $1 AND alias_name = $2",
      [ctx.tenantId, row.model_alias],
    );
    return { row, modelHead: head.rows[0]?.current_version };
  });
  if (stage2 === undefined) throw unknownProfile();
  const modelAlias = stage2.row.model_alias;
  if (stage2.modelHead === undefined) throw unknownModel(modelAlias);

  const heldModel =
    reader !== undefined && flowId !== null ? await reader.modelVersion(ctx, flowId, modelAlias) : null;
  const modelVersion = heldModel ?? stage2.modelHead;

  const model = await withTenantTx(deps.pool, ctx, async (tx) => {
    const { rows } = await tx.query<ModelVersionRow>(
      `SELECT v.llm_provider_id, v.model, v.snapshot, v.input_micros_per_mtok::text AS input_micros_per_mtok,
              v.output_micros_per_mtok::text AS output_micros_per_mtok, v.currency,
              to_char(v.retire_on, 'YYYY-MM-DD') AS retire_on, p.region, p.state
         FROM ursitoare.model_alias_version v
         JOIN ursitoare.llm_provider p
           ON p.tenant_id = v.tenant_id AND p.llm_provider_id = v.llm_provider_id
        WHERE v.tenant_id = $1 AND v.alias_name = $2 AND v.version = $3`,
      [ctx.tenantId, modelAlias, modelVersion],
    );
    return rows[0];
  });
  if (model === undefined) throw unknownModel(modelAlias);
  if (model.state !== "active") {
    throw new ProfileError("PROVIDER_UNAVAILABLE", "llm provider is unavailable", {
      ref: refText,
      providerId: model.llm_provider_id,
      reason: "disabled",
    });
  }

  const params: { temperature?: number; max_tokens?: number } = {};
  const stored = stage2.row.params;
  if (typeof stored?.temperature === "number") params.temperature = stored.temperature;
  if (typeof stored?.max_tokens === "number") params.max_tokens = stored.max_tokens;

  return {
    ref: refText,
    profileName,
    profileAlias,
    profileVersion,
    modelAlias,
    modelVersion,
    providerId: model.llm_provider_id,
    model: model.model,
    snapshot: model.snapshot,
    region: model.region,
    price: {
      inputMicrosPerMtok: Number(model.input_micros_per_mtok),
      outputMicrosPerMtok: Number(model.output_micros_per_mtok),
      currency: model.currency,
    },
    retireOn: model.retire_on,
    params,
    schemaRetries: stage2.row.schema_retries,
    onJournalMismatch: stage2.row.on_journal_mismatch,
  };
}

export async function pinsFor(
  deps: PinDeps,
  ctx: TenantContext,
  flowId: string,
  refs: readonly { nodeId: string; field: "profile" | "model_profile"; text: string }[],
): Promise<RunPins> {
  const profiles: Record<string, PinnedProfile> = {};
  for (const { nodeId, field, text } of refs) {
    if (!NODE_ID_PATTERN.test(nodeId)) {
      throw new ProfileError("PROFILE_INVALID", "node id is invalid", {
        field: "nodeId",
        reason: "bad_value",
      });
    }
    const parsed = parseProfileRefCopy(text, field);
    if (parsed === undefined) {
      throw new ProfileError("PROFILE_UNKNOWN", "profile is unknown", { nodeId, ref: "unparsable" });
    }
    const key = `${parsed.name}@${parsed.kind === "profile_alias" ? parsed.alias : "production"}`;
    if (Object.hasOwn(profiles, key)) continue;
    try {
      profiles[key] = await resolveProfile(deps, ctx, parsed, flowId);
    } catch (error) {
      if (error instanceof ProfileError) {
        throw new ProfileError(error.code, error.message, { ...error.details, nodeId });
      }
      throw error;
    }
  }
  return { v: 1, profiles };
}
