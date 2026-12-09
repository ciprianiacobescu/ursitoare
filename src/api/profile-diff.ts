import { createHash } from "node:crypto";

import type { AuditEventInput, KeyMaterial } from "../audit/index.ts";
import type {
  AuthorityDiff,
  AuthorityFlag,
  DiffSubject,
  FactResolvers,
  LlmNodeView,
} from "../authority/index.ts";
import { AUTHORITY_FLAG_NAMES, authorityFactsOf, diffAuthority, diffHash } from "../authority/index.ts";
import type { Catalogue, Flow } from "../authoring/index.ts";
import { effectiveProfileRef, stableStringify } from "../authoring/index.ts";
import type { Clock } from "../core/index.ts";
import type { CredentialRecord } from "../credentials/index.ts";
import { listCredentials } from "../credentials/index.ts";
import type { ConfirmKind, ConfirmationReader, PinnedProfile, ProfileRefCopy } from "../llm/index.ts";
import {
  ProfileError,
  getModelAlias,
  getProfile,
  heldRowsTx,
  holdTx,
  recordFirstBindingTx,
  releaseTx,
  resolveProfile,
} from "../llm/index.ts";
import type { FlowRecord, VersionSummary } from "../registry/index.ts";
import { getVersion, listFlows, listVersions } from "../registry/index.ts";
import type { TenantContext, TenantPool, TenantTx } from "../tenancy/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { ToolServerRecord } from "../tools/index.ts";
import { listToolServers } from "../tools/index.ts";
import { ApiError } from "./errors.ts";

export type DiffChange = Exclude<DiffSubject, { kind: "flow_versions" }>;

export interface PinView {
  modelAlias: string;
  model: string;
  providerId: string;
  region: string;
  params: { temperature?: number; max_tokens?: number };
  schemaRetries: number;
  onJournalMismatch: "fail" | "live";
}

export interface EditingApiDeps {
  pool: TenantPool | null;
  clock: Clock;
  engineKey: KeyMaterial | null;
  catalogueFor: ((ctx: TenantContext) => Promise<Catalogue>) | undefined;
}

export interface DiffDeps {
  pool: TenantPool;
  confirmations: ConfirmationReader;
  catalogueFor: (ctx: TenantContext) => Promise<Catalogue>;
}

export interface FlowDiff {
  flowId: string;
  diff: AuthorityDiff;
}

export interface AffectedFlow {
  flowId: string;
  flags: AuthorityFlag[];
  needsConfirmation: boolean;
  diffHash: string;
  firstBinding?: true;
}

export interface SettledMove {
  authorityChange: boolean;
  guardsConsequential: boolean;
  affectedFlows: AffectedFlow[];
}

type FactInput = {
  pins: ReadonlyMap<string, PinView | null>;
  servers: readonly ToolServerRecord[];
  credentials: readonly CredentialRecord[];
};

const TUNED_KINDS: ReadonlySet<string> = new Set([
  "llm.extract",
  "llm.generate",
  "llm.decide",
  "agent",
]);

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function hostOf(origin: string): string {
  try {
    return new URL(origin).host;
  } catch {
    return origin;
  }
}

export function behaviourDigest(pin: PinView): string {
  return createHash("sha256")
    .update(
      stableStringify({
        model: pin.model,
        modelAlias: pin.modelAlias,
        onJournalMismatch: pin.onJournalMismatch,
        params: pin.params,
        schemaRetries: pin.schemaRetries,
      }),
      "utf8",
    )
    .digest("hex");
}

