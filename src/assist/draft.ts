// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Issue } from "../authoring/index.ts";
import type { AuthorEnd, AuthorOutcome, AuthorState } from "../registry/index.ts";
import type { LintFinding } from "./lint.ts";
import type { AuthorFinding } from "./prompt.ts";

export function extractDraft(_reply: string): string | null {
  throw new Error("not implemented");
}

export function feedbackLines(_findings: readonly AuthorFinding[]): string[] {
  throw new Error("not implemented");
}

export function findingsOf(
  _errors: readonly Issue[],
  _lint: readonly LintFinding[],
): AuthorFinding[] {
  throw new Error("not implemented");
}

export function roundOutcome(_r: { errors: number; lint: number }): "clean" | "errors" {
  throw new Error("not implemented");
}

export function requestStateAfter(_round: { roundNo: number; outcome: AuthorOutcome }): {
  state: AuthorState;
  endReason: AuthorEnd | null;
} {
  throw new Error("not implemented");
}
