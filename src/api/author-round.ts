import {
  AUTHOR_LIMITS,
  buildAuthorPrompt,
  capabilitiesOf,
  extractDraft,
  findingsOf,
  requestStateAfter,
  roundOutcome,
} from "../assist/index.ts";
import type { AuthorCapabilities, AuthorFinding, AuthorPromptInput, LintFinding } from "../assist/index.ts";
import { parseFlowText, validateFlowText } from "../authoring/index.ts";
import type { Catalogue, Flow, Issue, JsonValue } from "../authoring/index.ts";
import type { Clock } from "../core/index.ts";
import { listProfiles } from "../llm/index.ts";
import type {
  ActionName,
  Decision,
  EntityUid,
  PolicyEngine,
  PolicyRequest,
  PrincipalEntity,
} from "../pdp/index.ts";
import { recordDecision, userEntity } from "../pdp/index.ts";
import {
  getAuthorRound,
  getVersion,
  listBlockVersions,
  listContextSources,
  saveFlowVersion,
  validateVersion,
} from "../registry/index.ts";
import type { AuthorRequestRecord, AuthorRoundRecord } from "../registry/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool, TenantTx } from "../tenancy/index.ts";
import { lintDraft } from "./author-lint.ts";
import type { AuthorLintDeps } from "./author-lint.ts";
import type { AuthorRoundView } from "./author-routes.ts";

export interface StoredFindings {
  errors: AuthorFinding[];
  warnings: AuthorFinding[];
  lint: AuthorFinding[];
  capabilities: AuthorCapabilities | null;
  truncated: boolean;
  created: boolean;
}

export interface DraftReport {
  outcome: "clean" | "errors";
  findings: StoredFindings;
  save: ((tx: TenantTx) => Promise<string | null>) | null;
}

const BLOCK_PAGE = 201;
const SOURCE_PAGE = 200;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cut<T>(list: readonly T[]): { list: T[]; cut: boolean } {
  return { list: list.slice(0, AUTHOR_LIMITS.maxFindings), cut: list.length > AUTHOR_LIMITS.maxFindings };
}

function lintToFinding(findings: readonly LintFinding[]): AuthorFinding[] {
  return findingsOf([], findings);
}

export function emptyFindings(): StoredFindings {
  return { errors: [], warnings: [], lint: [], capabilities: null, truncated: false, created: false };
}

export function asJson(findings: StoredFindings): JsonValue {
  return findings as unknown as JsonValue;
}

export async function draftRound(
  deps: AuthorLintDeps & { clock: Clock },
  ctx: TenantContext,
  principal: PrincipalEntity,
  flowRef: { id: string; ownerTeam: string },
  catalogue: Catalogue,
  reply: string,
): Promise<DraftReport> {
  const text = extractDraft(reply);
  const validated = validateFlowText(text ?? "", "yaml", catalogue);
  const parsed = parseFlowText(text ?? "", "yaml");
  const errors: Issue[] = [...validated.errors];

  let doc: Flow | null = null;
  let saveable = false;
  if (text !== null && parsed.ok && isRecord(parsed.doc)) {
    doc = parsed.doc as unknown as Flow;
    if (parsed.doc["flow"] === flowRef.id) {
      saveable = true;
    } else {
      errors.push({
        layer: "L1",
        code: "L1_CONST",
        node: null,
        path: "/flow",
        message: `flow must be "${flowRef.id}"`,
      });
    }
  }

  let capabilities: AuthorCapabilities | null = null;
  let lint: LintFinding[] = [];
  if (doc !== null) {
    try {
      capabilities = capabilitiesOf(doc, catalogue);
    } catch {
      capabilities = null;
    }
    lint = await lintDraft(deps, ctx, principal, flowRef, doc);
  }

  const shownErrors = cut(findingsOf(errors, []));
  const shownWarnings = cut(findingsOf(validated.warnings, []));
  const shownLint = cut(lintToFinding(lint));
  const findings: StoredFindings = {
    errors: shownErrors.list,
    warnings: shownWarnings.list,
    lint: shownLint.list,
    capabilities,
    truncated: shownErrors.cut || shownWarnings.cut || shownLint.cut,
    created: false,
  };

  let save: DraftReport["save"] = null;
  if (saveable && text !== null) {
    const actor = { kind: "user" as const, userId: principal.userId };
    save = async (tx) => {
      const saved = await saveFlowVersion(
        tx,
        ctx,
        { flowId: flowRef.id, format: "yaml", text, requestedBy: principal.userId },
        actor,
        { clock: deps.clock },
      );
      findings.created = saved.created;
      const state = saved.version.state;
      if (saved.created || state === "draft" || state === "validated") {
        await validateVersion(
          tx,
          ctx,
          { flowId: flowRef.id, hash: saved.version.hash, catalogue },
          actor,
          { clock: deps.clock },
        );
      }
      return saved.version.hash;
    };
  }

  return { outcome: roundOutcome({ errors: errors.length, lint: lint.length }), findings, save };
}

