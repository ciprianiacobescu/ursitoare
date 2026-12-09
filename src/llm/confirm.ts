// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import { appendAudit } from "../audit/index.ts";
import type { AuditEventInput } from "../audit/index.ts";
import { systemClock } from "../core/index.ts";
import type { Clock } from "../core/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool, TenantTx } from "../tenancy/index.ts";
import { ProfileError } from "./profiles.ts";
import type { ConfirmationReader } from "./profiles.ts";

type Actor = { kind: "user" | "service" | "system"; id: string };

export type ConfirmKind = "model_alias" | "profile";

export interface HeldRow {
  flowId: string;
  kind: ConfirmKind;
  ref: string;
  heldVersion: number;
  diffHash: string | null;
  heldBy: string;
  heldAt: string;
}

export const AUDITED_FLOWS_MAX: number = 50;

const SYSTEM_ACTOR: Actor = { kind: "system", id: "profile-editing" };

function badValue(field: string): ProfileError {
  return new ProfileError("PROFILE_INVALID", "invalid confirmation", { field, reason: "bad_value" });
}

function checkKey(kind: unknown, ref: unknown): void {
  if (kind !== "model_alias" && kind !== "profile") throw badValue("kind");
  if (typeof ref !== "string" || ref.length < 1 || ref.length > 100) throw badValue("ref");
}

function checkVersion(version: unknown): void {
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    throw badValue("version");
  }
}

function profileHalves(ref: string): [string | null, string | null] {
  const at = ref.indexOf("@");
  if (at < 0) return [null, null];
  return [ref.slice(0, at), ref.slice(at + 1)];
}


export function createConfirmationReader(pool: TenantPool): ConfirmationReader {
  async function read(
    ctx: TenantContext,
    flowId: string,
    kind: ConfirmKind,
    ref: string,
  ): Promise<number | null> {
    const [name, alias] = profileHalves(ref);
    const params: (string | null)[] = [ctx.tenantId, flowId, ref, name, alias];
    const head =
      kind === "model_alias"
        ? `(SELECT current_version FROM ursitoare.model_alias WHERE tenant_id = $1 AND alias_name = $3)`
        : `(SELECT version FROM ursitoare.node_profile_alias WHERE tenant_id = $1 AND profile_name = $4 AND alias_name = $5)`;
    const used = kind === "model_alias" ? params.slice(0, 3) : params;
    const sql = `SELECT COALESCE(
        (SELECT held_version FROM ursitoare.llm_flow_confirmation
          WHERE tenant_id = $1 AND flow_id = $2 AND kind = '${kind}' AND ref = $3),
        ${head}) AS v`;
    return withTenantTx(pool, ctx, async (tx) => {
      const { rows } = await tx.query<{ v: number | null }>(sql, used);
      const v = rows[0]?.v;
      return v === undefined || v === null ? null : Number(v);
    });
  }
  return {
    modelVersion: (ctx, flowId, aliasName) => read(ctx, flowId, "model_alias", aliasName),
    profileVersion: (ctx, flowId, profileRef) => read(ctx, flowId, "profile", profileRef),
  };
}

export async function holdTx(
  tx: TenantTx,
  ctx: TenantContext,
  row: {
    flowId: string;
    kind: ConfirmKind;
    ref: string;
    version: number;
    diffHash: string;
    by: string;
  },
  deps: { clock: Clock },
): Promise<boolean> {
  checkKey(row.kind, row.ref);
  checkVersion(row.version);
  const inserted = await tx.query(
    `INSERT INTO ursitoare.llm_flow_confirmation
       (tenant_id, flow_id, kind, ref, held_version, diff_hash, held_by, held_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (tenant_id, flow_id, kind, ref) DO NOTHING
     RETURNING flow_id`,
    [ctx.tenantId, row.flowId, row.kind, row.ref, row.version, row.diffHash, row.by, deps.clock.now()],
  );
  if (inserted.rows.length === 0) return false;
  await appendAudit(
    tx,
    ctx,
    {
      eventType: "llm.confirmation_held",
      actor: { kind: "user", id: row.by },
      target: { kind: "flow", id: row.flowId },
      payload: { kind: row.kind, ref: row.ref, version: row.version, diffHash: row.diffHash },
    },
    { clock: deps.clock },
  );
  return true;
}

export async function confirmTx(
  tx: TenantTx,
  ctx: TenantContext,
  row: { flowId: string; kind: ConfirmKind; ref: string; diffHash: string; by: Actor },
  deps: { clock: Clock },
): Promise<{ from: number; to: number } | null> {
  checkKey(row.kind, row.ref);
  const deleted = await tx.query<{ held_version: number }>(
    `DELETE FROM ursitoare.llm_flow_confirmation
      WHERE tenant_id = $1 AND flow_id = $2 AND kind = $3 AND ref = $4
      RETURNING held_version`,
    [ctx.tenantId, row.flowId, row.kind, row.ref],
  );
  const held = deleted.rows[0];
  if (held === undefined) return null;
  const from = Number(held.held_version);
  const to = (await headVersionTx(tx, ctx, row.kind, row.ref)) ?? from;
  await appendAudit(
    tx,
    ctx,
    {
      eventType: "llm.confirmed",
      actor: row.by,
      target: { kind: "flow", id: row.flowId },
      payload: { kind: row.kind, ref: row.ref, from, to, diffHash: row.diffHash },
    },
    { clock: deps.clock },
  );
  return { from, to };
}

