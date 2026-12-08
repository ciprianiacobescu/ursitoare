import { appendAudit, formatAt } from "../audit/index.ts";
import type { AuditEventInput } from "../audit/index.ts";
import type { Clock } from "../core/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool, TenantTx } from "../tenancy/index.ts";
import type { Price } from "./price.ts";
import { ProfileError } from "./profiles.ts";

type Actor = AuditEventInput["actor"];

export interface ModelAliasInput {
  providerId: string;
  model: string;
  snapshot: string;
  price: Price;
  retireOn?: string | null;
}

export interface ModelAliasVersionRecord {
  version: number;
  providerId: string;
  region: string;
  model: string;
  snapshot: string;
  price: Price;
  retireOn: string | null;
  createdBy: string;
  createdAt: string;
}

export interface ModelAliasRecord {
  alias: string;
  currentVersion: number;
  updatedBy: string;
  updatedAt: string;
  versions: readonly ModelAliasVersionRecord[];
}

interface AliasRow {
  alias_name: string;
  current_version: number;
  updated_by: string;
  updated_at: Date;
}

interface VersionRow {
  version: number;
  llm_provider_id: string;
  region: string;
  model: string;
  snapshot: string;
  input_micros_per_mtok: string;
  output_micros_per_mtok: string;
  currency: string;
  retire_on: string | null;
  created_by: string;
  created_at: Date;
}

interface ProviderRow {
  region: string;
  state: "active" | "disabled";
}

const ALIAS_PATTERN = /^[a-z][a-z0-9_-]{0,63}$/;
const PROVIDER_ID_PATTERN = /^[a-z][a-z0-9_]{0,31}$/;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const ALIAS_COLUMNS = "alias_name, current_version, updated_by, updated_at";

const VERSION_COLUMNS = `version, llm_provider_id, model, snapshot, input_micros_per_mtok,
  output_micros_per_mtok, currency, to_char(retire_on, 'YYYY-MM-DD') AS retire_on,
  created_by, created_at`;

function invalid(field: string, reason = "bad_value"): ProfileError {
  return new ProfileError("PROFILE_INVALID", "model alias is invalid", { field, reason });
}

function checkAlias(value: unknown): string {
  if (typeof value !== "string" || !ALIAS_PATTERN.test(value)) {
    throw invalid("alias");
  }
  return value;
}

function checkProviderId(value: unknown): string {
  if (typeof value !== "string" || !PROVIDER_ID_PATTERN.test(value)) {
    throw invalid("providerId");
  }
  return value;
}

function checkBoundedText(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length < 1 || value.length > 128) {
    throw invalid(field);
  }
  return value;
}

function checkPrice(value: unknown): Price {
  const price = value as Partial<Price> | null;
  const input = price?.inputMicrosPerMtok;
  const output = price?.outputMicrosPerMtok;
  const currency = price?.currency;
  if (
    typeof price !== "object" ||
    price === null ||
    typeof input !== "number" ||
    !Number.isSafeInteger(input) ||
    input < 0 ||
    typeof output !== "number" ||
    !Number.isSafeInteger(output) ||
    output < 0 ||
    typeof currency !== "string" ||
    !CURRENCY_PATTERN.test(currency)
  ) {
    throw invalid("price");
  }
  return { inputMicrosPerMtok: input, outputMicrosPerMtok: output, currency };
}

function checkRetireOn(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== "string") {
    throw invalid("retireOn");
  }
  const match = DATE_PATTERN.exec(value);
  if (match === null) {
    throw invalid("retireOn");
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw invalid("retireOn");
  }
  return value;
}

function checkVersion(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) {
    throw invalid("version");
  }
  return value;
}

