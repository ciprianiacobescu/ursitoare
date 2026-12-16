// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Effect, JsonSchema } from "./types.ts";

export interface BlockDef {
  effect: Effect;
  description?: string;
  input: JsonSchema;
  output: JsonSchema;
  untrusted_fields?: string[];
  data_class?: "public" | "private";
  untrusted_result?: boolean;
  unsafe_to_retry?: boolean;
}

export interface ModelProfileDef {
  ref: string;
}

export interface RoleDef {
  name: string;
}

export interface DelegateTargetDef {
  effect: Effect;
  untrusted_result: boolean;
}

export interface FlowSignature {
  input: JsonSchema;
  output: JsonSchema;
}

export interface Catalogue {
  block(ref: string): BlockDef | undefined;
  modelProfile(ref: string): ModelProfileDef | undefined;
  role(name: string): RoleDef | undefined;
  delegateTarget(target: string, workflow: string): DelegateTargetDef | undefined;
  flow(ref: string, major: number): FlowSignature | undefined;
  /** The workflows a delegate target offers, `undefined` when the target does not exist. */
  delegateWorkflows?(target: string): readonly string[] | undefined;
  /** A registered context source, `undefined` when the uri is not registered or is retired. */
  contextSource?(uri: string): ContextSourceDef | undefined;
}

export const emptyCatalogue: Catalogue = Object.freeze({
  block(_ref: string): BlockDef | undefined {
    return undefined;
  },
  modelProfile(_ref: string): ModelProfileDef | undefined {
    return undefined;
  },
  role(_name: string): RoleDef | undefined {
    return undefined;
  },
  delegateTarget(_target: string, _workflow: string): DelegateTargetDef | undefined {
    return undefined;
  },
  flow(_ref: string, _major: number): FlowSignature | undefined {
    return undefined;
  },
});

const VERSIONED_REF = /^([a-z][a-z0-9._-]*)@(0|[1-9][0-9]{0,8})$/;

export function parseVersionedRef(ref: string): { name: string; major: number } | undefined {
  const match = VERSIONED_REF.exec(ref);
  if (match === null) {
    return undefined;
  }
  return { name: match[1] as string, major: Number(match[2]) };
}

export type ProfileRef =
  | { kind: "profile_alias"; name: string; alias: string }
  | { kind: "model_profile"; name: string };

const PROFILE_ALIAS_REF = /^([a-z][a-z0-9_-]{0,63})@([a-z][a-z0-9_-]{0,31})$/;
const MODEL_PROFILE_REF = /^([a-z][a-z0-9_-]{0,63})$/;
const DEFAULT_PROFILE_KEY = "default@production";

export function parseProfileRef(
  text: string,
  field: "profile" | "model_profile",
): ProfileRef | undefined {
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

export function profileRefKey(ref: ProfileRef): string {
  if (ref.kind === "profile_alias") {
    return `${ref.name}@${ref.alias}`;
  }
  return `${ref.name}@production`;
}

export function effectiveProfileRef(node: { profile?: unknown; model_profile?: unknown }): {
  field: "profile" | "model_profile";
  text: string;
  key: string;
} {
  if (typeof node.profile === "string") {
    const parsed = parseProfileRef(node.profile, "profile");
    return {
      field: "profile",
      text: node.profile,
      key: parsed === undefined ? node.profile : profileRefKey(parsed),
    };
  }

  if (typeof node.model_profile === "string") {
    const parsed = parseProfileRef(node.model_profile, "model_profile");
    return {
      field: "model_profile",
      text: node.model_profile,
      key: parsed === undefined ? node.model_profile : profileRefKey(parsed),
    };
  }

  return { field: "profile", text: DEFAULT_PROFILE_KEY, key: DEFAULT_PROFILE_KEY };
}

export interface ContextSourceDef {
  uri: string;
  tier: "approved";
  dataClass: "public" | "private";
}
