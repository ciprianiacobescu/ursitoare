import { createHash } from "node:crypto";

import { appendAudit, appendAuditCommitted, formatAt } from "../audit/index.ts";
import { systemClock, systemIds } from "../core/index.ts";
import type { Clock, IdSource } from "../core/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool, TenantTx } from "../tenancy/index.ts";

export type ContextSourceErrorCode =
  | "CONTEXT_INVALID"
  | "CONTEXT_EXISTS"
  | "CONTEXT_NOT_FOUND"
  | "CONTEXT_RETIRED"
  | "CONTEXT_LIMIT"
  | "CONTEXT_UNCHANGED";

export class ContextSourceError extends Error {
  readonly code: ContextSourceErrorCode;
  readonly details: Readonly<Record<string, string | number>>;

  constructor(
    code: ContextSourceErrorCode,
    message: string,
    details?: Record<string, string | number>,
  ) {
    super(message);
    this.name = "ContextSourceError";
    this.code = code;
    this.details = details ?? {};
  }
}

export const CONTEXT_LIMITS: Readonly<{
  maxSources: number;
  maxVersions: number;
  maxTextBytes: number;
}> = Object.freeze({ maxSources: 500, maxVersions: 100, maxTextBytes: 32768 });

export type ContextActor = { kind: "user" | "service" | "system"; id: string };