function toVersion(row: VersionRow): ModelAliasVersionRecord {
  return {
    version: row.version,
    providerId: row.llm_provider_id,
    region: row.region,
    model: row.model,
    snapshot: row.snapshot,
    price: {
      inputMicrosPerMtok: Number(row.input_micros_per_mtok),
      outputMicrosPerMtok: Number(row.output_micros_per_mtok),
      currency: row.currency,
    },
    retireOn: row.retire_on,
    createdBy: row.created_by,
    createdAt: formatAt(row.created_at),
  };
}

function toAlias(row: AliasRow, versions: readonly ModelAliasVersionRecord[]): ModelAliasRecord {
  return {
    alias: row.alias_name,
    currentVersion: row.current_version,
    updatedBy: row.updated_by,
    updatedAt: formatAt(row.updated_at),
    versions,
  };
}

function lockAlias(tx: TenantTx, ctx: TenantContext, alias: string): Promise<unknown> {
  return tx.query(
    "SELECT pg_advisory_xact_lock(hashtextextended('ursitoare:model_alias:' || $1::text || ':' || $2::text, 0))",
    [ctx.tenantId, alias],
  );
}

async function requireProvider(
  tx: TenantTx,
  ctx: TenantContext,
  providerId: string,
): Promise<string> {
  const { rows } = await tx.query<ProviderRow>(
    "SELECT region, state FROM ursitoare.llm_provider WHERE tenant_id = $1 AND llm_provider_id = $2",
    [ctx.tenantId, providerId],
  );
  const row = rows[0];
  if (row === undefined) {
    throw new ProfileError("PROVIDER_UNAVAILABLE", "llm provider is unavailable", {
      providerId,
      reason: "missing",
    });
  }
  if (row.state !== "active") {
    throw new ProfileError("PROVIDER_UNAVAILABLE", "llm provider is unavailable", {
      providerId,
      reason: "disabled",
    });
  }
  return row.region;
}

export async function createModelAliasTx(
  tx: TenantTx,
  ctx: TenantContext,
  alias: string,
  input: ModelAliasInput,
  actor: Actor,
  deps: { clock: Clock },
): Promise<ModelAliasRecord> {
  const name = checkAlias(alias);
  const providerId = checkProviderId(input.providerId);
  const model = checkBoundedText(input.model, "model");
  const snapshot = checkBoundedText(input.snapshot, "snapshot");
  const price = checkPrice(input.price);
  const retireOn = checkRetireOn(input.retireOn);

  await lockAlias(tx, ctx, name);

  const region = await requireProvider(tx, ctx, providerId);

  const existing = await tx.query<{ alias_name: string }>(
    "SELECT alias_name FROM ursitoare.model_alias WHERE tenant_id = $1 AND alias_name = $2",
    [ctx.tenantId, name],
  );
  if (existing.rows[0] !== undefined) {
    throw new ProfileError("PROFILE_EXISTS", "model alias already exists", {
      kind: "model_alias",
      name,
    });
  }

  const now = deps.clock.now();
  const inserted = await tx.query<VersionRow>(
    `INSERT INTO ursitoare.model_alias_version
       (tenant_id, alias_name, version, llm_provider_id, model, snapshot,
        input_micros_per_mtok, output_micros_per_mtok, currency, retire_on, created_by, created_at)
     VALUES ($1, $2, 1, $3, $4, $5, $6, $7, $8, $9::date, $10, $11)
     RETURNING ${VERSION_COLUMNS}`,
    [
      ctx.tenantId,
      name,
      providerId,
      model,
      snapshot,
      String(price.inputMicrosPerMtok),
      String(price.outputMicrosPerMtok),
      price.currency,
      retireOn,
      actor.id,
      now,
    ],
  );
  const versionRow = inserted.rows[0];
  if (versionRow === undefined) throw new Error("model alias version insert returned no row");

  const head = await tx.query<AliasRow>(
    `INSERT INTO ursitoare.model_alias
       (tenant_id, alias_name, current_version, updated_by, updated_at)
     VALUES ($1, $2, 1, $3, $4)
     RETURNING ${ALIAS_COLUMNS}`,
    [ctx.tenantId, name, actor.id, now],
  );
  const headRow = head.rows[0];
  if (headRow === undefined) throw new Error("model alias insert returned no row");

  await appendAudit(
    tx,
    ctx,
    {
      eventType: "llm.model_alias_created",
      actor,
      target: { kind: "model_alias", id: name },
      payload: { alias: name, version: 1, providerId },
    },
    { clock: deps.clock },
  );

  const version = toVersion({ ...versionRow, region });
  return toAlias(headRow, [version]);
}

