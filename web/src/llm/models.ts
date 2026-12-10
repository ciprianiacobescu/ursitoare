// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Api } from "../admin/shared.ts";
import { checkKey, int, invalid, isRecord, loadAll, member, str } from "./common.ts";

export interface ModelAliasView {
  alias: string;
  currentVersion: number;
  providerId: string;
  region: string;
  model: string;
  snapshot: string;
  price: { inputMicrosPerMtok: number; outputMicrosPerMtok: number; currency: string };
  retireOn: string | null;
  versions: number;
  updatedBy: string;
  updatedAt: string;
}

export interface ModelDraft {
  alias: string | null;
  providerId: string;
  model: string;
  snapshot: string;
  inputPrice: string;
  outputPrice: string;
  currency: string;
  retireOn: string;
}

export interface MoveResultView {
  name: string;
  alias: string;
  kind: "model_alias" | "profile";
  from: number | null;
  to: number;
  authorityChange: boolean;
  guardsConsequential: boolean;
  affectedFlows: {
    flowId: string;
    flags: string[];
    needsConfirmation: boolean;
    diffHash: string;
    firstBinding?: true;
  }[];
}

const ALIAS = /^[a-z][a-z0-9_-]{0,63}$/;
const PROVIDER_ID = /^[a-z][a-z0-9_]{0,31}$/;
const REGION = /^[a-z][a-z0-9-]{0,31}$/;
const CURRENCY = /^[A-Z]{3}$/;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const FLAG = /^[a-z][a-z0-9_]{0,63}$/;
const RATE = /^(?:0|[1-9]\d*)$/;
const MAX_INT32 = 2147483647;
const MAX_SAFE = Number.MAX_SAFE_INTEGER;

const ALIAS_MESSAGE =
  "Use 1 to 64 characters: lower-case letters, digits, hyphens and underscores, starting with a letter.";
const PROVIDER_MESSAGE = "Choose a provider.";
const MODEL_MESSAGE = "Enter the model name, 1 to 128 characters.";
const SNAPSHOT_MESSAGE = "Enter the snapshot name, 1 to 128 characters.";
const RATE_MESSAGE = "Enter a whole number of micro units, 0 or more.";
const CURRENCY_MESSAGE = "Enter three capital letters, such as USD.";
const RETIRE_MESSAGE = "Enter a date as YYYY-MM-DD.";
const VERSION_MESSAGE = "Choose a version number of 1 or more.";

