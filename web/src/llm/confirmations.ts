import type { Api } from "../admin/shared.ts";
import { int, isRecord, member, str } from "./common.ts";

const PROFILE_NAME = /^[a-z][a-z0-9_-]{0,63}$/;
const PROFILE_ALIAS = /^[a-z][a-z0-9_-]{0,31}$/;
const MODEL_ALIAS = /^[a-z][a-z0-9_-]{0,63}$/;
const FLAG = /^[a-z][a-z0-9_]{0,63}$/;
const MAX_INT32 = 2147483647;
const MAX_FLAGS = 16;
const MAX_TITLE = 120;
const MAX_DESCRIPTION = 300;
const MAX_ACTION = 40;

export interface ConfirmationView {
  kind: "model_alias" | "profile";
  ref: string;
  heldVersion: number;
  headVersion: number;
  flags: string[];
  heldBy: string;
  heldAt: string;
}

function parseRef(kind: "model_alias" | "profile", raw: unknown): string | null {
  const ref = str(raw, 1, 128);
  if (ref === null) return null;
  if (kind === "profile") {
    const parts = ref.split("@");
    if (parts.length !== 2) return null;
    const name = parts[0] ?? "";
    const alias = parts[1] ?? "";
    if (!PROFILE_NAME.test(name) || !PROFILE_ALIAS.test(alias)) return null;
    return ref;
  }
  return MODEL_ALIAS.test(ref) ? ref : null;
}

function parseFlags(raw: unknown): string[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_FLAGS) return null;
  const flags: string[] = [];
  for (const value of raw) {
    const flag = str(value, 1, 64);
    if (flag === null || !FLAG.test(flag)) return null;
    flags.push(flag);
  }
  return flags;
}

export function parseConfirmation(raw: unknown): ConfirmationView | null {
  if (!isRecord(raw)) return null;
  const kind = member(raw, "kind");
  if (kind !== "model_alias" && kind !== "profile") return null;
  const ref = parseRef(kind, member(raw, "ref"));
  if (ref === null) return null;
  const heldVersion = int(member(raw, "heldVersion"), 1, MAX_INT32);
  if (heldVersion === null) return null;
  const headVersion = int(member(raw, "headVersion"), 1, MAX_INT32);
  if (headVersion === null) return null;
  const flags = parseFlags(member(raw, "flags"));
  if (flags === null) return null;
  const heldBy = str(member(raw, "heldBy"), 1, 128);
  if (heldBy === null) return null;
  const heldAt = str(member(raw, "heldAt"), 1, 64);
  if (heldAt === null) return null;
  return { kind, ref, heldVersion, headVersion, flags, heldBy, heldAt };
}

export function confirmBody(c: ConfirmationView): {
  kind: "model_alias" | "profile";
  ref: string;
  to: number;
} {
  return { kind: c.kind, ref: c.ref, to: c.headVersion };
}

function flagsText(flags: readonly string[]): string {
  return flags.length === 0 ? "no flags" : flags.join(", ");
}

export function confirmRows(
  list: readonly ConfirmationView[],
): Record<"change" | "held" | "now" | "flags" | "heldBy", string>[] {
  return list.map((c) => ({
    change: c.kind === "model_alias" ? `Model alias ${c.ref}` : `Profile ${c.ref}`,
    held: `Version ${c.heldVersion}`,
    now: `Version ${c.headVersion}`,
    flags: flagsText(c.flags),
    heldBy: c.heldBy,
  }));
}

function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  if (max <= 1) return text.slice(0, Math.max(0, max));
  return `${text.slice(0, max - 1)}…`;
}

export function confirmDialogText(
  flowId: string,
  c: ConfirmationView,
): { title: string; description: string; action: string } {
  const title = clip(`Confirm ${c.ref} for ${flowId}`, MAX_TITLE);
  const prefix = `${flowId} keeps version ${c.heldVersion} until you confirm. Confirming moves it to version ${c.headVersion}. Flags: `;
  const suffix = ".";
  const room = MAX_DESCRIPTION - prefix.length - suffix.length;
  const description =
    room < 1
      ? `${clip(prefix, MAX_DESCRIPTION - suffix.length)}${suffix}`
      : `${prefix}${clip(flagsText(c.flags), room)}${suffix}`;
  const action = clip(`Confirm version ${c.headVersion}`, MAX_ACTION);
  return { title, description, action };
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
