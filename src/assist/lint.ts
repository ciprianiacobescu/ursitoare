// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Flow } from "../authoring/index.ts";

export type LintCode = "LINT_NO_GRANT" | "LINT_LLM_DENIED";

export const LINT_CODES: readonly LintCode[] = Object.freeze<LintCode[]>([
  "LINT_NO_GRANT",
  "LINT_LLM_DENIED",
]);

export interface LintFinding {
  code: LintCode;
  node: string;
  path: string;
  message: string;
}

export interface LintGrant {
  id: string;
  subject: { kind: "role"; role: string } | { kind: "user"; userId: string };
  tool: string;
}

export interface LintInput {
  readonly userId: string;
  readonly roles: readonly string[];
  readonly grants: readonly LintGrant[];
  readonly aliases: ReadonlyMap<string, string | null>;
  readonly invokable: ReadonlySet<string>;
}

export interface LintTargets {
  blocks: { node: string; uses: string }[];
  llms: { node: string; field: "profile" | "model_profile" | null }[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function profileField(
  node: Record<string, unknown>,
): "profile" | "model_profile" | null {
  if (typeof node.profile === "string") return "profile";
  if (typeof node.model_profile === "string") return "model_profile";
  return null;
}

function byNodeId(a: { node: string }, b: { node: string }): number {
  return a.node < b.node ? -1 : a.node > b.node ? 1 : 0;
}

export function lintTargets(flow: Flow): LintTargets {
  const blocks: { node: string; uses: string }[] = [];
  const llms: { node: string; field: "profile" | "model_profile" | null }[] = [];

  const doc: unknown = flow;
  if (!isRecord(doc)) return { blocks, llms };
  const nodes: unknown = doc.nodes;
  if (!isRecord(nodes)) return { blocks, llms };

  for (const [id, raw] of Object.entries(nodes)) {
    if (!isRecord(raw)) continue;
    const kind = raw.kind;
    if (kind === "block") {
      if (typeof raw.uses === "string") blocks.push({ node: id, uses: raw.uses });
    } else if (
      kind === "llm.extract" ||
      kind === "llm.generate" ||
      kind === "llm.decide"
    ) {
      llms.push({ node: id, field: profileField(raw) });
    }
  }

  blocks.sort(byNodeId);
  llms.sort(byNodeId);

  return { blocks, llms };
}

export function lintFlow(_flow: Flow, _input: LintInput): LintFinding[] {
  throw new Error("not implemented");
}
