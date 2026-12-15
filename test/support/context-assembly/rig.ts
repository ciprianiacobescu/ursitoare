// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Flow } from "../../../src/authoring/index.ts";
import type { AuditEventRecord } from "../../../src/audit/index.ts";
import type { Clock } from "../../../src/core/index.ts";
import type { ContextPort, ContextRequest, LoadedVersion } from "../../../src/interpreter/index.ts";
import type { PolicySource } from "../../../src/pdp/index.ts";
import type { TenantContext } from "../../../src/runs/index.ts";
import type { ContextPortDeps } from "../../../src/runtimes/index.ts";
import type { TestDatabase } from "../pg.ts";

export const URI_LIMITS: string = "resource://policies/ap-limits";

export const URI_REGION: string = "resource://policies/ap-region";

export const TEXT_7500: string = "AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.";

export const TEXT_9000: string = "AP-LIMIT-9000: Invoices up to 9000 EUR are auto-approved.";

export const TEXT_REGION: string =
  "AP-REGION-EU: Invoices from EU vendors are paid in EUR within 30 days.";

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

export function ctxVersion(_flow: Flow): LoadedVersion {
  throw new Error("not implemented");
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

export function startContextRig(_opts?: ContextRigOptions): Promise<ContextRig> {
  throw new Error("not implemented");
}
