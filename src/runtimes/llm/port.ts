// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Clock } from "../../core/index.ts";
import type { LlmCallDeps, LlmJournal } from "../../llm/index.ts";
import type { LlmPort } from "../../interpreter/index.ts";
import type { PrincipalEntity } from "../../pdp/index.ts";
import type { RunStore, TenantContext } from "../../runs/index.ts";

export interface LlmPortDeps {
  store: RunStore;
  journal: LlmJournal;
  call: LlmCallDeps;
  principals: (ctx: TenantContext, userId: string) => Promise<PrincipalEntity | null>;
  clock: Clock;
}

export function createLlmPort(_deps: LlmPortDeps): LlmPort {
  throw new Error("not implemented");
}