export async function releaseTx(
  tx: TenantTx,
  ctx: TenantContext,
  flowId: string,
  kind: ConfirmKind,
  ref: string,
  version: number,
): Promise<boolean> {
  checkKey(kind, ref);
  checkVersion(version);
  const deleted = await tx.query(
    `DELETE FROM ursitoare.llm_flow_confirmation
      WHERE tenant_id = $1 AND flow_id = $2 AND kind = $3 AND ref = $4 AND held_version = $5
      RETURNING flow_id`,
    [ctx.tenantId, flowId, kind, ref, version],
  );
  if (deleted.rows.length === 0) return false;
  await appendAudit(
    tx,
    ctx,
    {
      eventType: "llm.confirmation_released",
      actor: SYSTEM_ACTOR,
      target: { kind: "flow", id: flowId },
      payload: { kind, ref, version },
    },
    { clock: systemClock },
  );
  return true;
}

export async function heldRowsTx(
  tx: TenantTx,
  ctx: TenantContext,
  kind: ConfirmKind,
  ref: string,
): Promise<ReadonlyMap<string, number>> {
  checkKey(kind, ref);
  const { rows } = await tx.query<{ flow_id: string; held_version: number }>(
    `SELECT flow_id, held_version FROM ursitoare.llm_flow_confirmation
      WHERE tenant_id = $1 AND kind = $2 AND ref = $3 ORDER BY flow_id COLLATE "C"`,
    [ctx.tenantId, kind, ref],
  );
  return new Map(rows.map((r) => [r.flow_id, Number(r.held_version)]));
}

export async function listHeld(
  pool: TenantPool,
  ctx: TenantContext,
  flowId: string,
): Promise<HeldRow[]> {
  return withTenantTx(pool, ctx, async (tx) => {
    const { rows } = await tx.query<{
      flow_id: string;
      kind: ConfirmKind;
      ref: string;
      held_version: number;
      diff_hash: string | null;
      held_by: string;
      held_at: string;
    }>(
      `SELECT flow_id, kind, ref, held_version, diff_hash, held_by,
              to_char(held_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS held_at
         FROM ursitoare.llm_flow_confirmation
        WHERE tenant_id = $1 AND flow_id = $2
        ORDER BY kind COLLATE "C", ref COLLATE "C"`,
      [ctx.tenantId, flowId],
    );
    return rows.map((r) => ({
      flowId: r.flow_id,
      kind: r.kind,
      ref: r.ref,
      heldVersion: Number(r.held_version),
      diffHash: r.diff_hash,
      heldBy: r.held_by,
      heldAt: r.held_at,
    }));
  });
}

export async function headVersionTx(
  tx: TenantTx,
  ctx: TenantContext,
  kind: ConfirmKind,
  ref: string,
): Promise<number | null> {
  checkKey(kind, ref);
  const [name, alias] = profileHalves(ref);
  if (kind === "profile" && (name === null || alias === null)) return null;
  const { rows } =
    kind === "model_alias"
      ? await tx.query<{ v: number | null }>(
          `SELECT current_version AS v FROM ursitoare.model_alias
            WHERE tenant_id = $1 AND alias_name = $2`,
          [ctx.tenantId, ref],
        )
      : await tx.query<{ v: number | null }>(
          `SELECT version AS v FROM ursitoare.node_profile_alias
            WHERE tenant_id = $1 AND profile_name = $2 AND alias_name = $3`,
          [ctx.tenantId, name, alias],
        );
  const v = rows[0]?.v;
  return v === undefined || v === null ? null : Number(v);
}

export async function lockMovesTx(tx: TenantTx, ctx: TenantContext): Promise<void> {
  await tx.query(
    `SELECT pg_advisory_xact_lock(hashtextextended('ursitoare:llm_confirm:' || $1::text, 0))`,
    [ctx.tenantId],
  );
}

export async function recordFirstBindingTx(
  tx: TenantTx,
  ctx: TenantContext,
  row: {
    name: string;
    alias: string;
    version: number;
    flows: readonly { flowId: string; flags: readonly string[] }[];
  },
  actor: AuditEventInput["actor"],
  deps: { clock: Clock },
): Promise<void> {
  if (row.flows.length === 0) return;
  await appendAudit(
    tx,
    ctx,
    {
      eventType: "llm.first_binding",
      actor,
      target: { kind: "node_profile", id: row.name },
      payload: {
        name: row.name,
        alias: row.alias,
        version: row.version,
        flows: row.flows.slice(0, AUDITED_FLOWS_MAX).map((flow) => ({
          flowId: flow.flowId,
          flags: flow.flags,
        })),
        count: row.flows.length,
      },
    },
    { clock: deps.clock },
  );
}
