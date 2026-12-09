import type { JsonValue } from "../../authoring/index.ts";
import { pinsFor } from "../../llm/index.ts";
import type { ConfirmationReader } from "../../llm/index.ts";
import type { TenantContext, TenantPool } from "../../runs/index.ts";

// The return type is the function type of `InterpreterDeps["pinsFor"]`.
export function createPinsFor(deps: { pool: TenantPool; confirmations: ConfirmationReader }): (
  ctx: TenantContext,
  flowId: string,
  refs: readonly { nodeId: string; field: "profile" | "model_profile"; text: string }[],
) => Promise<JsonValue> {
  return async (ctx, flowId, refs) =>
    (await pinsFor(
      { pool: deps.pool, confirmations: deps.confirmations },
      ctx,
      flowId,
      refs,
    )) as unknown as JsonValue;
}
