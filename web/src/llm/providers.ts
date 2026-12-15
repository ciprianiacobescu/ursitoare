import type { Api } from "../admin/shared.ts";
import { checkKey, int, invalid, isRecord, loadAll, member, str } from "./common.ts";

export type ProviderKind = "anthropic" | "openai_responses" | "openai_chat" | "ollama";

export const PROVIDER_KINDS: readonly ProviderKind[] = [
  "anthropic",
  "openai_responses",
  "openai_chat",
  "ollama",
];

export interface ProviderView {
  id: string;
  kind: ProviderKind;
  origin: string;
  basePath: string | null;
  local: boolean;
  region: string;
  state: "active" | "disabled";
  noKeyNeeded: boolean;
  credential: {
    id: string;
    authScheme: "API_KEY_HEADER" | "BEARER_TOKEN";
    headerName: string | null;
    keyVersion: number;
  } | null;
}

export interface ProviderDraft {
  id: string;
  kind: ProviderKind | "";
  origin: string;
  basePath: string;
  region: string;
  local: boolean;
  noKeyNeeded: boolean;
}

export interface KeyDraft {
  value: string;
  headerName: string;
}

const PROVIDER_ID = /^[a-z][a-z0-9_]{0,31}$/;
const REGION = /^[a-z][a-z0-9-]{0,31}$/;
const BASE_PATH = /^(?:\/[A-Za-z0-9._~-]+)+$/;
const CREDENTIAL_ID = /^[A-Za-z0-9_-]{1,128}$/;
const HEADER_NAME = /^[A-Za-z0-9-]{1,64}$/;
const ORIGIN = /^https?:\/\/\S+$/;
const VALUE = /^[\x21-\x7e]+$/;
const MAX_ORIGIN_LENGTH = 2048;
const MAX_BASE_PATH_LENGTH = 128;
const MAX_KEY_VERSION = 2147483647;
const MAX_VALUE_LENGTH = 4096;

const RESERVED_HEADERS: readonly string[] = [
  "authorization",
  "x-ursitoare-call",
  "host",
  "cookie",
  "proxy-authorization",
  "connection",
  "content-length",
  "transfer-encoding",
  "upgrade",
  "te",
  "trailer",
];

const ID_MESSAGE =
  "Use 1 to 32 characters: lower-case letters, digits and underscores, starting with a letter.";
const KIND_MESSAGE = "Choose a kind.";
const ORIGIN_MESSAGE = "Enter an origin such as https://api.example.com.";
const BASE_PATH_MESSAGE = "Enter a path such as /api, without a trailing slash or a . or .. segment.";
const REGION_MESSAGE =
  "Enter a region of 1 to 32 characters: lower-case letters, digits and hyphens, starting with a letter.";
const HEADER_MESSAGE = "Enter a header name of 1 to 64 letters, digits and hyphens.";
const RESERVED_MESSAGE = "That header name is reserved.";
const VALUE_MESSAGE = "Enter the key: 1 to 4096 printable ASCII characters, no spaces.";

function isKind(v: unknown): v is ProviderKind {
  return v === "anthropic" || v === "openai_responses" || v === "openai_chat" || v === "ollama";
}

function isAuthScheme(v: unknown): v is "API_KEY_HEADER" | "BEARER_TOKEN" {
  return v === "API_KEY_HEADER" || v === "BEARER_TOKEN";
}

function validBasePath(v: unknown): v is string {
  if (typeof v !== "string" || v.length < 1 || v.length > MAX_BASE_PATH_LENGTH) return false;
  if (!BASE_PATH.test(v)) return false;
  for (const segment of v.split("/")) {
    if (segment === "." || segment === "..") return false;
  }
  return true;
}