export function factResolvers(input: {
  pins: ReadonlyMap<string, PinView | null>;
  servers: readonly {
    id: string;
    origin: string;
    tools: readonly { ref: string | null }[];
  }[];
  credentials: readonly { id: string; toolServerId: string | null }[];
}): FactResolvers {
  const serverByRef = new Map<string, { serverId: string; host: string }>();
  for (const server of input.servers) {
    const host = hostOf(server.origin);
    for (const tool of server.tools) {
      if (tool.ref !== null) serverByRef.set(tool.ref, { serverId: server.id, host });
    }
  }
  const credentialByServer = new Map<string, string>();
  for (const credential of input.credentials) {
    if (credential.toolServerId !== null) {
      credentialByServer.set(credential.toolServerId, credential.id);
    }
  }
  const pinOf = (node: LlmNodeView): PinView | null => {
    const key =
      node.profile !== null
        ? node.profile
        : node.modelProfile === null
          ? "default@production"
          : node.modelProfile.includes("@")
            ? node.modelProfile
            : `${node.modelProfile}@production`;
    return input.pins.get(key) ?? null;
  };
  return {
    egressHostsOf(toolRef: string): readonly string[] {
      const found = serverByRef.get(toolRef);
      return found === undefined ? [] : [found.host];
    },
    credentialOf(toolRef: string): string | null {
      const found = serverByRef.get(toolRef);
      return found === undefined ? null : (credentialByServer.get(found.serverId) ?? null);
    },
    residencyOf(node: LlmNodeView): { provider: string; region: string } | null {
      const pin = pinOf(node);
      return pin === null ? null : { provider: pin.providerId, region: pin.region };
    },
    behaviourOf(node: LlmNodeView): string {
      const pin = pinOf(node);
      return pin === null ? "" : behaviourDigest(pin);
    },
  };
}

async function allFlows(pool: TenantPool, ctx: TenantContext): Promise<FlowRecord[]> {
  const flows: FlowRecord[] = [];
  let after: string | undefined;
  for (;;) {
    const page = await withTenantTx(pool, ctx, (tx) =>
      listFlows(tx, ctx, { limit: 200, after, filter: { sql: "true", values: [] } }),
    );
    flows.push(...page.flows);
    if (page.next === null) return flows;
    after = page.next;
  }
}

async function allToolServers(pool: TenantPool, ctx: TenantContext): Promise<ToolServerRecord[]> {
  const servers: ToolServerRecord[] = [];
  let after: string | null = null;
  for (;;) {
    const page = await listToolServers(pool, ctx, { limit: 200, after });
    servers.push(...page);
    if (page.length < 200) return servers;
    const last = page[page.length - 1];
    if (last === undefined) return servers;
    after = last.id;
  }
}

async function nonDraftDocuments(
  pool: TenantPool,
  ctx: TenantContext,
  flowId: string,
): Promise<unknown[]> {
  const summaries: VersionSummary[] = [];
  let after: number | undefined;
  for (;;) {
    const page = await withTenantTx(pool, ctx, (tx) =>
      listVersions(tx, ctx, { flowId, limit: 200, after }),
    );
    summaries.push(...page.versions);
    if (page.next === null) break;
    after = page.next;
  }
  const documents: unknown[] = [];
  for (const summary of summaries) {
    if (summary.state === "draft") continue;
    const detail = await withTenantTx(pool, ctx, (tx) => getVersion(tx, ctx, flowId, summary.hash));
    if (detail !== null) documents.push(detail.canonical);
  }
  return documents;
}

function profileKeys(document: unknown): string[] {
  const keys = new Set<string>();
  if (document === null || typeof document !== "object" || Array.isArray(document)) return [];
  const nodes: unknown = (document as Record<string, unknown>).nodes;
  if (nodes === null || typeof nodes !== "object" || Array.isArray(nodes)) return [];
  for (const node of Object.values(nodes as Record<string, unknown>)) {
    if (node === null || typeof node !== "object" || Array.isArray(node)) continue;
    const record = node as Record<string, unknown>;
    if (typeof record.kind !== "string" || !TUNED_KINDS.has(record.kind)) continue;
    keys.add(effectiveProfileRef(record).key);
  }
  return [...keys];
}

function refOfKey(key: string): ProfileRefCopy {
  const at = key.indexOf("@");
  return at < 0
    ? { kind: "model_profile", name: key }
    : { kind: "profile_alias", name: key.slice(0, at), alias: key.slice(at + 1) };
}

function pinViewOf(pin: PinnedProfile): PinView {
  return {
    modelAlias: pin.modelAlias,
    model: pin.model,
    providerId: pin.providerId,
    region: pin.region,
    params: pin.params,
    schemaRetries: pin.schemaRetries,
    onJournalMismatch: pin.onJournalMismatch,
  };
}