export interface PromptSource {
  pool: TenantPool;
  policy: PolicyEngine;
  ctx: TenantContext;
  principal: PrincipalEntity;
  flowId: string;
  description: string;
  request: AuthorRequestRecord | null;
  baseHash: string | null;
  roundNo: number;
}

async function allowed(
  policy: PolicyEngine,
  pool: TenantPool,
  ctx: TenantContext,
  principal: PrincipalEntity,
  action: ActionName,
): Promise<boolean> {
  const user = userEntity(principal);
  const uid: EntityUid = { type: "Tenant", id: ctx.tenantId };
  const request: PolicyRequest = {
    principal: user.uid,
    action,
    resource: uid,
    context: {},
    entities: [user, { uid, attrs: { tenant: ctx.tenantId }, parents: [] }],
  };
  try {
    const decision: Decision = await policy.check(request);
    await withTenantTx(pool, ctx, (tx) => recordDecision(tx, ctx, decision, request));
    return decision.decision === "allow" && decision.errors.length === 0;
  } catch {
    return false;
  }
}

async function blocksOf(pool: TenantPool, ctx: TenantContext): Promise<Pick<AuthorPromptInput, "blocks" | "totalBlocks">> {
  const listed: AuthorPromptInput["blocks"][number][] = [];
  let total = 0;
  let after: string | undefined;
  for (;;) {
    const page = await withTenantTx(pool, ctx, (tx) =>
      listBlockVersions(tx, ctx, after === undefined ? { limit: BLOCK_PAGE } : { limit: BLOCK_PAGE, after }),
    );
    for (const block of page) {
      total += 1;
      if (listed.length < AUTHOR_LIMITS.maxBlocks) {
        listed.push({
          ref: block.ref,
          effect: block.def.effect,
          ...(block.def.description === undefined ? {} : { description: block.def.description }),
          input: block.def.input,
          output: block.def.output,
        });
      }
    }
    const last = page[page.length - 1];
    if (page.length < BLOCK_PAGE || last === undefined) break;
    after = last.ref;
  }
  return { blocks: listed, totalBlocks: total };
}

async function sourcesOf(pool: TenantPool, ctx: TenantContext): Promise<{ uri: string; title: string }[]> {
  const out: { uri: string; title: string }[] = [];
  let after: string | undefined;
  for (;;) {
    const page = await withTenantTx(pool, ctx, (tx) =>
      listContextSources(tx, ctx, after === undefined ? { limit: SOURCE_PAGE } : { limit: SOURCE_PAGE, after }),
    );
    for (const source of page) {
      if (source.state === "active") out.push({ uri: source.uri, title: source.title });
    }
    const last = page[page.length - 1];
    if (page.length < SOURCE_PAGE || last === undefined) break;
    after = last.uri;
  }
  return out;
}

function fenced(text: string): string {
  return "```yaml\n" + text + (text.endsWith("\n") ? "" : "\n") + "```";
}