function parseCredential(raw: unknown): ProviderView["credential"] {
  if (!isRecord(raw)) return null;
  const id = str(member(raw, "id"), 1, 128);
  if (id === null || !CREDENTIAL_ID.test(id)) return null;
  const authScheme = member(raw, "authScheme");
  if (!isAuthScheme(authScheme)) return null;
  const givenHeader = member(raw, "headerName");
  let headerName: string | null;
  if (givenHeader === null) {
    headerName = null;
  } else if (typeof givenHeader === "string" && HEADER_NAME.test(givenHeader)) {
    headerName = givenHeader;
  } else {
    return null;
  }
  const keyVersion = int(member(raw, "keyVersion"), 1, MAX_KEY_VERSION);
  if (keyVersion === null) return null;
  return { id, authScheme, headerName, keyVersion };
}

export function parseProvider(raw: unknown): ProviderView | null {
  if (!isRecord(raw)) return null;
  const id = str(member(raw, "id"), 1, 32);
  if (id === null || !PROVIDER_ID.test(id)) return null;
  const kind = member(raw, "kind");
  if (!isKind(kind)) return null;
  const origin = str(member(raw, "origin"), 1, MAX_ORIGIN_LENGTH);
  if (origin === null) return null;
  for (let index = 0; index < origin.length; index += 1) {
    const code = origin.charCodeAt(index);
    if (code < 0x20 || code > 0x7e) return null;
  }
  const givenBasePath = member(raw, "basePath");
  let basePath: string | null;
  if (givenBasePath === undefined || givenBasePath === null) {
    basePath = null;
  } else if (validBasePath(givenBasePath)) {
    basePath = givenBasePath;
  } else {
    return null;
  }
  const local = member(raw, "local");
  if (typeof local !== "boolean") return null;
  const noKeyNeeded = member(raw, "noKeyNeeded");
  if (typeof noKeyNeeded !== "boolean") return null;
  const region = str(member(raw, "region"), 1, 32);
  if (region === null || !REGION.test(region)) return null;
  const state = member(raw, "state");
  if (state !== "active" && state !== "disabled") return null;
  const givenCredential = member(raw, "credential");
  let credential: ProviderView["credential"];
  if (givenCredential === null) {
    credential = null;
  } else {
    credential = parseCredential(givenCredential);
    if (credential === null) return null;
  }
  return { id, kind, origin, basePath, local, region, state, noKeyNeeded, credential };
}

export function providerBody(
  d: ProviderDraft,
): { ok: true; body: unknown } | { ok: false; field: string; message: string } {
  if (!PROVIDER_ID.test(d.id)) return { ok: false, field: "id", message: ID_MESSAGE };
  if (!isKind(d.kind)) return { ok: false, field: "kind", message: KIND_MESSAGE };
  const origin = d.origin.trim();
  if (origin.length < 1 || origin.length > MAX_ORIGIN_LENGTH || !ORIGIN.test(origin)) {
    return { ok: false, field: "origin", message: ORIGIN_MESSAGE };
  }
  const basePath = d.basePath;
  if (basePath !== "" && !validBasePath(basePath)) {
    return { ok: false, field: "basePath", message: BASE_PATH_MESSAGE };
  }
  if (!REGION.test(d.region)) return { ok: false, field: "region", message: REGION_MESSAGE };
  const body: Record<string, unknown> = { id: d.id, kind: d.kind, origin, region: d.region };
  if (basePath !== "") body["basePath"] = basePath;
  if (d.local) body["local"] = true;
  if (d.kind === "ollama" && d.noKeyNeeded) body["noKeyNeeded"] = true;
  return { ok: true, body };
}

function validValue(value: string): boolean {
  return value.length >= 1 && value.length <= MAX_VALUE_LENGTH && VALUE.test(value);
}