async function resolvePins(
  deps: DiffDeps,
  ctx: TenantContext,
  flowId: string,
  keys: readonly string[],
  reader: ConfirmationReader,
): Promise<Map<string, PinView | null>> {
  const pins = new Map<string, PinView | null>();
  for (const key of keys) {
    try {
      const pin = await resolveProfile(
        { pool: deps.pool, confirmations: reader },
        ctx,
        refOfKey(key),
        flowId,
      );
      pins.set(key, pinViewOf(pin));
    } catch (error) {
      if (error instanceof ProfileError) pins.set(key, null);
      else throw error;
    }
  }
  return pins;
}

function afterReader(deps: DiffDeps, change: DiffChange): ConfirmationReader {
  const real = deps.confirmations;
  if (change.kind === "alias_move") {
    return {
      modelVersion: (ctx, flowId, alias) =>
        alias === change.alias
          ? Promise.resolve(change.toVersion)
          : real.modelVersion(ctx, flowId, alias),
      profileVersion: (ctx, flowId, ref) => real.profileVersion(ctx, flowId, ref),
    };
  }
  if (change.kind === "profile_version") {
    const moved = `${change.name}@${change.alias}`;
    return {
      modelVersion: (ctx, flowId, alias) => real.modelVersion(ctx, flowId, alias),
      profileVersion: (ctx, flowId, ref) =>
        ref === moved ? Promise.resolve(change.toVersion) : real.profileVersion(ctx, flowId, ref),
    };
  }
  return real;
}

function afterPins(
  before: ReadonlyMap<string, PinView | null>,
  change: DiffChange,
): Map<string, PinView | null> {
  const pins = new Map(before);
  if (change.kind === "provider_region") {
    for (const [key, pin] of pins) {
      if (pin?.providerId === change.providerId) pins.set(key, { ...pin, region: change.to });
    }
  }
  return pins;
}

function usesChange(
  keys: readonly string[],
  pins: ReadonlyMap<string, PinView | null>,
  change: DiffChange,
): boolean {
  for (const key of keys) {
    if (change.kind === "profile_version") {
      if (key === `${change.name}@${change.alias}`) return true;
    } else if (change.kind === "alias_move") {
      if (pins.get(key)?.modelAlias === change.alias) return true;
    } else if (pins.get(key)?.providerId === change.providerId) {
      return true;
    }
  }
  return false;
}

function zeroFlags(): Record<AuthorityFlag, boolean> {
  return Object.fromEntries(
    AUTHORITY_FLAG_NAMES.map((flag) => [flag, false]),
  ) as Record<AuthorityFlag, boolean>;
}

function combine(diffs: readonly AuthorityDiff[], change: DiffChange): AuthorityDiff {
  const flags = zeroFlags();
  const items = new Map<AuthorityFlag, Set<string>>();
  let widens = false;
  let needsOwnerConfirmation = false;
  for (const diff of diffs) {
    widens = widens || diff.widens;
    needsOwnerConfirmation = needsOwnerConfirmation || diff.needsOwnerConfirmation;
    for (const flag of AUTHORITY_FLAG_NAMES) {
      if (diff.flags[flag]) flags[flag] = true;
    }
    for (const detail of diff.details) {
      let collected = items.get(detail.flag);
      if (collected === undefined) {
        collected = new Set<string>();
        items.set(detail.flag, collected);
      }
      for (const item of detail.items) collected.add(item);
    }
  }
  const details = AUTHORITY_FLAG_NAMES.filter((flag) => flags[flag]).map((flag) => ({
    flag,
    items: [...(items.get(flag) ?? [])].sort(compare),
  }));
  return {
    diffHash: diffHash(change),
    flags,
    details,
    reconfirmations: [],
    widens,
    needsOwnerConfirmation,
  };
}

