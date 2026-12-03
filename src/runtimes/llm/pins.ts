// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { JsonValue } from "../../authoring/index.ts";
import type { ConfirmationReader } from "../../llm/index.ts";
import type { TenantContext, TenantPool } from "../../runs/index.ts";

// The return type is the function type of `InterpreterDeps["pinsFor"]`, a member that add-llm-node-runtimes adds.
export function createPinsFor(_deps: {
  pool: TenantPool;
  confirmations: ConfirmationReader;
}): (
  ctx: TenantContext,
  flowId: string,
  refs: readonly { nodeId: string; field: "profile" | "model_profile"; text: string }[],
) => Promise<JsonValue> {
  throw new Error("not implemented");
}
