import { appendAudit, formatAt } from "../audit/index.ts";
import type { AuditEventInput } from "../audit/index.ts";
import type { Clock } from "../core/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool, TenantTx } from "../tenancy/index.ts";
import { ProfileError } from "./profiles.ts";

type Actor = AuditEventInput["actor"];

export interface ProfileVersionInput {
  modelAlias: string;
  params?: { temperature?: number; max_tokens?: number };
  schemaRetries?: number;
  onJournalMismatch?: "fail" | "live";
  notes?: string | null;
}

export interface ProfileVersionRecord {
  version: number;
  modelAlias: string;
  params: { temperature?: number; max_tokens?: number };
  schemaRetries: number;
  onJournalMismatch: "fail" | "live";
  notes: string | null;
  createdBy: string;
  createdAt: string;
}

export interface ProfileRecord {
  name: string;
  versions: readonly ProfileVersionRecord[];
  aliases: readonly { alias: string; version: number; updatedBy: string; updatedAt: string }[];
}

interface VersionRow {
  profile_name: string;
  version: number;
  model_alias: string;
  params: unknown;
  schema_retries: number;
  on_journal_mismatch: "fail" | "live";
  notes: string | null;
  created_by: string;
  created_at: Date;
}

interface AliasRow {
  profile_name: string;
  alias_name: string;
  version: number;
  updated_by: string;
  updated_at: Date;
}

const NAME_PATTERN = /^[a-z][a-z0-9_-]{0,63}$/;
const ALIAS_PATTERN = /^[a-z][a-z0-9_-]{0,31}$/;
const MAX_TEMPERATURE = 2;
const MAX_MAX_TOKENS = 65_536;
const MAX_NOTES = 2_000;

const VERSION_COLUMNS = `version, model_alias, params, schema_retries, on_journal_mismatch,
  notes, created_by, created_at`;

const ALIAS_COLUMNS = "alias_name, version, updated_by, updated_at";

function invalid(field: string, reason = "bad_value"): ProfileError {
  return new ProfileError("PROFILE_INVALID", "profile is invalid", { field, reason });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkName(value: unknown): string {
  if (typeof value !== "string" || !NAME_PATTERN.test(value)) {
    throw invalid("name");
  }
  return value;
}

function checkAlias(value: unknown): string {
  if (typeof value !== "string" || !ALIAS_PATTERN.test(value)) {
    throw invalid("alias");
  }
  return value;
}

function checkModelAlias(value: unknown): string {
  if (typeof value !== "string" || !NAME_PATTERN.test(value)) {
    throw invalid("modelAlias");
  }
  return value;
}

function checkVersion(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) {
    throw invalid("version");
  }
  return value;
}

function checkParams(value: unknown): { temperature?: number; max_tokens?: number } {
  if (value === undefined) {
    return {};
  }
  if (!isRecord(value)) {
    throw invalid("params");
  }
  const params: { temperature?: number; max_tokens?: number } = {};
  for (const key of Object.keys(value)) {
    if (key !== "temperature" && key !== "max_tokens") {
      throw invalid("params");
    }
  }
  if (Object.hasOwn(value, "temperature")) {
    const temperature = value.temperature;
    if (
      typeof temperature !== "number" ||
      !Number.isFinite(temperature) ||
      temperature < 0 ||
      temperature > MAX_TEMPERATURE
    ) {
      throw invalid("params");
    }
    params.temperature = temperature;
  }
  if (Object.hasOwn(value, "max_tokens")) {
    const maxTokens = value.max_tokens;
    if (
      typeof maxTokens !== "number" ||
      !Number.isSafeInteger(maxTokens) ||
      maxTokens < 1 ||
      maxTokens > MAX_MAX_TOKENS
    ) {
      throw invalid("params");
    }
    params.max_tokens = maxTokens;
  }
  return params;
}

function checkSchemaRetries(value: unknown): number {
  if (value === undefined) {
    return 2;
  }
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > 5) {
    throw invalid("schemaRetries");
  }
  return value;
}

function checkOnJournalMismatch(value: unknown): "fail" | "live" {
  if (value === undefined) {
    return "fail";
  }
  if (value !== "fail" && value !== "live") {
    throw invalid("onJournalMismatch");
  }
  return value;
}

