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

export function lintTargets(_flow: Flow): LintTargets {
  throw new Error("not implemented");
}

export function lintFlow(_flow: Flow, _input: LintInput): LintFinding[] {
  throw new Error("not implemented");
}
