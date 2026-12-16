import type { Flow } from "../../../src/authoring/index.ts";
import type { AuditEventRecord } from "../../../src/audit/index.ts";
import { listAuditEvents } from "../../../src/audit/index.ts";
import type { Clock } from "../../../src/core/index.ts";
import { fixedClock, sequentialIds } from "../../../src/core/index.ts";
import type {
  ContextPort,
  ContextRequest,
  LoadedVersion,
} from "../../../src/interpreter/index.ts";
import { createLogger } from "../../../src/observability/index.ts";
import { createPolicyEngine, defaultSrcDir } from "../../../src/pdp/index.ts";
import type { PolicySource } from "../../../src/pdp/index.ts";
import {
  addContextVersionTx,
  registerContextSourceTx,
  retireContextSourceTx,
} from "../../../src/registry/index.ts";
import type { ContextActor, ContextSourceDetail } from "../../../src/registry/index.ts";
import type { TenantContext } from "../../../src/runs/index.ts";
import type { ContextPortDeps } from "../../../src/runtimes/index.ts";
import { createContextPort } from "../../../src/runtimes/index.ts";
import { withTenantTx } from "../../../src/tenancy/index.ts";
import { withTestDatabase } from "../pg.ts";
import type { TestDatabase } from "../pg.ts";
import { seedTwoTenants } from "../tenants.ts";

export const URI_LIMITS: string = "resource://policies/ap-limits";

export const URI_REGION: string = "resource://policies/ap-region";

export const TEXT_7500: string = "AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.";

export const TEXT_9000: string = "AP-LIMIT-9000: Invoices up to 9000 EUR are auto-approved.";

export const TEXT_REGION: string =
  "AP-REGION-EU: Invoices from EU vendors are paid in EUR within 30 days.";

const AT = "2026-12-10T09:00:00Z";
const CAROL: ContextActor = { kind: "user", id: "u_carol" };
const ALICE_ID = "u_alice";

export const CTX_ONE: Flow = {
  ursitoare: "0.1",
  flow: "ctx-one",
  version: "1.0.0",
  inputs: { type: "object", properties: { text: { type: "string" } }, required: ["text"] },
  start: "ex",
  nodes: {
    ex: {
      kind: "llm.extract",
      input: { text: "${{ inputs.text }}" },
      instructions: "State the approved limit that applies to this request.",
      output_schema: {
        type: "object",
        properties: { limit: { type: "string" } },
        required: ["limit"],
      },
      context: [{ source: URI_LIMITS, tier: "approved" }],
      next: "done",
    },
    done: {
      kind: "end",
      status: "completed",
      output: { limit: "${{ nodes.ex.output.limit }}" },
    },
  },
};

export const CTX_TWO: Flow = {
  ...CTX_ONE,
  flow: "ctx-two",
  nodes: {
    ex: {
      kind: "llm.extract",
      input: { text: "${{ inputs.text }}" },
      instructions: "State the approved limit that applies to this request.",
      output_schema: {
        type: "object",
        properties: { limit: { type: "string" } },
        required: ["limit"],
      },
      context: [
        { source: URI_LIMITS, tier: "approved" },
        { source: URI_REGION, tier: "approved" },
      ],
      next: "done",
    },
    done: {
      kind: "end",
      status: "completed",
      output: { limit: "${{ nodes.ex.output.limit }}" },
    },
  },
};

export function ctxVersion(flow: Flow): LoadedVersion {
  return {
    flowId: flow.flow,
    hash: `sha256:${"c".repeat(64)}`,
    state: "validated",
    ownerTeam: "finance",
    flow,
  };
}

export interface DecisionRow {
  decisionId: string;
  action: string;
  decision: string;
  runId: string | null;
  nodeId: string | null;
  principal: string;
  resource: string;
}

export interface ContextRigOptions {
  db?: TestDatabase;
  ctx?: TenantContext;
  facts?: boolean;
  policies?: readonly PolicySource[];
  principals?: ContextPortDeps["principals"];
  clock?: Clock;
}

export interface ContextRig {
  db: TestDatabase;
  ctx: TenantContext;
  port: ContextPort;
  portWith(over: Partial<ContextPortDeps>): ContextPort;
  requestOf(over?: Partial<ContextRequest>): ContextRequest;
  decisions(runId: string): Promise<DecisionRow[]>;
  events(runId: string): Promise<AuditEventRecord[]>;
  addVersion(uri: string, text: string, at: string): Promise<void>;
  retire(uri: string): Promise<void>;
  close(): Promise<void>;
}