export async function addModelAliasVersionTx(
  tx: TenantTx,
  ctx: TenantContext,
  alias: string,
  input: ModelAliasInput,
  actor: Actor,
  deps: { clock: Clock },
): Promise<ModelAliasVersionRecord> {
  const name = checkAlias(alias);
  const providerId = checkProviderId(input.providerId);
  const model = checkBoundedText(input.model, "model");
  const snapshot = checkBoundedText(input.snapshot, "snapshot");
  const price = checkPrice(input.price);
  const retireOn = checkRetireOn(input.retireOn);

  await lockAlias(tx, ctx, name);

  const head = await tx.query<{ alias_name: string }>(
    "SELECT alias_name FROM ursitoare.model_alias WHERE tenant_id = $1 AND alias_name = $2",
    [ctx.tenantId, name],
  );
  if (head.rows[0] === undefined) {
    throw new ProfileError("MODEL_ALIAS_UNKNOWN", "model alias is unknown", { modelAlias: name });
  }

  const region = await requireProvider(tx, ctx, providerId);

  const max = await tx.query<{ next: number }>(
    "SELECT COALESCE(MAX(version), 0) + 1 AS next FROM ursitoare.model_alias_version WHERE tenant_id = $1 AND alias_name = $2",
    [ctx.tenantId, name],
  );
  const version = max.rows[0]?.next ?? 1;

  const now = deps.clock.now();
  const inserted = await tx.query<VersionRow>(
    `INSERT INTO ursitoare.model_alias_version
       (tenant_id, alias_name, version, llm_provider_id, model, snapshot,
        input_micros_per_mtok, output_micros_per_mtok, currency, retire_on, created_by, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::date, $11, $12)
     RETURNING ${VERSION_COLUMNS}`,
    [
      ctx.tenantId,
      name,
      version,
      providerId,
      model,
      snapshot,
      String(price.inputMicrosPerMtok),
      String(price.outputMicrosPerMtok),
      price.currency,
      retireOn,
      actor.id,
      now,
    ],
  );
  const versionRow = inserted.rows[0];
  if (versionRow === undefined) throw new Error("model alias version insert returned no row");

  await appendAudit(
    tx,
    ctx,
    {
      eventType: "llm.model_alias_version_added",
      actor,
      target: { kind: "model_alias", id: name },
      payload: { alias: name, version, providerId },
    },
    { clock: deps.clock },
  );

  return toVersion({ ...versionRow, region });
}

