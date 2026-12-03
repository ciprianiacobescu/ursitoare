// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Clock } from "../../../src/core/index.ts";
import type { LlmCall, LlmPort } from "../../../src/interpreter/index.ts";
import type {
  LlmCallDeps,
  LlmJournal,
  LlmProviderRecord,
  LlmRequest,
} from "../../../src/llm/index.ts";
import type { PolicySource } from "../../../src/pdp/index.ts";
import type { RunStore, TenantContext } from "../../../src/runs/index.ts";
import type { LlmPortDeps } from "../../../src/runtimes/index.ts";
import type { FakeEgress } from "../fake-egress/index.ts";
import type { FakeLlm, FakeLlmOptions } from "../fake-llm/index.ts";
import { PIN } from "../llm-runtime/fixtures.ts";
import type { TestDatabase } from "../pg.ts";

const REQUEST_SCHEMA = {
  type: "object",
  properties: { vendor: { type: "string" } },
  required: ["vendor"],
};

export const T0: string = "";

export const S1: string = "";

export const CLAUDE: LlmProviderRecord = {} as unknown as LlmProviderRecord;

export const CALL: LlmCall = {
  tenant: { tenantId: "tenant_a", reviewProfile: "solo" },
  runId: "r_1",
  lineageId: "r_1",
  flowId: "rf-1-core",
  ownerTeam: "finance",
  nodeId: "extract",
  kind: "llm.extract",
  mode: "stub",
  principal: { userId: "u_carol", kind: "human" },
  stepAttempt: 1,
  schemaAttempt: 1,
  pin: PIN,
  system: "S-A",
  messages: [{ role: "user", content: "U-A" }],
  maxTokens: 256,
  temperature: 0,
  jsonSchema: REQUEST_SCHEMA,
  taint: ["untrusted"],
};

export const REQUEST: LlmRequest = {
  model: "claude-haiku",
  system: "S-A",
  messages: [{ role: "user", content: "U-A" }],
  maxTokens: 256,
  temperature: 0,
  jsonSchema: REQUEST_SCHEMA,
};

export const D_REQ: string = "4d62c7e4d42925a5816f597a15cd5dd019edbff6cd7e51257b4f5929553f0b83";

export interface PortRigOptions {
  fake?: FakeLlmOptions;
  policies?: readonly PolicySource[];
  call?: (real: LlmCallDeps) => Partial<LlmCallDeps>;
  journal?: (real: LlmJournal) => Partial<LlmJournal>;
  store?: (real: RunStore) => Partial<RunStore>;
  principals?: LlmPortDeps["principals"];
  clock?: Clock;
}

export interface PortRig {
  db: TestDatabase;
  ctx: TenantContext;
  fake: FakeLlm;
  egress: FakeEgress;
  port: LlmPort;
  deps: LlmPortDeps;
  events: string[];
  callOf(over?: Partial<LlmCall>): LlmCall;
  runOf(runId: string): Promise<void>;
  close(): Promise<void>;
}

export async function startPortRig(_opts?: PortRigOptions): Promise<PortRig> {
  throw new Error("not implemented");
}