async function diffOfFlow(
  deps: DiffDeps,
  ctx: TenantContext,
  flowId: string,
  change: DiffChange,
  catalogue: Catalogue,
  input: FactInput,
): Promise<AuthorityDiff | null> {
  const documents = await nonDraftDocuments(deps.pool, ctx, flowId);
  if (documents.length === 0) return null;
  const keys = new Set<string>();
  for (const document of documents) {
    for (const key of profileKeys(document)) keys.add(key);
  }
  if (keys.size === 0) return null;
  const allKeys = [...keys];
  const before = await resolvePins(deps, ctx, flowId, allKeys, deps.confirmations);
  if (!usesChange(allKeys, before, change)) return null;
  const resolvedAfter = await resolvePins(deps, ctx, flowId, allKeys, afterReader(deps, change));
  const after = afterPins(resolvedAfter, change);
  const diffs = documents.map((document) =>
    diffAuthority({
      before: authorityFactsOf(document as Flow, catalogue, factResolvers({ ...input, pins: before })),
      after: authorityFactsOf(document as Flow, catalogue, factResolvers({ ...input, pins: after })),
      reconfirmations: [],
      subject: change,
    }),
  );
  return combine(diffs, change);
}

async function factInput(deps: DiffDeps, ctx: TenantContext): Promise<FactInput> {
  const servers = await allToolServers(deps.pool, ctx);
  const credentials = await listCredentials(deps.pool, ctx);
  return { pins: new Map<string, PinView | null>(), servers, credentials };
}

export async function usedBy(
  deps: DiffDeps,
  ctx: TenantContext,
  change: DiffChange,
): Promise<FlowDiff[]> {
  const catalogue = await deps.catalogueFor(ctx);
  const input = await factInput(deps, ctx);
  const result: FlowDiff[] = [];
  for (const flow of await allFlows(deps.pool, ctx)) {
    const diff = await diffOfFlow(deps, ctx, flow.flowId, change, catalogue, input);
    if (diff !== null) result.push({ flowId: flow.flowId, diff });
  }
  return result;
}

export async function diffForFlow(
  deps: DiffDeps,
  ctx: TenantContext,
  flowId: string,
  change: DiffChange,
): Promise<AuthorityDiff> {
  const catalogue = await deps.catalogueFor(ctx);
  const input = await factInput(deps, ctx);
  const diff = await diffOfFlow(deps, ctx, flowId, change, catalogue, input);
  return diff ?? combine([], change);
}

export async function settleMoveTx(
  tx: TenantTx,
  deps: DiffDeps,
  ctx: TenantContext,
  change: DiffChange,
  by: string,
  clock: Clock,
): Promise<SettledMove> {
  const settled: SettledMove = { authorityChange: false, guardsConsequential: false, affectedFlows: [] };
  if (change.kind === "provider_region" || change.fromVersion === change.toVersion) return settled;
  const kind: ConfirmKind = change.kind === "alias_move" ? "model_alias" : "profile";
  const ref = change.kind === "alias_move" ? change.alias : `${change.name}@${change.alias}`;
  const held = await heldRowsTx(tx, ctx, kind, ref);
  for (const used of await usedBy(deps, ctx, change)) {
    const flowId = used.flowId;
    const heldVersion = held.get(flowId);
    const effective = heldVersion ?? change.fromVersion;
    const judged: DiffChange = { ...change, fromVersion: effective };
    const diff = effective === change.fromVersion ? used.diff : await diffForFlow(deps, ctx, flowId, judged);
    const needs = effective !== change.toVersion && diff.needsOwnerConfirmation;
    let needsConfirmation: boolean;
    if (heldVersion === undefined) {
      needsConfirmation = needs;
      if (needs) {
        await holdTx(tx, ctx, { flowId, kind, ref, version: effective, diffHash: diff.diffHash, by }, { clock });
      }
    } else if (needs) {
      needsConfirmation = true;
    } else {
      needsConfirmation = false;
      await releaseTx(tx, ctx, flowId, kind, ref, effective);
    }
    const flags = AUTHORITY_FLAG_NAMES.filter((flag) => diff.flags[flag]);
    if (diff.flags.widens_residency) settled.authorityChange = true;
    if (diff.flags.guards_consequential) settled.guardsConsequential = true;
    settled.affectedFlows.push({ flowId, flags, needsConfirmation, diffHash: diffHash(change) });
  }
  return settled;
}

