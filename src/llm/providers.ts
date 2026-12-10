import { appendAudit, formatAt } from "../audit/index.ts";
import type { AuditEventInput } from "../audit/index.ts";
import type { Clock } from "../core/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool, TenantTx } from "../tenancy/index.ts";
import { validateOrigin } from "../tools/index.ts";
import { LlmError } from "./errors.ts";

export type LlmProviderKind = "anthropic" | "openai_responses" | "openai_chat" | "ollama";

export const LLM_PROVIDER_KINDS: readonly LlmProviderKind[] = [
  "anthropic",
  "openai_responses",
  "openai_chat",
  "ollama",
];

export const PLACEHOLDER_HEADER: string = "x-ursitoare-placeholder";

export const BASE_PATH_MAX: number = 128;

export interface LlmProviderRecord {
  id: string;
  kind: LlmProviderKind;
  origin: string;
  local: boolean;
  region: string;
  basePath?: string;
  state: "active" | "disabled";
  noKeyNeeded: boolean;
  registeredBy: string;
  registeredAt: string;
}

export interface LlmProviderInput {
  id: string;
  kind: LlmProviderKind;
  origin: string;
  local?: boolean;
  region: string;
  basePath?: unknown;
  noKeyNeeded?: boolean;
}

interface ProviderRow {
  llm_provider_id: string;
  kind: LlmProviderKind;
  origin: string;
  local: boolean;
  region: string;
  base_path: string | null;
  state: "active" | "disabled";
  no_key_needed: boolean;
  registered_by: string;
  registered_at: Date;
}

const PROVIDER_ID_PATTERN = /^[a-z][a-z0-9_]{0,31}$/;
const REGION_PATTERN = /^[a-z][a-z0-9-]{0,31}$/;

const PROVIDER_COLUMNS = `llm_provider_id, kind, origin, local, region, base_path, state,
  no_key_needed, registered_by, registered_at`;

function toRecord(row: ProviderRow): LlmProviderRecord {
  const record: LlmProviderRecord = {
    id: row.llm_provider_id,
    kind: row.kind,
    origin: row.origin,
    local: row.local,
    region: row.region,
    state: row.state,
    noKeyNeeded: row.no_key_needed,
    registeredBy: row.registered_by,
    registeredAt: formatAt(row.registered_at),
  };
  if (row.base_path !== null) record.basePath = row.base_path;
  return record;
}

function invalid(field: string, reason: string): LlmError {
  return new LlmError("LLM_REQUEST_INVALID", "llm provider is invalid", { field, reason });
}

function checkId(value: unknown): string {
  if (typeof value !== "string" || !PROVIDER_ID_PATTERN.test(value)) {
    throw invalid("id", "bad_value");
  }
  return value;
}

function checkKind(value: unknown): LlmProviderKind {
  if (typeof value !== "string" || !LLM_PROVIDER_KINDS.includes(value as LlmProviderKind)) {
    throw invalid("kind", "bad_value");
  }
  return value as LlmProviderKind;
}

function checkRegion(value: unknown): string {
  if (typeof value !== "string" || !REGION_PATTERN.test(value)) {
    throw invalid("region", "bad_value");
  }
  return value;
}

function checkOrigin(value: unknown, local: boolean): string {
  if (typeof value !== "string") {
    throw new LlmError("LLM_ORIGIN_REFUSED", "llm provider origin is refused", {
      reason: "not_url",
    });
  }
  const result = validateOrigin(value, { local });
  if (!result.ok) {
    throw new LlmError("LLM_ORIGIN_REFUSED", "llm provider origin is refused", {
      reason: result.reason,
    });
  }
  return result.origin;
}

export async function registerLlmProviderTx(
  tx: TenantTx,
  ctx: TenantContext,
  input: LlmProviderInput,
  actor: AuditEventInput["actor"],
  deps: { clock: Clock },
): Promise<LlmProviderRecord> {
  const id = checkId(input.id);
  const kind = checkKind(input.kind);
  const region = checkRegion(input.region);
  const local = input.local === true;
  const origin = checkOrigin(input.origin, local);
  const noKeyNeeded = input.noKeyNeeded === true;
  if (noKeyNeeded && kind !== "ollama") {
    throw invalid("noKeyNeeded", "no_key_needs_ollama");
  }
  const basePathInput = input.basePath;
  let basePath: string | undefined;
  if (basePathInput !== undefined) {
    if (!isValidBasePath(basePathInput)) {
      throw invalid("basePath", "bad_value");
    }
    basePath = basePathInput;
  }

  const now = deps.clock.now();
  let row: ProviderRow | undefined;
  try {
    const inserted = await tx.query<ProviderRow>(
      `INSERT INTO ursitoare.llm_provider
         (tenant_id, llm_provider_id, kind, origin, local, region, state, no_key_needed,
          registered_by, registered_at, base_path)
       VALUES ($1, $2, $3, $4, $5, $6, 'active', $7, $8, $9, $10)
       RETURNING ${PROVIDER_COLUMNS}`,
      [ctx.tenantId, id, kind, origin, local, region, noKeyNeeded, actor.id, now, basePath ?? null],
    );
    row = inserted.rows[0];
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error) {
      if ((error as { code?: unknown }).code === "23505") {
        throw new LlmError("LLM_PROVIDER_EXISTS", "llm provider already exists", { id });
      }
    }
    throw error;
  }
  if (row === undefined) throw new Error("llm provider insert returned no row");

  await appendAudit(
    tx,
    ctx,
    {
      eventType: "llm_provider.registered",
      actor,
      target: { kind: "llm_provider", id },
      payload:
        basePath === undefined
          ? { kind, origin, region, local }
          : { kind, origin, region, local, basePath },
    },
    { clock: deps.clock },
  );

  return toRecord(row);
}

export async function registerLlmProvider(
  pool: TenantPool,
  ctx: TenantContext,
  input: LlmProviderInput,
  actor: AuditEventInput["actor"],
  deps: { clock: Clock },
): Promise<LlmProviderRecord> {
  return withTenantTx(pool, ctx, (tx) => registerLlmProviderTx(tx, ctx, input, actor, deps));
}

export async function listLlmProviders(
  pool: TenantPool,
  ctx: TenantContext,
): Promise<LlmProviderRecord[]> {
  return withTenantTx(pool, ctx, async (tx) => {
    const { rows } = await tx.query<ProviderRow>(
      `SELECT ${PROVIDER_COLUMNS} FROM ursitoare.llm_provider
       WHERE tenant_id = $1
       ORDER BY llm_provider_id COLLATE "C"`,
      [ctx.tenantId],
    );
    return rows.map(toRecord);
  });
}

export async function getLlmProvider(
  pool: TenantPool,
  ctx: TenantContext,
  id: string,
): Promise<LlmProviderRecord | null> {
  return withTenantTx(pool, ctx, async (tx) => {
    const { rows } = await tx.query<ProviderRow>(
      `SELECT ${PROVIDER_COLUMNS} FROM ursitoare.llm_provider
       WHERE tenant_id = $1 AND llm_provider_id = $2`,
      [ctx.tenantId, id],
    );
    const row = rows[0];
    return row === undefined ? null : toRecord(row);
  });
}

const BASE_PATH_PATTERN = /^(\/[A-Za-z0-9._~-]+)+$/;
const DOT_SEGMENT = /(^|\/)\.\.?(\/|$)/;

export function isValidBasePath(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= BASE_PATH_MAX &&
    BASE_PATH_PATTERN.test(value) &&
    !DOT_SEGMENT.test(value)
  );
}