export interface ContextSourceView {
  id: string;
  uri: string;
  title: string;
  ownerTeam: string;
  dataClass: "public" | "private";
  tier: "approved";
  state: "active" | "retired";
  currentVersion: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContextVersionView {
  version: number;
  digest: string;
  tokens: number;
  retired: boolean;
  createdBy: string;
  createdAt: string;
  text: string;
}

export interface ContextSourceDetail extends ContextSourceView {
  digest: string;
  tokens: number;
  versions: ContextVersionView[];
}

export interface ContextHead {
  uri: string;
  dataClass: "public" | "private";
  retired: boolean;
}

export interface ContextFact {
  sourceId: string;
  uri: string;
  version: number;
  text: string;
  digest: string;
  tokens: number;
  dataClass: "public" | "private";
  retired: boolean;
  versionCreatedAt: string;
}

export interface ContextVersionFact {
  uri: string;
  version: number;
  text: string;
  digest: string;
  tokens: number;
}

export interface ContextAssemblyEntry {
  uri: string;
  version: number;
  digest: string;
  estimate: number;
  status: "included" | "absent";
}

export function estimateTokens(text: string): number {
  return Math.ceil(Buffer.byteLength(text, "utf8") / 4);
}

export function digestOfText(text: string): string {
  return `sha256:${createHash("sha256").update(text, "utf8").digest("hex")}`;
}

const SOURCE_ID_PATTERN = /^ctx_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const URI_PATTERN = /^resource:\/\/[A-Za-z0-9._~/-]{1,200}$/;
const OWNER_TEAM_PATTERN = /^[a-z][a-z0-9_-]{0,63}$/;
const DELIMITER_OPEN = "<approved_facts>";
const DELIMITER_CLOSE = "</approved_facts>";

function invalid(field: string, reason: string): ContextSourceError {
  return new ContextSourceError("CONTEXT_INVALID", "context source input is invalid", {
    field,
    reason,
  });
}

function hasControlCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function requireUri(value: unknown): string {
  if (typeof value !== "string" || !URI_PATTERN.test(value)) {
    throw invalid("uri", "bad_value");
  }
  return value;
}

function requireTitle(value: unknown): string {
  if (typeof value !== "string") {
    throw invalid("title", "bad_value");
  }
  if ([...value].length === 0) {
    throw invalid("title", "empty");
  }
  if ([...value].length > 120) {
    throw invalid("title", "too_long");
  }
  if (!value.isWellFormed() || hasControlCharacter(value)) {
    throw invalid("title", "bad_value");
  }
  return value;
}

function requireOwnerTeam(value: unknown): string {
  if (typeof value !== "string" || !OWNER_TEAM_PATTERN.test(value)) {
    throw invalid("ownerTeam", "bad_value");
  }
  return value;
}

function requireDataClass(value: unknown): "public" | "private" {
  if (value === undefined) return "private";
  if (value !== "public" && value !== "private") {
    throw invalid("dataClass", "bad_value");
  }
  return value;
}

function requireText(value: unknown): string {
  if (typeof value !== "string") {
    throw invalid("text", "bad_value");
  }
  if (value.length === 0) {
    throw invalid("text", "empty");
  }
  if (Buffer.byteLength(value, "utf8") > CONTEXT_LIMITS.maxTextBytes) {
    throw invalid("text", "too_long");
  }
  if (value.includes("\u0000")) {
    throw invalid("text", "nul");
  }
  if (!value.isWellFormed()) {
    throw invalid("text", "surrogate");
  }
  if (value.includes(DELIMITER_OPEN) || value.includes(DELIMITER_CLOSE)) {
    throw invalid("text", "delimiter");
  }
  return value;
}

function requireSourceId(value: unknown): string {
  if (typeof value !== "string" || !SOURCE_ID_PATTERN.test(value)) {
    throw invalid("sourceId", "bad_value");
  }
  return value;
}

interface SourceRow {
  source_id: string;
  uri: string;
  title: string;
  owner_team: string;
  data_class: "public" | "private";
  tier: string;
  created_by: string;
  created_at: Date;
}

interface VersionRow {
  version: number;
  text: string;
  digest: string;
  tokens: number;
  retired: boolean;
  created_by: string;
  created_at: Date;
}

async function lockTenant(tx: TenantTx, ctx: TenantContext): Promise<void> {
  await tx.query(
    "SELECT pg_advisory_xact_lock(hashtextextended('ursitoare:context_source:' || $1::text, 0))",
    [ctx.tenantId],
  );
}

async function loadDetail(
  tx: TenantTx,
  ctx: TenantContext,
  sourceId: string,
): Promise<ContextSourceDetail | null> {
  const sourceResult = await tx.query<SourceRow>(
    `SELECT source_id, uri, title, owner_team, data_class, tier, created_by, created_at
     FROM ursitoare.context_source WHERE tenant_id = $1 AND source_id = $2`,
    [ctx.tenantId, sourceId],
  );
  const source = sourceResult.rows[0];
  if (source === undefined) return null;
  const versionResult = await tx.query<VersionRow>(
    `SELECT version, text, digest, tokens, retired, created_by, created_at
     FROM ursitoare.context_source_version
     WHERE tenant_id = $1 AND source_id = $2 ORDER BY version ASC`,
    [ctx.tenantId, sourceId],
  );
  const versions = versionResult.rows.map((row) => ({
    version: row.version,
    digest: row.digest,
    tokens: row.tokens,
    retired: row.retired,
    createdBy: row.created_by,
    createdAt: formatAt(row.created_at),
    text: row.text,
  }));
  const head = versions[versions.length - 1];
  if (head === undefined) return null;
  return {
    id: source.source_id,
    uri: source.uri,
    title: source.title,
    ownerTeam: source.owner_team,
    dataClass: source.data_class,
    tier: "approved",
    state: head.retired ? "retired" : "active",
    currentVersion: head.version,
    createdBy: source.created_by,
    createdAt: formatAt(source.created_at),
    updatedAt: head.createdAt,
    digest: head.digest,
    tokens: head.tokens,
    versions,
  };
}

export async function registerContextSourceTx(
  tx: TenantTx,
  ctx: TenantContext,
  input: {
    uri: string;
    title: string;
    ownerTeam: string;
    dataClass?: "public" | "private";
    text: string;
  },
  actor: ContextActor,
  opts?: { clock?: Clock; ids?: IdSource },
): Promise<ContextSourceDetail> {
  const uri = requireUri(input.uri);
  const title = requireTitle(input.title);
  const ownerTeam = requireOwnerTeam(input.ownerTeam);
  const dataClass = requireDataClass(input.dataClass);
  const text = requireText(input.text);
  const clock = opts?.clock ?? systemClock;
  const ids = opts?.ids ?? systemIds;
  const now = clock.now();
  const sourceId = ids.next("ctx");
  const digest = digestOfText(text);
  const tokens = estimateTokens(text);
  await lockTenant(tx, ctx);

  const existing = await tx.query<{ source_id: string }>(
    `SELECT source_id FROM ursitoare.context_source WHERE tenant_id = $1 AND uri = $2`,
    [ctx.tenantId, uri],
  );
  if (existing.rows[0] !== undefined) {
    throw new ContextSourceError("CONTEXT_EXISTS", "context source already exists", { uri });
  }

  const activeResult = await tx.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM (
       SELECT DISTINCT ON (s.source_id) v.retired
       FROM ursitoare.context_source s
       JOIN ursitoare.context_source_version v
         ON v.tenant_id = s.tenant_id AND v.source_id = s.source_id
       WHERE s.tenant_id = $1
       ORDER BY s.source_id, v.version DESC
     ) heads WHERE heads.retired = false`,
    [ctx.tenantId],
  );
  const active = activeResult.rows[0]?.n ?? 0;
  if (active >= CONTEXT_LIMITS.maxSources) {
    throw new ContextSourceError("CONTEXT_LIMIT", "context source limit reached", {
      reason: "limit",
    });
  }

  await tx.query(
    `INSERT INTO ursitoare.context_source
       (tenant_id, source_id, uri, title, owner_team, data_class, tier, created_by, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, 'approved', $7, $8)`,
    [ctx.tenantId, sourceId, uri, title, ownerTeam, dataClass, actor.id, now],
  );
  await tx.query(
    `INSERT INTO ursitoare.context_source_version
       (tenant_id, source_id, version, text, digest, tokens, retired, created_by, created_at)
     VALUES ($1, $2, 1, $3, $4, $5, false, $6, $7)`,
    [ctx.tenantId, sourceId, text, digest, tokens, actor.id, now],
  );
  await appendAudit(
    tx,
    ctx,
    {
      eventType: "context.source_registered",
      actor,
      target: { kind: "context_source", id: sourceId },
      payload: { uri, version: 1, digest, estimate: tokens, dataClass, ownerTeam },
    },
    { clock },
  );
  const detail = await loadDetail(tx, ctx, sourceId);
  if (detail === null) {
    throw new ContextSourceError("CONTEXT_NOT_FOUND", "context source not found");
  }
  return detail;
}

export async function addContextVersionTx(
  tx: TenantTx,
  ctx: TenantContext,
  input: { sourceId: string; text: string },
  actor: ContextActor,
  opts?: { clock?: Clock },
): Promise<ContextSourceDetail> {
  const sourceId = requireSourceId(input.sourceId);
  const text = requireText(input.text);
  const clock = opts?.clock ?? systemClock;
  const now = clock.now();
  await lockTenant(tx, ctx);

  const sourceResult = await tx.query<{ uri: string }>(
    `SELECT uri FROM ursitoare.context_source WHERE tenant_id = $1 AND source_id = $2`,
    [ctx.tenantId, sourceId],
  );
  const source = sourceResult.rows[0];
  if (source === undefined) {
    throw new ContextSourceError("CONTEXT_NOT_FOUND", "context source not found");
  }
  const headResult = await tx.query<{ version: number; digest: string; retired: boolean }>(
    `SELECT version, digest, retired FROM ursitoare.context_source_version
     WHERE tenant_id = $1 AND source_id = $2 ORDER BY version DESC LIMIT 1`,
    [ctx.tenantId, sourceId],
  );
  const head = headResult.rows[0];
  if (head === undefined) {
    throw new ContextSourceError("CONTEXT_NOT_FOUND", "context source not found");
  }
  if (head.retired) {
    throw new ContextSourceError("CONTEXT_RETIRED", "context source is retired");
  }
  if (head.version >= CONTEXT_LIMITS.maxVersions) {
    throw new ContextSourceError("CONTEXT_LIMIT", "context source version limit reached", {
      reason: "versions",
    });
  }
  const digest = digestOfText(text);
  if (digest === head.digest) {
    throw new ContextSourceError("CONTEXT_UNCHANGED", "context source text is unchanged", {
      reason: "unchanged",
    });
  }
  const tokens = estimateTokens(text);
  const version = head.version + 1;
  await tx.query(
    `INSERT INTO ursitoare.context_source_version
       (tenant_id, source_id, version, text, digest, tokens, retired, created_by, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, false, $7, $8)`,
    [ctx.tenantId, sourceId, version, text, digest, tokens, actor.id, now],
  );
  await appendAudit(
    tx,
    ctx,
    {
      eventType: "context.version_added",
      actor,
      target: { kind: "context_source", id: sourceId },
      payload: { uri: source.uri, version, digest, estimate: tokens },
    },
    { clock },
  );
  const detail = await loadDetail(tx, ctx, sourceId);
  if (detail === null) {
    throw new ContextSourceError("CONTEXT_NOT_FOUND", "context source not found");
  }
  return detail;
}

export async function retireContextSourceTx(
  tx: TenantTx,
  ctx: TenantContext,
  input: { sourceId: string },
  actor: ContextActor,
  opts?: { clock?: Clock },
): Promise<{ detail: ContextSourceDetail; changed: boolean }> {
  const sourceId = requireSourceId(input.sourceId);
  const clock = opts?.clock ?? systemClock;
  const now = clock.now();
  await lockTenant(tx, ctx);

  const sourceResult = await tx.query<{ uri: string }>(
    `SELECT uri FROM ursitoare.context_source WHERE tenant_id = $1 AND source_id = $2`,
    [ctx.tenantId, sourceId],
  );
  const source = sourceResult.rows[0];
  if (source === undefined) {
    throw new ContextSourceError("CONTEXT_NOT_FOUND", "context source not found");
  }
  const headResult = await tx.query<{
    version: number;
    text: string;
    digest: string;
    tokens: number;
    retired: boolean;
  }>(
    `SELECT version, text, digest, tokens, retired FROM ursitoare.context_source_version
     WHERE tenant_id = $1 AND source_id = $2 ORDER BY version DESC LIMIT 1`,
    [ctx.tenantId, sourceId],
  );
  const head = headResult.rows[0];
  if (head === undefined) {
    throw new ContextSourceError("CONTEXT_NOT_FOUND", "context source not found");
  }
  if (head.retired) {
    const detail = await loadDetail(tx, ctx, sourceId);
    if (detail === null) {
      throw new ContextSourceError("CONTEXT_NOT_FOUND", "context source not found");
    }
    return { detail, changed: false };
  }
  const version = head.version + 1;
  await tx.query(
    `INSERT INTO ursitoare.context_source_version
       (tenant_id, source_id, version, text, digest, tokens, retired, created_by, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, true, $7, $8)`,
    [ctx.tenantId, sourceId, version, head.text, head.digest, head.tokens, actor.id, now],
  );
  await appendAudit(
    tx,
    ctx,
    {
      eventType: "context.source_retired",
      actor,
      target: { kind: "context_source", id: sourceId },
      payload: { uri: source.uri, version, digest: head.digest },
    },
    { clock },
  );
  const detail = await loadDetail(tx, ctx, sourceId);
  if (detail === null) {
    throw new ContextSourceError("CONTEXT_NOT_FOUND", "context source not found");
  }
  return { detail, changed: true };
}

interface ViewRow {
  source_id: string;
  uri: string;
  title: string;
  owner_team: string;
  data_class: "public" | "private";
  current_version: number;
  retired: boolean;
  created_by: string;
  created_at: Date;
  updated_at: Date;
}

function viewOf(row: ViewRow): ContextSourceView {
  return {
    id: row.source_id,
    uri: row.uri,
    title: row.title,
    ownerTeam: row.owner_team,
    dataClass: row.data_class,
    tier: "approved",
    state: row.retired ? "retired" : "active",
    currentVersion: row.current_version,
    createdBy: row.created_by,
    createdAt: formatAt(row.created_at),
    updatedAt: formatAt(row.updated_at),
  };
}

export async function listContextSources(
  tx: TenantTx,
  ctx: TenantContext,
  page: { limit: number; after?: string | undefined },
): Promise<ContextSourceView[]> {
  const after = page.after ?? null;
  const result = await tx.query<ViewRow>(
    `SELECT s.source_id, s.uri, s.title, s.owner_team, s.data_class, s.created_by,
            s.created_at, v.version AS current_version, v.retired, v.created_at AS updated_at
     FROM ursitoare.context_source s
     JOIN LATERAL (
       SELECT version, retired, created_at FROM ursitoare.context_source_version
       WHERE tenant_id = s.tenant_id AND source_id = s.source_id
       ORDER BY version DESC LIMIT 1
     ) v ON true
     WHERE s.tenant_id = $1
       AND ($2::text IS NULL OR s.uri COLLATE "C" > $2)
     ORDER BY s.uri COLLATE "C"
     LIMIT $3`,
    [ctx.tenantId, after, page.limit],
  );
  return result.rows.map(viewOf);
}

export async function getContextSource(
  tx: TenantTx,
  ctx: TenantContext,
  sourceId: string,
): Promise<ContextSourceDetail | null> {
  return loadDetail(tx, ctx, sourceId);
}

interface HeadRow {
  uri: string;
  data_class: "public" | "private";
  retired: boolean;
}

export async function headsOfContextSources(
  tx: TenantTx,
  ctx: TenantContext,
): Promise<ContextHead[]> {
  const result = await tx.query<HeadRow>(
    `SELECT s.uri, s.data_class, v.retired
     FROM ursitoare.context_source s
     JOIN LATERAL (
       SELECT retired FROM ursitoare.context_source_version
       WHERE tenant_id = s.tenant_id AND source_id = s.source_id
       ORDER BY version DESC LIMIT 1
     ) v ON true
     WHERE s.tenant_id = $1
     ORDER BY s.uri COLLATE "C"`,
    [ctx.tenantId],
  );
  return result.rows.map((row) => ({
    uri: row.uri,
    dataClass: row.data_class,
    retired: row.retired,
  }));
}

interface FactRow {
  source_id: string;
  uri: string;
  version: number;
  text: string;
  digest: string;
  tokens: number;
  data_class: "public" | "private";
  retired: boolean;
  created_at: Date;
}

export async function readContextFacts(
  pool: TenantPool,
  ctx: TenantContext,
  uris: readonly string[],
): Promise<Map<string, ContextFact>> {
  if (uris.length === 0) return new Map();
  return withTenantTx(pool, ctx, async (tx) => {
    const result = await tx.query<FactRow>(
      `SELECT s.source_id, s.uri, v.version, v.text, v.digest, v.tokens,
              s.data_class, v.retired, v.created_at
       FROM ursitoare.context_source s
       JOIN LATERAL (
         SELECT version, text, digest, tokens, retired, created_at
         FROM ursitoare.context_source_version
         WHERE tenant_id = s.tenant_id AND source_id = s.source_id
         ORDER BY version DESC LIMIT 1
       ) v ON true
       WHERE s.tenant_id = $1 AND s.uri = ANY($2::text[])`,
      [ctx.tenantId, [...uris]],
    );
    const facts = new Map<string, ContextFact>();
    for (const row of result.rows) {
      facts.set(row.uri, {
        sourceId: row.source_id,
        uri: row.uri,
        version: row.version,
        text: row.text,
        digest: row.digest,
        tokens: row.tokens,
        dataClass: row.data_class,
        retired: row.retired,
        versionCreatedAt: formatAt(row.created_at),
      });
    }
    return facts;
  });
}

interface VersionFactRow {
  uri: string;
  version: number;
  text: string;
  digest: string;
  tokens: number;
}

export async function readContextVersions(
  pool: TenantPool,
  ctx: TenantContext,
  refs: readonly { uri: string; version: number }[],
): Promise<Map<string, ContextVersionFact>> {
  if (refs.length === 0) return new Map();
  return withTenantTx(pool, ctx, async (tx) => {
    const result = await tx.query<VersionFactRow>(
      `SELECT s.uri, v.version, v.text, v.digest, v.tokens
       FROM unnest($2::text[], $3::int[]) AS ref(uri, version)
       JOIN ursitoare.context_source s
         ON s.tenant_id = $1 AND s.uri = ref.uri
       JOIN ursitoare.context_source_version v
         ON v.tenant_id = $1 AND v.source_id = s.source_id AND v.version = ref.version`,
      [ctx.tenantId, refs.map((ref) => ref.uri), refs.map((ref) => ref.version)],
    );
    const versions = new Map<string, ContextVersionFact>();
    for (const row of result.rows) {
      versions.set(`${row.uri}@${row.version}`, {
        uri: row.uri,
        version: row.version,
        text: row.text,
        digest: row.digest,
        tokens: row.tokens,
      });
    }
    return versions;
  });
}

export async function recordContextAssembly(
  pool: TenantPool,
  ctx: TenantContext,
  input: {
    runId: string;
    nodeId: string;
    actor: ContextActor;
    entries: readonly ContextAssemblyEntry[];
  },
): Promise<void> {
  if (input.entries.length === 0) return;
  await appendAuditCommitted(pool, ctx, {
    eventType: "context.assembled",
    actor: input.actor,
    target: { kind: "run", id: input.runId },
    payload: {
      nodeId: input.nodeId,
      entries: input.entries.map((entry) => ({
        uri: entry.uri,
        version: entry.version,
        digest: entry.digest,
        estimate: entry.estimate,
        status: entry.status,
      })),
    },
  });
}