export async function moveModelAliasTx(
  tx: TenantTx,
  ctx: TenantContext,
  alias: string,
  version: number,
  actor: Actor,
  deps: { clock: Clock },
): Promise<{ alias: string; from: number; to: number }> {
  const name = checkAlias(alias);
  const target = checkVersion(version);

  await lockAlias(tx, ctx, name);

  const head = await tx.query<AliasRow>(
    `SELECT ${ALIAS_COLUMNS} FROM ursitoare.model_alias WHERE tenant_id = $1 AND alias_name = $2`,
    [ctx.tenantId, name],
  );
  const headRow = head.rows[0];
  if (headRow === undefined) {
    throw new ProfileError("MODEL_ALIAS_UNKNOWN", "model alias is unknown", { modelAlias: name });
  }

  const exists = await tx.query<{ version: number }>(
    "SELECT version FROM ursitoare.model_alias_version WHERE tenant_id = $1 AND alias_name = $2 AND version = $3",
    [ctx.tenantId, name, target],
  );
  if (exists.rows[0] === undefined) {
    throw new ProfileError("MODEL_ALIAS_UNKNOWN", "model alias version is unknown", {
      modelAlias: name,
      reason: "version",
    });
  }

  const from = headRow.current_version;
  if (from === target) {
    return { alias: name, from, to: target };
  }

  await tx.query(
    "UPDATE ursitoare.model_alias SET current_version = $3, updated_by = $4, updated_at = $5 WHERE tenant_id = $1 AND alias_name = $2",
    [ctx.tenantId, name, target, actor.id, deps.clock.now()],
  );

  await appendAudit(
    tx,
    ctx,
    {
      eventType: "llm.model_alias_moved",
      actor,
      target: { kind: "model_alias", id: name },
      payload: { alias: name, from, to: target },
    },
    { clock: deps.clock },
  );

  return { alias: name, from, to: target };
}

async function readAliases(
  tx: TenantTx,
  ctx: TenantContext,
  alias: string | null,
): Promise<ModelAliasRecord[]> {
  const heads = await tx.query<AliasRow>(
    alias === null
      ? `SELECT ${ALIAS_COLUMNS} FROM ursitoare.model_alias
          WHERE tenant_id = $1 ORDER BY alias_name COLLATE "C"`
      : `SELECT ${ALIAS_COLUMNS} FROM ursitoare.model_alias
          WHERE tenant_id = $1 AND alias_name = $2`,
    alias === null ? [ctx.tenantId] : [ctx.tenantId, alias],
  );
  if (heads.rows.length === 0) return [];

  const versions = await tx.query<VersionRow & { alias_name: string }>(
    alias === null
      ? `SELECT v.alias_name, v.version, v.llm_provider_id, p.region, v.model, v.snapshot,
                v.input_micros_per_mtok, v.output_micros_per_mtok, v.currency,
                to_char(v.retire_on, 'YYYY-MM-DD') AS retire_on, v.created_by, v.created_at
           FROM ursitoare.model_alias_version v
           JOIN ursitoare.llm_provider p
             ON p.tenant_id = v.tenant_id AND p.llm_provider_id = v.llm_provider_id
          WHERE v.tenant_id = $1 ORDER BY v.alias_name COLLATE "C", v.version`
      : `SELECT v.alias_name, v.version, v.llm_provider_id, p.region, v.model, v.snapshot,
                v.input_micros_per_mtok, v.output_micros_per_mtok, v.currency,
                to_char(v.retire_on, 'YYYY-MM-DD') AS retire_on, v.created_by, v.created_at
           FROM ursitoare.model_alias_version v
           JOIN ursitoare.llm_provider p
             ON p.tenant_id = v.tenant_id AND p.llm_provider_id = v.llm_provider_id
          WHERE v.tenant_id = $1 AND v.alias_name = $2 ORDER BY v.version`,
    alias === null ? [ctx.tenantId] : [ctx.tenantId, alias],
  );

  const byAlias = new Map<string, ModelAliasVersionRecord[]>();
  for (const row of versions.rows) {
    const list = byAlias.get(row.alias_name) ?? [];
    list.push(toVersion(row));
    byAlias.set(row.alias_name, list);
  }

  return heads.rows.map((row) => toAlias(row, byAlias.get(row.alias_name) ?? []));
}

export async function listModelAliases(
  pool: TenantPool,
  ctx: TenantContext,
): Promise<ModelAliasRecord[]> {
  return withTenantTx(pool, ctx, (tx) => readAliases(tx, ctx, null));
}

export async function getModelAlias(
  pool: TenantPool,
  ctx: TenantContext,
  alias: string,
): Promise<ModelAliasRecord | null> {
  return withTenantTx(pool, ctx, async (tx) => {
    const records = await readAliases(tx, ctx, alias);
    return records[0] ?? null;
  });
}
