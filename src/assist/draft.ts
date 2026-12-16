import type { Issue } from "../authoring/index.ts";
import type { AuthorEnd, AuthorOutcome, AuthorState } from "../registry/index.ts";
import { AUTHOR_LIMITS, AUTHOR_MAX_ROUNDS } from "./constants.ts";
import type { LintFinding } from "./lint.ts";
import type { AuthorFinding } from "./prompt.ts";

const MAX_DRAFT_BYTES = 1_048_576;
const FENCE = /```(?:ya?ml)?[ \t]*\r?\n([\s\S]*?)```/;

export function extractDraft(reply: string): string | null {
  const fenced = FENCE.exec(reply);
  const body = fenced?.[1] ?? reply.trim();
  if (body.trim() === "" || body.includes("\u0000")) return null;
  if (Buffer.byteLength(body, "utf8") > MAX_DRAFT_BYTES) return null;
  return body;
}

export function feedbackLines(findings: readonly AuthorFinding[]): string[] {
  const lines = findings
    .slice(0, AUTHOR_LIMITS.maxFeedback)
    .map((f) =>
      JSON.stringify({
        layer: f.layer,
        code: f.code,
        node: f.node,
        path: f.path,
        message: f.message,
      }),
    );
  const rest = findings.length - lines.length;
  if (rest > 0) lines.push(`(${rest} more not shown)`);
  return lines;
}

export function findingsOf(
  errors: readonly Issue[],
  lint: readonly LintFinding[],
): AuthorFinding[] {
  return [
    ...errors.map((e) => ({
      layer: e.layer,
      code: e.code,
      node: e.node,
      path: e.path,
      message: e.message,
    })),
    ...lint.map((l) => ({
      layer: "LINT" as const,
      code: l.code,
      node: l.node,
      path: l.path,
      message: l.message,
    })),
  ];
}

export function roundOutcome(r: { errors: number; lint: number }): "clean" | "errors" {
  return r.errors === 0 && r.lint === 0 ? "clean" : "errors";
}

export function requestStateAfter(round: { roundNo: number; outcome: AuthorOutcome }): {
  state: AuthorState;
  endReason: AuthorEnd | null;
} {
  switch (round.outcome) {
    case "clean":
      return { state: "converged", endReason: "clean" };
    case "denied":
      return { state: "ended", endReason: "denied" };
    case "provider_error":
      return { state: "ended", endReason: "provider_error" };
    default:
      return round.roundNo >= AUTHOR_MAX_ROUNDS
        ? { state: "exhausted", endReason: "cap" }
        : { state: "open", endReason: null };
  }
}