function isCalendarDate(value: string): boolean {
  const match = DATE.exec(value);
  if (match === null) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function readRetireOn(value: unknown): { ok: true; value: string | null } | { ok: false } {
  if (value === undefined || value === null) return { ok: true, value: null };
  if (typeof value !== "string" || !isCalendarDate(value)) return { ok: false };
  return { ok: true, value };
}

function parsePrice(raw: unknown): ModelAliasView["price"] | null {
  if (!isRecord(raw)) return null;
  const input = int(member(raw, "inputMicrosPerMtok"), 0, MAX_SAFE);
  const output = int(member(raw, "outputMicrosPerMtok"), 0, MAX_SAFE);
  const currency = str(member(raw, "currency"), 3, 3);
  if (input === null || output === null || currency === null || !CURRENCY.test(currency)) {
    return null;
  }
  return { inputMicrosPerMtok: input, outputMicrosPerMtok: output, currency };
}

export function parseModelAlias(raw: unknown): ModelAliasView | null {
  if (!isRecord(raw)) return null;
  const alias = str(member(raw, "alias"), 1, 64);
  if (alias === null || !ALIAS.test(alias)) return null;
  const currentVersion = int(member(raw, "currentVersion"), 1, MAX_INT32);
  if (currentVersion === null) return null;
  const providerId = str(member(raw, "providerId"), 1, 32);
  if (providerId === null || !PROVIDER_ID.test(providerId)) return null;
  const region = str(member(raw, "region"), 1, 32);
  if (region === null || !REGION.test(region)) return null;
  const model = str(member(raw, "model"), 1, 128);
  if (model === null) return null;
  const snapshot = str(member(raw, "snapshot"), 1, 128);
  if (snapshot === null) return null;
  const price = parsePrice(member(raw, "price"));
  if (price === null) return null;
  const retireOn = readRetireOn(member(raw, "retireOn"));
  if (!retireOn.ok) return null;
  const versions = int(member(raw, "versions"), 1, MAX_INT32);
  if (versions === null) return null;
  const updatedBy = str(member(raw, "updatedBy"), 1, 128);
  if (updatedBy === null) return null;
  const updatedAt = str(member(raw, "updatedAt"), 1, 64);
  if (updatedAt === null) return null;
  return {
    alias,
    currentVersion,
    providerId,
    region,
    model,
    snapshot,
    price,
    retireOn: retireOn.value,
    versions,
    updatedBy,
    updatedAt,
  };
}

function parseRate(value: string): number | null {
  const trimmed = value.trim();
  if (!RATE.test(trimmed)) return null;
  const rate = Number(trimmed);
  return Number.isSafeInteger(rate) ? rate : null;
}

export function modelBody(
  d: ModelDraft,
): { ok: true; body: unknown } | { ok: false; field: string; message: string } {
  const body: Record<string, unknown> = {};
  if (d.alias !== null) {
    if (!ALIAS.test(d.alias)) return { ok: false, field: "alias", message: ALIAS_MESSAGE };
    body["alias"] = d.alias;
  }
  if (!PROVIDER_ID.test(d.providerId)) {
    return { ok: false, field: "providerId", message: PROVIDER_MESSAGE };
  }
  body["providerId"] = d.providerId;
  const model = d.model.trim();
  if (model.length < 1 || model.length > 128) {
    return { ok: false, field: "model", message: MODEL_MESSAGE };
  }
  body["model"] = model;
  const snapshot = d.snapshot.trim();
  if (snapshot.length < 1 || snapshot.length > 128) {
    return { ok: false, field: "snapshot", message: SNAPSHOT_MESSAGE };
  }
  body["snapshot"] = snapshot;
  const input = parseRate(d.inputPrice);
  if (input === null) return { ok: false, field: "inputPrice", message: RATE_MESSAGE };
  const output = parseRate(d.outputPrice);
  if (output === null) return { ok: false, field: "outputPrice", message: RATE_MESSAGE };
  if (!CURRENCY.test(d.currency)) {
    return { ok: false, field: "currency", message: CURRENCY_MESSAGE };
  }
  body["price"] = { inputMicrosPerMtok: input, outputMicrosPerMtok: output, currency: d.currency };
  const retireOn = d.retireOn.trim();
  if (retireOn !== "") {
    if (!isCalendarDate(retireOn)) {
      return { ok: false, field: "retireOn", message: RETIRE_MESSAGE };
    }
    body["retireOn"] = retireOn;
  }
  return { ok: true, body };
}

export function moveBody(
  version: number,
): { ok: true; body: { version: number } } | { ok: false; message: string } {
  const parsed = int(version, 1, MAX_INT32);
  if (parsed === null) return { ok: false, message: VERSION_MESSAGE };
  return { ok: true, body: { version: parsed } };
}

function parseFlags(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  const flags: string[] = [];
  for (const value of raw) {
    const flag = str(value, 1, 64);
    if (flag === null || !FLAG.test(flag)) return null;
    flags.push(flag);
  }
  return flags;
}

function parseAffectedFlow(raw: unknown): MoveResultView["affectedFlows"][number] | null {
  if (!isRecord(raw)) return null;
  const flowId = str(member(raw, "flowId"), 1, 128);
  if (flowId === null) return null;
  const flags = parseFlags(member(raw, "flags"));
  if (flags === null) return null;
  const needsConfirmation = member(raw, "needsConfirmation");
  if (typeof needsConfirmation !== "boolean") return null;
  const diffHash = str(member(raw, "diffHash"), 1, 128);
  if (diffHash === null) return null;
  const firstBinding = member(raw, "firstBinding");
  if (firstBinding === undefined) {
    return { flowId, flags, needsConfirmation, diffHash };
  }
  if (firstBinding !== true) return null;
  return { flowId, flags, needsConfirmation, diffHash, firstBinding: true };
}

export function parseMoveResult(raw: unknown): MoveResultView | null {
  if (!isRecord(raw)) return null;
  const name = str(member(raw, "name"), 1, 128);
  if (name === null) return null;
  const alias = str(member(raw, "alias"), 1, 64);
  if (alias === null) return null;
  const kind = member(raw, "kind");
  if (kind !== "model_alias" && kind !== "profile") return null;
  const givenFrom = member(raw, "from");
  let from: number | null;
  if (givenFrom === null) {
    from = null;
  } else {
    from = int(givenFrom, 1, MAX_INT32);
    if (from === null) return null;
  }
  const to = int(member(raw, "to"), 1, MAX_INT32);
  if (to === null) return null;
  const authorityChange = member(raw, "authorityChange");
  if (typeof authorityChange !== "boolean") return null;
  const guardsConsequential = member(raw, "guardsConsequential");
  if (typeof guardsConsequential !== "boolean") return null;
  const givenFlows = member(raw, "affectedFlows");
  if (!Array.isArray(givenFlows)) return null;
  const affectedFlows: MoveResultView["affectedFlows"] = [];
  for (const rawFlow of givenFlows) {
    const flow = parseAffectedFlow(rawFlow);
    if (flow === null) return null;
    affectedFlows.push(flow);
  }
  return { name, alias, kind, from, to, authorityChange, guardsConsequential, affectedFlows };
}

export function moveText(r: MoveResultView): string {
  if (r.from === null) return `Bound ${r.name} to version ${r.to} (first binding).`;
  if (r.from === r.to) return `${r.name} is already at version ${r.to}.`;
  return `Moved ${r.name} from version ${r.from} to ${r.to}.`;
}

export function moveLines(r: MoveResultView): string[] {
  if (r.affectedFlows.length === 0) return ["No flow is affected."];
  return r.affectedFlows.map((flow) => {
    const flags = flow.flags.length === 0 ? "no flags" : flow.flags.join(", ");
    let line = `${flow.flowId}: ${flags}`;
    if (flow.needsConfirmation) line += ", needs confirmation";
    if (flow.firstBinding === true) line += ", first binding";
    return line;
  });
}

export function aliasRows(list: readonly ModelAliasView[]): {
  alias: string;
  head: string;
  provider: string;
  region: string;
  model: string;
  snapshot: string;
  price: string;
  retires: string;
}[] {
  return list.map((view) => ({
    alias: view.alias,
    head: `${view.currentVersion} of ${view.versions}`,
    provider: view.providerId,
    region: view.region,
    model: view.model,
    snapshot: view.snapshot,
    price: `${view.price.inputMicrosPerMtok} in, ${view.price.outputMicrosPerMtok} out ${view.price.currency}`,
    retires: view.retireOn ?? "none",
  }));
}

export function versionDraft(view: ModelAliasView): ModelDraft {
  return {
    alias: null,
    providerId: view.providerId,
    model: view.model,
    snapshot: view.snapshot,
    inputPrice: String(view.price.inputMicrosPerMtok),
    outputPrice: String(view.price.outputMicrosPerMtok),
    currency: view.price.currency,
    retireOn: "",
  };
}

export async function loadModels(
  api: Api<"get">,
  signal?: AbortSignal,
): Promise<readonly ModelAliasView[]> {
  return loadAll(api, "/models", parseModelAlias, "model alias list", signal);
}

function checkAlias(alias: string): void {
  if (!ALIAS.test(alias)) throw new RangeError("The model alias is not valid.");
}

export async function createModel(
  api: Api<"post">,
  body: unknown,
  key: string,
): Promise<ModelAliasView> {
  checkKey(key);
  if (!isRecord(body)) throw new RangeError("The model alias body is not valid.");
  const answer: unknown = await api.post("/models", body, {
    headers: { "Idempotency-Key": key },
  });
  const view = parseModelAlias(answer);
  if (view === null) throw invalid("model alias");
  return view;
}

function parseVersion(raw: unknown): number {
  const version = isRecord(raw) ? int(member(raw, "version"), 1, MAX_INT32) : null;
  if (version === null) throw invalid("model version");
  return version;
}

export async function addModelVersion(
  api: Api<"post">,
  alias: string,
  body: unknown,
  key: string,
): Promise<number> {
  checkAlias(alias);
  checkKey(key);
  if (!isRecord(body)) throw new RangeError("The model alias body is not valid.");
  const answer: unknown = await api.post(`/models/${alias}/versions`, body, {
    headers: { "Idempotency-Key": key },
  });
  return parseVersion(answer);
}

export async function moveModel(
  api: Api<"put">,
  alias: string,
  body: unknown,
  key: string,
): Promise<MoveResultView> {
  checkAlias(alias);
  checkKey(key);
  if (!isRecord(body)) throw new RangeError("The model alias body is not valid.");
  const answer: unknown = await api.put(`/models/${alias}/current`, body, {
    headers: { "Idempotency-Key": key },
  });
  const view = parseMoveResult(answer);
  if (view === null) throw invalid("move result");
  return view;
}