function checkNotes(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (
    typeof value !== "string" ||
    value.length > MAX_NOTES ||
    value.includes("\u0000") ||
    !value.isWellFormed()
  ) {
    throw invalid("notes");
  }
  return value;
}

function toParams(value: unknown): { temperature?: number; max_tokens?: number } {
  if (!isRecord(value)) {
    return {};
  }
  const params: { temperature?: number; max_tokens?: number } = {};
  if (typeof value.temperature === "number") {
    params.temperature = value.temperature;
  }
  if (typeof value.max_tokens === "number") {
    params.max_tokens = value.max_tokens;
  }
  return params;
}

function toVersion(row: VersionRow): ProfileVersionRecord {
  return {
    version: row.version,
    modelAlias: row.model_alias,
    params: toParams(row.params),
    schemaRetries: row.schema_retries,
    onJournalMismatch: row.on_journal_mismatch,
    notes: row.notes,
    createdBy: row.created_by,
    createdAt: formatAt(row.created_at),
  };
}

function toAlias(row: AliasRow): {
  alias: string;
  version: number;
  updatedBy: string;
  updatedAt: string;
} {
  return {
    alias: row.alias_name,
    version: row.version,
    updatedBy: row.updated_by,
    updatedAt: formatAt(row.updated_at),
  };
}

function lockProfile(tx: TenantTx, ctx: TenantContext, name: string): Promise<unknown> {
  return tx.query(
    "SELECT pg_advisory_xact_lock(hashtextextended('ursitoare:node_profile:' || $1::text || ':' || $2::text, 0))",
    [ctx.tenantId, name],
  );
}

export async function createProfileVersionTx(
  tx: TenantTx,
  ctx: TenantContext,
  name: string,
  input: ProfileVersionInput,
  actor: Actor,
  deps: { clock: Clock },
): Promise<ProfileVersionRecord> {
  const profileName = checkName(name);
  const modelAlias = checkModelAlias(input.modelAlias);
  const params = checkParams(input.params);
  const schemaRetries = checkSchemaRetries(input.schemaRetries);
  const onJournalMismatch = checkOnJournalMismatch(input.onJournalMismatch);
  const notes = checkNotes(input.notes);

  await lockProfile(tx, ctx, profileName);

  const alias = await tx.query<{ alias_name: string }>(
    "SELECT alias_name FROM ursitoare.model_alias WHERE tenant_id = $1 AND alias_name = $2",
    [ctx.tenantId, modelAlias],
  );
  if (alias.rows[0] === undefined) {
    throw new ProfileError("MODEL_ALIAS_UNKNOWN", "model alias is unknown", { modelAlias });
  }

  const max = await tx.query<{ next: number }>(
    "SELECT COALESCE(MAX(version), 0) + 1 AS next FROM ursitoare.node_profile_version WHERE tenant_id = $1 AND profile_name = $2",
    [ctx.tenantId, profileName],
  );
  const version = max.rows[0]?.next ?? 1;

  const now = deps.clock.now();
  const inserted = await tx.query<VersionRow>(
    `INSERT INTO ursitoare.node_profile_version
       (tenant_id, profile_name, version, model_alias, params, schema_retries,
        on_journal_mismatch, notes, created_by, created_at)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10)
     RETURNING ${VERSION_COLUMNS}`,
    [
      ctx.tenantId,
      profileName,
      version,
      modelAlias,
      JSON.stringify(params),
      schemaRetries,
      onJournalMismatch,
      notes,
      actor.id,
      now,
    ],
  );
  const row = inserted.rows[0];
  if (row === undefined) throw new Error("profile version insert returned no row");

  await appendAudit(
    tx,
    ctx,
    {
      eventType: "llm.profile_version_created",
      actor,
      target: { kind: "node_profile", id: profileName },
      payload: { name: profileName, version, modelAlias },
    },
    { clock: deps.clock },
  );

  return toVersion(row);
}

