// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Api } from "../admin/shared.ts";

export interface AuthorFindingRow {
  layer: "L1" | "L2" | "L3" | "H" | "LINT";
  code: string;
  node: string | null;
  path: string;
  message: string;
}

export interface AuthorRoundRow {
  requestId: string;
  flowId: string;
  round: number;
  maxRounds: number;
  state: "open" | "converged" | "exhausted" | "ended";
  endReason: "clean" | "cap" | "denied" | "provider_error" | null;
  outcome: "clean" | "errors" | "denied" | "provider_error" | "abandoned";
  draft: {
    hash: string;
    number: number;
    state: string;
    created: boolean;
    requestedBy: string | null;
  } | null;
  errors: AuthorFindingRow[];
  warnings: AuthorFindingRow[];
  lint: AuthorFindingRow[];
  truncated: boolean;
  capabilities: {
    reads_untrusted: boolean;
    reads_private: boolean;
    has_send_or_pay: boolean;
    evidence: Record<
      "reads_untrusted" | "reads_private" | "has_send_or_pay",
      { at: string; tool: string }[]
    >;
  } | null;
  decisionId: string | null;
  errorCode: string | null;
}

export interface RoundsControl {
  stopped(): boolean;
  onRound(row: AuthorRoundRow): void;
  newKey(): string;
}

export function parseRound(_raw: unknown): AuthorRoundRow | null {
  throw new Error("not implemented");
}

export function postRequest(
  _api: Api<"post">,
  _body: { flowId: string; description: string },
  _key: string,
): Promise<AuthorRoundRow> {
  throw new Error("not implemented");
}

export function postRound(
  _api: Api<"post">,
  _requestId: string,
  _key: string,
): Promise<AuthorRoundRow> {
  throw new Error("not implemented");
}

export function runRounds(
  _api: Api<"post">,
  _input: { flowId: string; description: string },
  _control: RoundsControl,
): Promise<{ rounds: AuthorRoundRow[]; error: unknown }> {
  throw new Error("not implemented");
}

export function nextStep(_row: AuthorRoundRow, _stopped: boolean): "continue" | "stop" {
  throw new Error("not implemented");
}

export function finalRound(_rounds: readonly AuthorRoundRow[]): AuthorRoundRow | null {
  throw new Error("not implemented");
}

export function roundLines(_row: AuthorRoundRow): string[] {
  throw new Error("not implemented");
}

export function endText(_row: AuthorRoundRow, _stopped: boolean): string {
  throw new Error("not implemented");
}

export function heldText(_row: AuthorRoundRow): string {
  throw new Error("not implemented");
}

export function draftPlacement(_row: AuthorRoundRow, _dirty: boolean): "none" | "load" | "hold" {
  throw new Error("not implemented");
}

export function checkDescription(
  _text: string,
): { ok: true } | { ok: false; message: string } {
  throw new Error("not implemented");
}