async function previousOf(src: PromptSource): Promise<AuthorPromptInput["previous"]> {
  if (src.request === null) return null;
  for (let n = src.roundNo - 1; n >= 1; n -= 1) {
    const round = await withTenantTx(src.pool, src.ctx, (tx) => getAuthorRound(tx, src.ctx, src.request?.requestId ?? "", n));
    if (round === null || round.state !== "done" || round.outcome !== "errors") continue;
    const stored = storedOf(round);
    let reply = "(no usable draft)";
    if (round.versionHash !== null) {
      const hash = round.versionHash;
      const version = await withTenantTx(src.pool, src.ctx, (tx) => getVersion(tx, src.ctx, src.request?.flowId ?? "", hash));
      if (version !== null) reply = fenced(version.text);
    }
    return { reply, findings: [...stored.errors, ...stored.lint] };
  }
  return null;
}

export async function promptOf(src: PromptSource): Promise<{
  system: string;
  messages: { role: "user" | "assistant"; content: string }[];
}> {
  const mayReadRegistry = await allowed(src.policy, src.pool, src.ctx, src.principal, "read_registry");
  const mayReadContext = await allowed(src.policy, src.pool, src.ctx, src.principal, "read_context");
  const lists = mayReadRegistry
    ? await blocksOf(src.pool, src.ctx)
    : { blocks: [] as AuthorPromptInput["blocks"][number][], totalBlocks: 0 };
  const profiles = mayReadRegistry ? await listProfiles(src.pool, src.ctx) : [];
  const sources = mayReadContext ? await sourcesOf(src.pool, src.ctx) : [];
  let base: string | null = null;
  if (src.baseHash !== null) {
    const hash = src.baseHash;
    const version = await withTenantTx(src.pool, src.ctx, (tx) => getVersion(tx, src.ctx, src.flowId, hash));
    base = version === null ? null : version.text;
  }
  return buildAuthorPrompt({
    flowId: src.flowId,
    description: src.description,
    ...lists,
    roles: src.principal.roles,
    profiles: profiles.flatMap((p) => p.aliases.map((a) => `${p.name}@${a.alias}`)),
    contextSources: sources,
    base,
    previous: await previousOf(src),
  });
}

function listOf(value: unknown): AuthorFinding[] {
  return Array.isArray(value) ? (value as AuthorFinding[]) : [];
}

export function storedOf(round: AuthorRoundRecord): StoredFindings {
  const raw: unknown = round.findings;
  if (!isRecord(raw)) return emptyFindings();
  return {
    errors: listOf(raw["errors"]),
    warnings: listOf(raw["warnings"]),
    lint: listOf(raw["lint"]),
    capabilities: isRecord(raw["capabilities"]) ? (raw["capabilities"] as unknown as AuthorCapabilities) : null,
    truncated: raw["truncated"] === true,
    created: raw["created"] === true,
  };
}

export async function viewOf(
  pool: TenantPool,
  ctx: TenantContext,
  request: AuthorRequestRecord,
  round: AuthorRoundRecord,
  maxRounds: number,
): Promise<AuthorRoundView> {
  const stored = storedOf(round);
  const outcome = round.outcome ?? "abandoned";
  const { state, endReason } = requestStateAfter({ roundNo: round.roundNo, outcome });
  let draft: AuthorRoundView["draft"] = null;
  if (round.versionHash !== null) {
    const hash = round.versionHash;
    const version = await withTenantTx(pool, ctx, (tx) => getVersion(tx, ctx, request.flowId, hash));
    if (version !== null) {
      draft = {
        hash: version.hash,
        number: version.number,
        state: version.state,
        created: stored.created,
        requestedBy: version.requestedBy,
      };
    }
  }
  return {
    requestId: request.requestId,
    flowId: request.flowId,
    round: round.roundNo,
    maxRounds,
    state,
    endReason,
    outcome,
    draft,
    errors: stored.errors,
    warnings: stored.warnings,
    lint: stored.lint,
    truncated: stored.truncated,
    capabilities: stored.capabilities,
    model: round.snapshotResolved === null ? null : { alias: round.modelAlias, snapshot: round.snapshotResolved },
    usage: {
      inputTokens: round.inputTokens,
      outputTokens: round.outputTokens,
      costMicros: round.costMicros,
      currency: round.currency,
    },
    decisionId: round.decisionId,
    errorCode: round.errorCode,
  };
}