export function keyBody(
  kind: ProviderKind,
  d: KeyDraft,
): { ok: true; body: unknown } | { ok: false; field: "headerName" | "value"; message: string } {
  const typedHeader = d.headerName.trim();
  if (typedHeader !== "") {
    if (!HEADER_NAME.test(typedHeader)) {
      return { ok: false, field: "headerName", message: HEADER_MESSAGE };
    }
    if (RESERVED_HEADERS.includes(typedHeader.toLowerCase())) {
      return { ok: false, field: "headerName", message: RESERVED_MESSAGE };
    }
  }
  if (!validValue(d.value)) {
    return { ok: false, field: "value", message: VALUE_MESSAGE };
  }
  if (typedHeader !== "") {
    return {
      ok: true,
      body: { authScheme: "API_KEY_HEADER", headerName: typedHeader, value: d.value },
    };
  }
  if (kind === "anthropic") {
    return {
      ok: true,
      body: { authScheme: "API_KEY_HEADER", headerName: "x-api-key", value: d.value },
    };
  }
  return { ok: true, body: { authScheme: "BEARER_TOKEN", value: d.value } };
}

export function rotateBody(
  d: KeyDraft,
): { ok: true; body: { value: string } } | { ok: false; field: "value"; message: string } {
  if (!validValue(d.value)) {
    return { ok: false, field: "value", message: VALUE_MESSAGE };
  }
  return { ok: true, body: { value: d.value } };
}

export function keyAction(p: ProviderView): "store" | "rotate" | "none" {
  if (p.noKeyNeeded) return "none";
  if (p.credential === null) return "store";
  return "rotate";
}

export function keyText(p: ProviderView): string {
  if (p.noKeyNeeded) return "No key needed.";
  if (p.credential === null) return "No key stored.";
  return `A key is stored (version ${p.credential.keyVersion}).`;
}

export function keyDetail(p: ProviderView): string | null {
  if (p.noKeyNeeded || p.credential === null) return null;
  if (p.credential.authScheme === "BEARER_TOKEN") return "Bearer token";
  if (p.credential.headerName === null) return null;
  return `Header name: ${p.credential.headerName}`;
}

export function providerRows(
  list: readonly ProviderView[],
): { id: string; kind: string; origin: string; region: string; state: string; key: string }[] {
  return list.map((p) => ({
    id: p.id,
    kind: p.kind,
    origin: p.basePath === null ? p.origin : `${p.origin}${p.basePath}`,
    region: p.region,
    state: p.state,
    key: keyText(p),
  }));
}

export async function loadProviders(
  api: Api<"get">,
  signal?: AbortSignal,
): Promise<readonly ProviderView[]> {
  return loadAll(api, "/llm-providers", parseProvider, "provider list", signal);
}

export async function registerProvider(
  api: Api<"post">,
  body: unknown,
  key: string,
): Promise<ProviderView> {
  checkKey(key);
  if (!isRecord(body)) throw new RangeError("The provider body is not valid.");
  const providerId = member(body, "id");
  if (typeof providerId !== "string") throw new RangeError("The provider id is not valid.");
  checkProviderId(providerId);
  const answer: unknown = await api.post("/llm-providers", body, {
    headers: { "Idempotency-Key": key },
  });
  const view = parseProvider(answer);
  if (view === null) throw invalid("provider");
  return view;
}

function checkProviderId(providerId: string): void {
  if (!PROVIDER_ID.test(providerId)) {
    throw new RangeError("The provider id is not valid.");
  }
}

function parseKeyVersion(raw: unknown): number {
  const keyVersion = isRecord(raw) ? int(member(raw, "keyVersion"), 1, MAX_KEY_VERSION) : null;
  if (keyVersion === null) throw invalid("key");
  return keyVersion;
}

export async function storeProviderKey(
  api: Api<"post">,
  providerId: string,
  body: unknown,
  key: string,
): Promise<number> {
  checkProviderId(providerId);
  checkKey(key);
  if (!isRecord(body)) throw new RangeError("The key body is not valid.");
  const answer: unknown = await api.post(`/llm-providers/${providerId}/credential`, body, {
    headers: { "Idempotency-Key": key },
  });
  return parseKeyVersion(answer);
}

