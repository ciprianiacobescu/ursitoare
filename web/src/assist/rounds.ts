import { ApiRequestError } from "../api/client.ts";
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

const MAX_LIST = 200;
const FLOW_ID_PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const REQUEST_ID_PATTERN =
  /^author_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const STATES = new Set<string>(["open", "converged", "exhausted", "ended"]);
const END_REASONS = new Set<string>(["clean", "cap", "denied", "provider_error"]);
const OUTCOMES = new Set<string>(["clean", "errors", "denied", "provider_error", "abandoned"]);
const LAYERS = new Set<string>(["L1", "L2", "L3", "H", "LINT"]);
const EVIDENCE_KEYS = ["reads_untrusted", "reads_private", "has_send_or_pay"] as const;
type EvidenceKey = (typeof EVIDENCE_KEYS)[number];

const CAPABILITY_LABELS: Readonly<Record<EvidenceKey, string>> = {
  reads_untrusted: "Reads untrusted data",
  reads_private: "Reads private data",
  has_send_or_pay: "Can send or pay",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

function isEnum(value: unknown, allowed: ReadonlySet<string>): boolean {
  return typeof value === "string" && allowed.has(value);
}

function parseFinding(raw: unknown): AuthorFindingRow | null {
  if (!isRecord(raw)) return null;
  if (!isEnum(raw.layer, LAYERS)) return null;
  if (typeof raw.code !== "string") return null;
  if (raw.node !== null && typeof raw.node !== "string") return null;
  if (typeof raw.path !== "string" || typeof raw.message !== "string") return null;
  return {
    layer: raw.layer as AuthorFindingRow["layer"],
    code: raw.code,
    node: raw.node,
    path: raw.path,
    message: raw.message,
  };
}

function parseFindings(raw: unknown): AuthorFindingRow[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_LIST) return null;
  const findings: AuthorFindingRow[] = [];
  for (const item of raw) {
    const finding = parseFinding(item);
    if (finding === null) return null;
    findings.push(finding);
  }
  return findings;
}

function parseDraft(raw: unknown): AuthorRoundRow["draft"] | undefined {
  if (raw === null) return null;
  if (!isRecord(raw)) return undefined;
  if (typeof raw.hash !== "string" || !isInteger(raw.number)) return undefined;
  if (typeof raw.state !== "string" || typeof raw.created !== "boolean") return undefined;
  if (raw.requestedBy !== null && typeof raw.requestedBy !== "string") return undefined;
  return {
    hash: raw.hash,
    number: raw.number,
    state: raw.state,
    created: raw.created,
    requestedBy: raw.requestedBy,
  };
}

type EvidenceSite = { at: string; tool: string };
type EvidenceSites = EvidenceSite[];
type Capabilities = {
  reads_untrusted: boolean;
  reads_private: boolean;
  has_send_or_pay: boolean;
  evidence: Record<EvidenceKey, EvidenceSites>;
};

function parseEvidence(raw: unknown): Record<EvidenceKey, EvidenceSites> | undefined {
  if (!isRecord(raw)) return undefined;
  const evidence = {} as Record<EvidenceKey, EvidenceSites>;
  for (const key of EVIDENCE_KEYS) {
    const value = raw[key];
    if (!Array.isArray(value) || value.length > MAX_LIST) return undefined;
    const sites: EvidenceSites = [];
    for (const site of value) {
      if (!isRecord(site) || typeof site.at !== "string" || typeof site.tool !== "string") {
        return undefined;
      }
      sites.push({ at: site.at, tool: site.tool });
    }
    evidence[key] = sites;
  }
  return evidence;
}

function parseCapabilities(raw: unknown): Capabilities | null | undefined {
  if (raw === null) return null;
  if (!isRecord(raw)) return undefined;
  if (
    typeof raw.reads_untrusted !== "boolean" ||
    typeof raw.reads_private !== "boolean" ||
    typeof raw.has_send_or_pay !== "boolean"
  ) {
    return undefined;
  }
  const evidence = parseEvidence(raw.evidence);
  if (evidence === undefined) return undefined;
  return {
    reads_untrusted: raw.reads_untrusted,
    reads_private: raw.reads_private,
    has_send_or_pay: raw.has_send_or_pay,
    evidence,
  };
}

