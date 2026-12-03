// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { LlmPort } from "../../../src/interpreter/index.ts";

export interface MarkerReport {
  flow: string;
  node: string;
  path: string;
  staticTaint: readonly string[];
  problem: string | null;
}

export async function markerRun(
  _flowName: string,
  _opts?: { llm?: LlmPort },
): Promise<MarkerReport[]> {
  throw new Error("not implemented");
}

export function markerProblems(_reports: readonly MarkerReport[]): string[] {
  throw new Error("not implemented");
}