async function firstBindingPin(
  deps: DiffDeps,
  ctx: TenantContext,
  flowId: string,
  bound: { name: string; alias: string; version: number },
): Promise<PinView | null> {
  const profile = await getProfile(deps.pool, ctx, bound.name);
  const version = profile?.versions.find((entry) => entry.version === bound.version);
  if (version === undefined) return null;
  const model = await getModelAlias(deps.pool, ctx, version.modelAlias);
  if (model === null) return null;
  const held = await deps.confirmations.modelVersion(ctx, flowId, version.modelAlias);
  const modelVersion = model.versions.find((entry) => entry.version === (held ?? model.currentVersion));
  if (modelVersion === undefined) return null;
  return {
    modelAlias: version.modelAlias,
    model: modelVersion.model,
    providerId: modelVersion.providerId,
    region: modelVersion.region,
    params: version.params,
    schemaRetries: version.schemaRetries,
    onJournalMismatch: version.onJournalMismatch,
  };
}

export async function settleFirstBindingTx(
  tx: TenantTx,
  deps: DiffDeps,
  ctx: TenantContext,
  bound: { name: string; alias: string; version: number },
  actor: AuditEventInput["actor"],
  clock: Clock,
): Promise<SettledMove> {
  const settled: SettledMove = { authorityChange: false, guardsConsequential: false, affectedFlows: [] };
  const key = `${bound.name}@${bound.alias}`;
  const change: DiffChange = {
    kind: "profile_version",
    name: bound.name,
    alias: bound.alias,
    fromVersion: 0,
    toVersion: bound.version,
  };
  const catalogue = await deps.catalogueFor(ctx);
  const input = await factInput(deps, ctx);
  for (const flow of await allFlows(deps.pool, ctx)) {
    const documents = await nonDraftDocuments(deps.pool, ctx, flow.flowId);
    if (!documents.some((document) => profileKeys(document).includes(key))) continue;
    const pin = await firstBindingPin(deps, ctx, flow.flowId, bound);
    const before: FactInput = { ...input, pins: new Map<string, PinView | null>([[key, null]]) };
    const after: FactInput = { ...input, pins: new Map<string, PinView | null>([[key, pin]]) };
    const diffs = documents.map((document) =>
      diffAuthority({
        before: authorityFactsOf(document as Flow, catalogue, factResolvers(before)),
        after: authorityFactsOf(document as Flow, catalogue, factResolvers(after)),
        reconfirmations: [],
        subject: change,
      }),
    );
    const diff = combine(diffs, change);
    const flags = AUTHORITY_FLAG_NAMES.filter((flag) => diff.flags[flag]);
    if (diff.flags.widens_residency) settled.authorityChange = true;
    if (diff.flags.guards_consequential) settled.guardsConsequential = true;
    settled.affectedFlows.push({
      flowId: flow.flowId,
      flags,
      needsConfirmation: false,
      diffHash: diff.diffHash,
      firstBinding: true,
    });
  }
  await recordFirstBindingTx(
    tx,
    ctx,
    {
      name: bound.name,
      alias: bound.alias,
      version: bound.version,
      flows: settled.affectedFlows.map((entry) => ({ flowId: entry.flowId, flags: entry.flags })),
    },
    actor,
    { clock },
  );
  return settled;
}

export function editingApiError(error: unknown): unknown {
  if (!(error instanceof ProfileError)) return error;
  const details = error.details;
  switch (error.code) {
    case "PROFILE_INVALID":
      return new ApiError(400, "VALIDATION_FAILED", "Request validation failed", {
        fields: [
          {
            field: `body/${details["field"] ?? ""}`,
            message: details["reason"] ?? "bad_value",
          },
        ],
      });
    case "PROFILE_EXISTS":
      return new ApiError(409, "ALREADY_EXISTS", "Resource already exists", { ...details });
    case "PROFILE_UNKNOWN":
    case "MODEL_ALIAS_UNKNOWN":
      return new ApiError(404, "NOT_FOUND", "Resource not found", { ...details });
    case "PROVIDER_UNAVAILABLE":
      if (details["reason"] === "disabled") {
        return new ApiError(422, "OPERATION_REFUSED", "Operation is refused", {
          reason: "provider_disabled",
          providerId: details["providerId"] ?? "",
        });
      }
      return new ApiError(404, "NOT_FOUND", "Resource not found", { ...details });
  }
}
