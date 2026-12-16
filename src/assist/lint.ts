// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Flow } from "../authoring/index.ts";
import { escapePointer } from "../authoring/index.ts";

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

export function lintFlow(flow: Flow, input: LintInput): LintFinding[] {
  const targets = lintTargets(flow);
  const findings: LintFinding[] = [];

  for (const { node, uses } of targets.blocks) {
    const covered = input.grants.some(
      (grant) =>
        grant.tool === uses &&
        ((grant.subject.kind === "role" &&
          input.roles.includes(grant.subject.role)) ||
          (grant.subject.kind === "user" &&
            grant.subject.userId === input.userId)),
    );
    if (!covered) {
      findings.push({
        code: "LINT_NO_GRANT",
        node,
        path: `/nodes/${escapePointer(node)}/uses`,
        message: `block "${uses}" has no grant for your roles or your user; ask an administrator for a grant`,
      });
    }
  }

  for (const { node, field } of targets.llms) {
    const alias = input.aliases.get(node);
    if (typeof alias === "string" && !input.invokable.has(alias)) {
      const suffix =
        field === "profile"
          ? "/profile"
          : field === "model_profile"
            ? "/model_profile"
            : "";
      findings.push({
        code: "LINT_LLM_DENIED",
        node,
        path: `/nodes/${escapePointer(node)}${suffix}`,
        message: `model alias "${alias}" is not granted to you; the node could not call a model`,
      });
    }
  }

  findings.sort((a, b) => {
    if (a.path < b.path) return -1;
    if (a.path > b.path) return 1;
    if (a.code < b.code) return -1;
    if (a.code > b.code) return 1;
    return 0;
  });

  return findings;
}
