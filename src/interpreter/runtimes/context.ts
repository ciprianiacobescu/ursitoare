import type { FlowNode, JsonValue } from "../../authoring/index.ts";
import { InterpreterError } from "../errors.ts";
import type {
  ContextEntry,
  ContextProvenance,
  ContextRequest,
  NodeServices,
  StepContext,
} from "../types.ts";

export const CONTEXT_REASONS: readonly string[] = [
  "context_stale",
  "context_unavailable",
  "context_over_budget",
  "context_fact_over_budget",
  "context_invalid",
  "context_port_missing",
];

interface ContextNode {
  context?: readonly ContextEntry[];
  context_budget?: { total_tokens: number };
}

export async function contextBlockOf(
  node: FlowNode,
  ctx: StepContext,
  services: NodeServices,
): Promise<string> {
  if (ctx.mode === "mock") return "";
  const tuned = node as unknown as ContextNode;
  const entries = tuned.context ?? [];
  if (entries.length === 0) return "";
  const port = services.context;
  if (port === undefined) {
    throw new InterpreterError(
      "INTERPRETER_LLM_FAILED",
      "context assembly failed",
      ctx.nodeId,
      { reason: "context_port_missing" },
    );
  }
  const request: ContextRequest = {
    tenant: ctx.tenant,
    runId: ctx.runId,
    flowId: ctx.flowId,
    nodeId: ctx.nodeId,
    principal: ctx.principal,
    entries,
    totalTokens: tuned.context_budget?.total_tokens ?? null,
  };
  const stored = await services.ops.runStep(`${ctx.nodeId}:context`, async () =>
    structuredClone(await port.assemble(request)) as unknown as JsonValue,
  );
  return port.render(ctx.tenant, stored as unknown as readonly ContextProvenance[]);
}
