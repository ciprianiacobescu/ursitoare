// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Api } from "../admin/shared.ts";

export interface ConfirmationView {
  kind: "model_alias" | "profile";
  ref: string;
  heldVersion: number;
  headVersion: number;
  flags: string[];
  heldBy: string;
  heldAt: string;
}

export function parseConfirmation(_raw: unknown): ConfirmationView | null {
  throw new Error("not implemented");
}

export function confirmBody(_c: ConfirmationView): {
  kind: "model_alias" | "profile";
  ref: string;
  to: number;
} {
  throw new Error("not implemented");
}

export function confirmRows(
  _list: readonly ConfirmationView[],
): Record<"change" | "held" | "now" | "flags" | "heldBy", string>[] {
  throw new Error("not implemented");
}

export function confirmDialogText(
  _flowId: string,
  _c: ConfirmationView,
): { title: string; description: string; action: string } {
  throw new Error("not implemented");
}

export async function loadFlowIds(
  _api: Api<"get">,
  _signal?: AbortSignal,
): Promise<readonly string[]> {
  throw new Error("not implemented");
}

export async function loadConfirmations(
  _api: Api<"get">,
  _flowId: string,
  _signal?: AbortSignal,
): Promise<readonly ConfirmationView[]> {
  throw new Error("not implemented");
}

export async function confirmChange(
  _api: Api<"post">,
  _flowId: string,
  _c: ConfirmationView,
  _key: string,
): Promise<{ kind: "model_alias" | "profile"; ref: string; from: number; to: number }> {
  throw new Error("not implemented");
}
