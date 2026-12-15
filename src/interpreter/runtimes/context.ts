// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { FlowNode } from "../../authoring/index.ts";
import type { NodeServices, StepContext } from "../types.ts";

export const CONTEXT_REASONS: readonly string[] = [
  "context_stale",
  "context_unavailable",
  "context_over_budget",
  "context_fact_over_budget",
  "context_invalid",
  "context_port_missing",
];

export function contextBlockOf(
  _node: FlowNode,
  _ctx: StepContext,
  _services: NodeServices,
): Promise<string> {
  throw new Error("not implemented");
}