export function parseRound(raw: unknown): AuthorRoundRow | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.requestId !== "string" || typeof raw.flowId !== "string") return null;
  if (!isInteger(raw.maxRounds) || raw.maxRounds < 1) return null;
  if (!isInteger(raw.round) || raw.round < 1 || raw.round > raw.maxRounds) return null;
  if (!isEnum(raw.state, STATES)) return null;
  if (raw.endReason !== null && !isEnum(raw.endReason, END_REASONS)) return null;
  if (!isEnum(raw.outcome, OUTCOMES)) return null;
  const draft = parseDraft(raw.draft);
  if (draft === undefined) return null;
  const errors = parseFindings(raw.errors);
  const warnings = parseFindings(raw.warnings);
  const lint = parseFindings(raw.lint);
  if (errors === null || warnings === null || lint === null) return null;
  if (typeof raw.truncated !== "boolean") return null;
  const capabilities = parseCapabilities(raw.capabilities);
  if (capabilities === undefined) return null;
  if (raw.decisionId !== null && typeof raw.decisionId !== "string") return null;
  if (raw.errorCode !== null && typeof raw.errorCode !== "string") return null;
  return {
    requestId: raw.requestId,
    flowId: raw.flowId,
    round: raw.round,
    maxRounds: raw.maxRounds,
    state: raw.state as AuthorRoundRow["state"],
    endReason: raw.endReason as AuthorRoundRow["endReason"],
    outcome: raw.outcome as AuthorRoundRow["outcome"],
    draft,
    errors,
    warnings,
    lint,
    truncated: raw.truncated,
    capabilities,
    decisionId: raw.decisionId,
    errorCode: raw.errorCode,
  };
}

function checkKey(key: string): void {
  if (key.trim() === "") throw new RangeError("blank idempotency key");
}

function parseAnswer(raw: unknown): AuthorRoundRow {
  const row = parseRound(raw);
  if (row === null) throw new ApiRequestError(200, "INVALID_RESPONSE", "Invalid response");
  return row;
}

export async function postRequest(
  api: Api<"post">,
  body: { flowId: string; description: string },
  key: string,
): Promise<AuthorRoundRow> {
  if (typeof body.flowId !== "string" || !FLOW_ID_PATTERN.test(body.flowId)) {
    throw new RangeError("invalid flow id");
  }
  checkKey(key);
  const raw = await api.post<unknown>("/author-requests", body, {
    headers: { "Idempotency-Key": key },
  });
  return parseAnswer(raw);
}

export async function postRound(
  api: Api<"post">,
  requestId: string,
  key: string,
): Promise<AuthorRoundRow> {
  if (!REQUEST_ID_PATTERN.test(requestId)) throw new RangeError("invalid request id");
  checkKey(key);
  const raw = await api.post<unknown>(`/author-requests/${requestId}/rounds`, {}, {
    headers: { "Idempotency-Key": key },
  });
  return parseAnswer(raw);
}

async function postWithRetry(post: () => Promise<AuthorRoundRow>): Promise<AuthorRoundRow> {
  try {
    return await post();
  } catch (error) {
    if (
      !(error instanceof ApiRequestError) ||
      error.status !== 0 ||
      error.code !== "NETWORK_ERROR"
    ) {
      throw error;
    }
    return await post();
  }
}

export function nextStep(row: AuthorRoundRow, stopped: boolean): "continue" | "stop" {
  return row.outcome === "errors" &&
    row.state === "open" &&
    row.round < row.maxRounds &&
    !stopped
    ? "continue"
    : "stop";
}

export async function runRounds(
  api: Api<"post">,
  input: { flowId: string; description: string },
  control: RoundsControl,
): Promise<{ rounds: AuthorRoundRow[]; error: unknown }> {
  const rounds: AuthorRoundRow[] = [];
  try {
    for (;;) {
      const maxRounds = rounds[0]?.maxRounds ?? 5;
      if (rounds.length >= maxRounds) break;
      const key = control.newKey();
      const post = (): Promise<AuthorRoundRow> =>
        rounds.length === 0
          ? postRequest(api, input, key)
          : postRound(api, rounds[0]?.requestId ?? "", key);
      const row = await postWithRetry(post);
      rounds.push(row);
      control.onRound(row);
      if (nextStep(row, control.stopped()) !== "continue") break;
    }
    return { rounds, error: null };
  } catch (error) {
    return { rounds, error };
  }
}