export async function moveProfileAliasTx(
  tx: TenantTx,
  ctx: TenantContext,
  name: string,
  alias: string,
  version: number,
  actor: Actor,
  deps: { clock: Clock },
): Promise<{ name: string; alias: string; from: number | null; to: number }> {
  const profileName = checkName(name);
  const aliasName = checkAlias(alias);
  const target = checkVersion(version);

  await lockProfile(tx, ctx, profileName);

  const found = await tx.query<{ version: number }>(
    "SELECT version FROM ursitoare.node_profile_version WHERE tenant_id = $1 AND profile_name = $2 AND version = $3",
    [ctx.tenantId, profileName, target],
  );
  if (found.rows[0] === undefined) {
    throw new ProfileError("PROFILE_UNKNOWN", "profile version is unknown", {
      ref: `${profileName}@${aliasName}`,
      reason: "version",
    });
  }

  const existing = await tx.query<{ version: number }>(
    "SELECT version FROM ursitoare.node_profile_alias WHERE tenant_id = $1 AND profile_name = $2 AND alias_name = $3",
    [ctx.tenantId, profileName, aliasName],
  );
  const from = existing.rows[0]?.version ?? null;
  if (from === target) {
    return { name: profileName, alias: aliasName, from, to: target };
  }

  const now = deps.clock.now();
  if (from === null) {
    await tx.query(
      `INSERT INTO ursitoare.node_profile_alias
         (tenant_id, profile_name, alias_name, version, updated_by, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [ctx.tenantId, profileName, aliasName, target, actor.id, now],
    );
  } else {
    await tx.query(
      "UPDATE ursitoare.node_profile_alias SET version = $4, updated_by = $5, updated_at = $6 WHERE tenant_id = $1 AND profile_name = $2 AND alias_name = $3",
      [ctx.tenantId, profileName, aliasName, target, actor.id, now],
    );
  }

  await appendAudit(
    tx,
    ctx,
    {
      eventType: "llm.profile_alias_moved",
      actor,
      target: { kind: "node_profile", id: profileName },
      payload: { name: profileName, alias: aliasName, from, to: target },
    },
    { clock: deps.clock },
  );

  return { name: profileName, alias: aliasName, from, to: target };
}

async function readProfiles(
  tx: TenantTx,
  ctx: TenantContext,
  name: string | null,
): Promise<ProfileRecord[]> {
  const versions = await tx.query<VersionRow>(
    name === null
      ? `SELECT profile_name, ${VERSION_COLUMNS} FROM ursitoare.node_profile_version
          WHERE tenant_id = $1 ORDER BY profile_name COLLATE "C", version`
      : `SELECT profile_name, ${VERSION_COLUMNS} FROM ursitoare.node_profile_version
          WHERE tenant_id = $1 AND profile_name = $2 ORDER BY version`,
    name === null ? [ctx.tenantId] : [ctx.tenantId, name],
  );
  if (versions.rows.length === 0) return [];

  const aliases = await tx.query<AliasRow>(
    name === null
      ? `SELECT profile_name, ${ALIAS_COLUMNS} FROM ursitoare.node_profile_alias
          WHERE tenant_id = $1 ORDER BY profile_name COLLATE "C", alias_name COLLATE "C"`
      : `SELECT profile_name, ${ALIAS_COLUMNS} FROM ursitoare.node_profile_alias
          WHERE tenant_id = $1 AND profile_name = $2 ORDER BY alias_name COLLATE "C"`,
    name === null ? [ctx.tenantId] : [ctx.tenantId, name],
  );

  const records = new Map<
    string,
    {
      name: string;
      versions: ProfileVersionRecord[];
      aliases: { alias: string; version: number; updatedBy: string; updatedAt: string }[];
    }
  >();
  for (const row of versions.rows) {
    let record = records.get(row.profile_name);
    if (record === undefined) {
      record = { name: row.profile_name, versions: [], aliases: [] };
      records.set(row.profile_name, record);
    }
    record.versions.push(toVersion(row));
  }
  for (const row of aliases.rows) {
    records.get(row.profile_name)?.aliases.push(toAlias(row));
  }

  return [...records.values()];
}

export async function listProfiles(
  pool: TenantPool,
  ctx: TenantContext,
): Promise<ProfileRecord[]> {
  return withTenantTx(pool, ctx, (tx) => readProfiles(tx, ctx, null));
}

export async function getProfile(
  pool: TenantPool,
  ctx: TenantContext,
  name: string,
): Promise<ProfileRecord | null> {
  return withTenantTx(pool, ctx, async (tx) => {
    const records = await readProfiles(tx, ctx, name);
    return records[0] ?? null;
  });
}