interface DecisionDbRow {
  decision_id: string;
  action: string;
  decision: string;
  run_id: string | null;
  node_id: string | null;
  principal: string;
  resource: string;
}

const DEFAULT_ENTRIES: ContextRequest["entries"] = [
  { source: URI_LIMITS, tier: "approved" },
];

export async function startContextRig(opts: ContextRigOptions = {}): Promise<ContextRig> {
  const db = opts.db ?? (await withTestDatabase());
  const ctx = opts.ctx ?? (await seedTwoTenants(db)).a;
  const clock = opts.clock ?? fixedClock(AT);
  const facts = new Map<string, string>();
  const sourceIds = sequentialIds(0);

  async function register(uri: string, title: string, text: string): Promise<void> {
    const detail = await withTenantTx(db.appPool, ctx, (tx) =>
      registerContextSourceTx(
        tx,
        ctx,
        { uri, title, ownerTeam: "finance", dataClass: "private", text },
        CAROL,
        { clock: fixedClock(AT), ids: sourceIds },
      ),
    );
    facts.set(uri, detail.id);
  }

  if (opts.facts !== false) {
    await register(URI_LIMITS, "AP approval limits", TEXT_7500);
    await register(URI_REGION, "AP regions", TEXT_REGION);
  }

  const engine = await createPolicyEngine({
    srcDir: defaultSrcDir(),
    tenantPolicies: opts.policies ?? [],
    clock: fixedClock(AT),
    ids: sequentialIds(1),
    logger: createLogger({ level: "silent", destination: { write(_line: string): void {} } }),
  });

  const principals: ContextPortDeps["principals"] =
    opts.principals ??
    (async (tenant, userId) => ({
      tenantId: tenant.tenantId,
      userId,
      kind: "human",
      roles: ["author"],
      teams: ["finance"],
    }));

  const baseDeps: ContextPortDeps = {
    pool: db.appPool,
    policy: engine,
    principals,
    clock,
  };

  async function addSourceVersion(uri: string, text: string, at: string): Promise<void> {
    const sourceId = facts.get(uri);
    if (sourceId === undefined) {
      throw new Error(`unknown context source ${uri}`);
    }
    await withTenantTx(db.appPool, ctx, (tx) =>
      addContextVersionTx(tx, ctx, { sourceId, text }, CAROL, {
        clock: fixedClock(at),
      }),
    );
  }

  async function retireSource(uri: string): Promise<ContextSourceDetail> {
    const sourceId = facts.get(uri);
    if (sourceId === undefined) {
      throw new Error(`unknown context source ${uri}`);
    }
    const retired = await withTenantTx(db.appPool, ctx, (tx) =>
      retireContextSourceTx(tx, ctx, { sourceId }, CAROL, { clock: fixedClock(AT) }),
    );
    return retired.detail;
  }

  let closed = false;

  return {
    db,
    ctx,
    port: createContextPort(baseDeps),
    portWith(over: Partial<ContextPortDeps>): ContextPort {
      return createContextPort({ ...baseDeps, ...over });
    },
    requestOf(over: Partial<ContextRequest> = {}): ContextRequest {
      return {
        tenant: ctx,
        runId: "r_1",
        flowId: "ctx-one",
        nodeId: "ex",
        principal: { userId: ALICE_ID, kind: "human" },
        entries: DEFAULT_ENTRIES,
        totalTokens: null,
        ...over,
      };
    },
    async decisions(runId: string): Promise<DecisionRow[]> {
      const result = await withTenantTx(db.appPool, ctx, (tx) =>
        tx.query<DecisionDbRow>(
          `SELECT decision_id, action, decision, run_id, node_id, principal, resource
           FROM ursitoare.policy_decision
           WHERE tenant_id = $1 AND run_id = $2
           ORDER BY decided_at ASC, decision_id ASC`,
          [ctx.tenantId, runId],
        ),
      );
      return result.rows.map((row) => ({
        decisionId: row.decision_id,
        action: row.action,
        decision: row.decision,
        runId: row.run_id,
        nodeId: row.node_id,
        principal: row.principal,
        resource: row.resource,
      }));
    },
    async events(runId: string): Promise<AuditEventRecord[]> {
      return listAuditEvents(db.appPool, ctx, {
        filter: { eventType: "context.assembled", targetId: runId },
        order: "asc",
        limit: 50,
      });
    },
    addVersion: addSourceVersion,
    retire: retireSource as unknown as (uri: string) => Promise<void>,
    async close(): Promise<void> {
      if (closed) return;
      closed = true;
      await db.close();
    },
  };
}