export function finalRound(rounds: readonly AuthorRoundRow[]): AuthorRoundRow | null {
  const last = rounds.at(-1);
  if (last === undefined) return null;
  if (last.draft !== null) return last;
  for (let index = rounds.length - 1; index >= 0; index -= 1) {
    const draft = rounds[index]?.draft;
    if (draft !== null && draft !== undefined) return { ...last, draft };
  }
  return last;
}

function findingLines(items: readonly AuthorFindingRow[]): string[] {
  return items.map(
    (item) => `${item.code} ${item.path === "" ? "(document)" : item.path}: ${item.message}`,
  );
}

function countText(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function roundLines(row: AuthorRoundRow): string[] {
  let summary: string;
  switch (row.outcome) {
    case "clean":
      summary = "no problems";
      break;
    case "denied":
      summary = "the model call was refused";
      break;
    case "provider_error":
      summary = "the model call failed";
      break;
    case "abandoned":
      summary = "the round did not finish";
      break;
    default:
      summary = `${countText(row.errors.length, "error", "errors")}, ${countText(row.lint.length, "lint finding", "lint findings")}`;
  }
  const lines: string[] = [`Round ${row.round} of ${row.maxRounds}: ${summary}`];
  lines.push(...findingLines(row.errors));
  if (row.lint.length > 0) {
    lines.push("Policy lint", ...findingLines(row.lint));
  }
  if (row.warnings.length > 0) {
    lines.push(
      `${countText(row.warnings.length, "warning", "warnings")}: ${row.warnings.map((w) => w.code).join(", ")}`,
    );
  }
  if (row.capabilities !== null) {
    for (const key of EVIDENCE_KEYS) {
      if (row.capabilities[key]) {
        const sites = row.capabilities.evidence[key].map((site) => site.at).join(", ");
        lines.push(`${CAPABILITY_LABELS[key]}: ${sites}`);
      }
    }
  }
  if (row.truncated) lines.push("Some findings are not shown.");
  return lines;
}

export function endText(row: AuthorRoundRow, stopped: boolean): string {
  if (row.outcome === "clean") {
    return row.draft === null
      ? "No clean draft after 5 rounds. No draft was saved."
      : `Draft ready: version ${row.draft.number} (${row.draft.state}). It is in the editor.`;
  }
  if (row.outcome === "denied") {
    return `The model call was refused. Policy decision ${row.decisionId ?? "unknown"}.`;
  }
  if (row.outcome === "provider_error") {
    return `The model call failed (${row.errorCode ?? "UNKNOWN"}). Try again later.`;
  }
  if (row.outcome === "abandoned") {
    return `Round ${row.round} did not finish. Describe the flow again to start a new request.`;
  }
  if (stopped) {
    return row.draft === null
      ? `Stopped after round ${row.round}. No draft was saved.`
      : `Stopped after round ${row.round}. The latest draft is saved as version ${row.draft.number}.`;
  }
  return row.draft === null
    ? `No clean draft after ${row.maxRounds} rounds. No draft was saved.`
    : `No clean draft after ${row.maxRounds} rounds. The last draft is in the editor with its problems.`;
}

export function heldText(row: AuthorRoundRow): string {
  return `The draft is saved as version ${row.draft?.number ?? 0}. Your editor has unsaved changes.`;
}

export function unreadText(row: AuthorRoundRow): string {
  return `The draft is saved as version ${row.draft?.number ?? 0}. It could not be loaded.`;
}

export function draftPlacement(row: AuthorRoundRow, dirty: boolean): "none" | "load" | "hold" {
  if (row.draft === null) return "none";
  return dirty ? "hold" : "load";
}

export function checkDescription(
  text: string,
): { ok: true } | { ok: false; message: string } {
  if (text.trim() === "") return { ok: false, message: "Describe the flow first." };
  if ([...text].length > 8_000) {
    return { ok: false, message: "The description is over 8,000 characters. Shorten it." };
  }
  if (text.includes("\u0000")) {
    return { ok: false, message: "The description cannot hold a null character." };
  }
  return { ok: true };
}
