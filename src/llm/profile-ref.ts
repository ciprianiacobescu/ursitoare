// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

export type ProfileRefCopy =
  | { kind: "profile_alias"; name: string; alias: string }
  | { kind: "model_profile"; name: string };

export function parseProfileRefCopy(
  _text: string,
  _field: "profile" | "model_profile",
): ProfileRefCopy | undefined {
  throw new Error("not implemented");
}

export function effectiveProfileKey(_node: { profile?: unknown; model_profile?: unknown }): string {
  throw new Error("not implemented");
}
