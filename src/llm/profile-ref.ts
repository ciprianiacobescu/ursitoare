const PROFILE_ALIAS_REF = /^([a-z][a-z0-9_-]{0,63})@([a-z][a-z0-9_-]{0,31})$/;
const MODEL_PROFILE_REF = /^([a-z][a-z0-9_-]{0,63})$/;
const DEFAULT_PROFILE_KEY = "default@production";

export type ProfileRefCopy =
  | { kind: "profile_alias"; name: string; alias: string }
  | { kind: "model_profile"; name: string };

export function parseProfileRefCopy(
  text: string,
  field: "profile" | "model_profile",
): ProfileRefCopy | undefined {
  if (typeof text !== "string") {
    return undefined;
  }

  if (field === "profile") {
    const match = PROFILE_ALIAS_REF.exec(text);
    if (match === null) {
      return undefined;
    }
    return { kind: "profile_alias", name: match[1] as string, alias: match[2] as string };
  }

  const match = MODEL_PROFILE_REF.exec(text);
  if (match === null) {
    return undefined;
  }
  return { kind: "model_profile", name: match[1] as string };
}

export function effectiveProfileKey(node: { profile?: unknown; model_profile?: unknown }): string {
  if (typeof node.profile === "string") {
    const parsed = parseProfileRefCopy(node.profile, "profile");
    return parsed === undefined || parsed.kind !== "profile_alias"
      ? node.profile
      : `${parsed.name}@${parsed.alias}`;
  }

  if (typeof node.model_profile === "string") {
    const parsed = parseProfileRefCopy(node.model_profile, "model_profile");
    return parsed === undefined ? node.model_profile : `${parsed.name}@production`;
  }

  return DEFAULT_PROFILE_KEY;
}