export async function rotateProviderKey(
  api: Api<"post">,
  providerId: string,
  body: unknown,
  key: string,
): Promise<number> {
  checkProviderId(providerId);
  checkKey(key);
  if (!isRecord(body)) throw new RangeError("The key body is not valid.");
  const answer: unknown = await api.post(`/llm-providers/${providerId}/credential/rotate`, body, {
    headers: { "Idempotency-Key": key },
  });
  return parseKeyVersion(answer);
}

export interface RegionResultView {
  providerId: string;
  from: string;
  to: string;
  authorityChange: boolean;
  affectedFlows: { flowId: string; flags: string[]; diffHash: string }[];
}

export function regionBody(
  region: string,
): { ok: true; body: { region: string } } | { ok: false; message: string } {
  const trimmed = region.trim();
  if (!REGION.test(trimmed)) return { ok: false, message: REGION_MESSAGE };
  return { ok: true, body: { region: trimmed } };
}

function parseRegionFlags(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  const flags: string[] = [];
  for (const value of raw) {
    const flag = str(value, 1, 64);
    if (flag === null || !/^[a-z][a-z0-9_]{0,63}$/.test(flag)) return null;
    flags.push(flag);
  }
  return flags;
}

function parseRegionFlow(raw: unknown): RegionResultView["affectedFlows"][number] | null {
  if (!isRecord(raw)) return null;
  const flowId = str(member(raw, "flowId"), 1, 128);
  if (flowId === null) return null;
  const flags = parseRegionFlags(member(raw, "flags"));
  if (flags === null) return null;
  const diffHash = str(member(raw, "diffHash"), 1, 128);
  if (diffHash === null) return null;
  return { flowId, flags, diffHash };
}

export function parseRegionResult(raw: unknown): RegionResultView | null {
  if (!isRecord(raw)) return null;
  const providerId = str(member(raw, "providerId"), 1, 32);
  if (providerId === null || !PROVIDER_ID.test(providerId)) return null;
  const from = str(member(raw, "from"), 1, 32);
  if (from === null || !REGION.test(from)) return null;
  const to = str(member(raw, "to"), 1, 32);
  if (to === null || !REGION.test(to)) return null;
  const authorityChange = member(raw, "authorityChange");
  if (typeof authorityChange !== "boolean") return null;
  const givenFlows = member(raw, "affectedFlows");
  if (!Array.isArray(givenFlows)) return null;
  const affectedFlows: RegionResultView["affectedFlows"] = [];
  for (const rawFlow of givenFlows) {
    const flow = parseRegionFlow(rawFlow);
    if (flow === null) return null;
    affectedFlows.push(flow);
  }
  return { providerId, from, to, authorityChange, affectedFlows };
}

export function regionResultText(r: RegionResultView): { summary: string; lines: string[] } {
  const summary =
    r.from === r.to
      ? `Region of ${r.providerId} is already ${r.to}.`
      : `Region of ${r.providerId} changed from ${r.from} to ${r.to}.`;
  if (r.affectedFlows.length === 0) return { summary, lines: ["No flow is affected."] };
  const lines = r.affectedFlows.map((flow) => {
    const flags = flow.flags.length === 0 ? "no flags" : flow.flags.join(", ");
    return `${flow.flowId}: ${flags}`;
  });
  return { summary, lines };
}

export async function changeProviderRegion(
  api: Api<"put">,
  providerId: string,
  body: unknown,
  key: string,
): Promise<RegionResultView> {
  checkProviderId(providerId);
  if (!isRecord(body)) throw new RangeError("The region body is not valid.");
  checkKey(key);
  const answer: unknown = await api.put(`/llm-providers/${providerId}/region`, body, {
    headers: { "Idempotency-Key": key },
  });
  const view = parseRegionResult(answer);
  if (view === null) throw invalid("region result");
  return view;
}
