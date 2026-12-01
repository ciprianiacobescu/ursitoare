// The contract runner and the exit rows (change add-stack-conformance).

import { randomBytes, randomUUID } from "node:crypto";
import { chmodSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { REALM_CLIENTS } from "../../deploy/realm.ts";
import { egressContract } from "../fake-egress/contract.ts";
import type { EgressContractTarget } from "../fake-egress/contract.ts";
import { callVault, putCredential } from "../fake-egress/vault-client.ts";
import { frame } from "../fake-egress/wire.ts";
import { oidcContract } from "../fake-oidc/index.ts";
import type { OidcContractCredentials } from "../fake-oidc/index.ts";
import { limitSummary, readSnapshot, restartProblems, runDirectory, writeRunFile } from "./conformance.ts";
import type { ContainerSnapshot, Env, MainIo } from "./conformance.ts";
import { readClients, readUsers } from "./project.ts";
import type { OverlayUser } from "./project.ts";

export interface StackContractTarget {
  oidc: { baseUrl: string; credentials: OidcContractCredentials };
  egress: EgressContractTarget;
}

const OIDC_BASE_URL = "http://localhost:8180/realms/ursitoare";
const OIDC_REDIRECT_URI = "http://127.0.0.1:8080/auth/oidc/callback";
const ECHO_TARGET_URL = "https://echo.fake.test";
const CANARY_TARGET_URL = "http://loopback-canary.fake.test:8086";
const TENANT_ID = "4b8a2c1e-0000-8000-8000-0000000000c8";
const CONTRACT_AGENT = "contract-agent";
const LIST_VERSIONS_PATH = "/mintkey.vault.v1.VaultAdapter/ListVersions";
const DEFAULT_CHECK_TIMEOUT_MS = 60000;
const MCP_AUDIENCE = "ursitoare-mcp";

function readSecret(dir: string, name: string): string {
  try {
    return readFileSync(join(dir, "secrets", name), "utf8").trim();
  } catch {
    throw new Error(`stackContractTarget: cannot read ${name}`);
  }
}

export function stackContractTarget(
  dir: string,
  users: Readonly<Record<string, OverlayUser>>,
): StackContractTarget {
  const carol = users["carol"];
  if (carol === undefined) throw new Error("stackContractTarget: users has no carol");
  return {
    oidc: {
      baseUrl: OIDC_BASE_URL,
      credentials: {
        clientId: REALM_CLIENTS[0] ?? "ursitoare-engine",
        clientSecret: readSecret(dir, "oidc_client_secret"),
        redirectUri: OIDC_REDIRECT_URI,
        username: carol.username,
        password: carol.password,
        organization: carol.organization,
        groups: carol.groups,
      },
    },
    egress: {
      brokerUrl: "http://mintkey-broker:8083",
      proxyUrl: "http://mintkey-proxy:8086",
      vaultUrl: "http://mintkey-vault:8084",
      brokerServiceToken: readSecret(dir, "mk_issue_token"),
      vaultAdmin: { identity: "svcid_ursitoare", token: readSecret(dir, "mk_vault_writer_token") },
      vaultDenied: { identity: "svcid_proxy", token: readSecret(dir, "mk_vault_proxy_token") },
      tenantId: TENANT_ID,
      echo: { serviceId: randomUUID(), targetUrl: ECHO_TARGET_URL },
    },
  };
}

export interface ContractRow {
  suite: "oidc" | "egress" | "extra";
  name: string;
  ok: boolean;
  detail: string;
}

export interface ExtraCheckDeps {
  keycloakBackchannel: string;
  callerSecrets: Readonly<Record<"e2e-mcp-caller" | "e2e-plain-caller", string>>;
}

export const STACK_EXTRA_CHECKS: readonly string[] = [
  "vault ListVersions without an identity is refused",
  "the vault serves after a wrong-token flood",
  "a pre-registered MCP client gets the ursitoare-mcp audience",
  "a client without it gets no such audience",
  "anonymous dynamic registration is refused",
  "a call to a name that resolves to loopback is refused",
];

export const STACK_CONTRACT_REPORT: string = "contracts.json";

export const EXIT_ROWS: Readonly<
  Record<12 | 19, readonly { suite: "egress" | "extra"; names: readonly string[] }[]>
> = {
  12: [
    {
      suite: "egress",
      names: [
        "issue needs the service token",
        "vault put with a denied identity is refused",
        "proxy refuses a request without a bearer",
      ],
    },
    {
      suite: "extra",
      names: ["vault ListVersions without an identity is refused"],
    },
  ],
  19: [
    {
      suite: "extra",
      names: [
        "a pre-registered MCP client gets the ursitoare-mcp audience",
        "a client without it gets no such audience",
        "anonymous dynamic registration is refused",
      ],
    },
  ],
};

const REDACTED = "[redacted]";
const MAX_DETAIL_LENGTH = 200;
const JWT_SHAPE = /[A-Za-z0-9_-]{3,}\.[A-Za-z0-9_-]{3,}\.[A-Za-z0-9_-]{3,}/g;
const BEARER_SHAPE = /\bBearer\s+\S+/gi;

export function redactDetail(text: string, secrets: readonly string[]): string {
  let scrubbed = text;
  const ordered = secrets.filter((secret) => secret.length > 0).sort((a, b) => b.length - a.length);
  for (const secret of ordered) scrubbed = scrubbed.split(secret).join(REDACTED);
  scrubbed = scrubbed.replace(JWT_SHAPE, REDACTED);
  scrubbed = scrubbed.replace(BEARER_SHAPE, `Bearer ${REDACTED}`);
  return scrubbed.replace(/\s+/g, " ").trim().slice(0, MAX_DETAIL_LENGTH);
}

function targetSecrets(target: StackContractTarget, extra: ExtraCheckDeps): string[] {
  return [
    target.oidc.credentials.clientSecret,
    target.oidc.credentials.password,
    target.egress.brokerServiceToken,
    target.egress.vaultAdmin.token,
    target.egress.vaultDenied.token,
    extra.callerSecrets["e2e-mcp-caller"],
    extra.callerSecrets["e2e-plain-caller"],
  ];
}

export interface ExtraOutcome {
  ok: boolean;
  detail: string;
}

type ExtraRunner = (target: StackContractTarget, extra: ExtraCheckDeps) => Promise<ExtraOutcome>;

interface TokenAudience {
  status: number;
  aud: string;
}

async function tokenAudience(backchannel: string, clientId: string, secret: string): Promise<TokenAudience> {
  const response = await fetch(`${backchannel}/realms/ursitoare/protocol/openid-connect/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: secret,
    }).toString(),
  });
  const text = await response.text();
  if (response.status !== 200) return { status: response.status, aud: "" };
  const body = JSON.parse(text) as { access_token?: unknown };
  const token = body.access_token;
  if (typeof token !== "string") throw new Error("the token response has no access_token");
  const part = token.split(".")[1] ?? "";
  const payload = JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as { aud?: unknown };
  const aud = payload.aud;
  return {
    status: 200,
    aud: Array.isArray(aud) ? aud.map((entry) => String(entry)).join(",") : String(aud),
  };
}

function audienceOutcome(audience: TokenAudience, wanted: boolean): ExtraOutcome {
  const names = audience.aud === "" ? [] : audience.aud.split(",");
  const has = names.includes(MCP_AUDIENCE);
  return { ok: has === wanted, detail: `aud ${audience.aud}` };
}

// A unary gRPC call carries exactly one length-prefixed message, even an empty one. A body with no frame is refused
// by the server's request decoding (status 13) before any check runs, so it proves nothing about the vault.
const EMPTY_MESSAGE = frame(new Uint8Array(0));

export async function listVersionsOutcome(target: StackContractTarget): Promise<ExtraOutcome> {
  try {
    const answer = await callVault(target.egress.vaultUrl, null, EMPTY_MESSAGE, { path: LIST_VERSIONS_PATH });
    return {
      ok: answer.grpcStatus === 7 || answer.grpcStatus === 16,
      detail: `grpc status ${answer.grpcStatus}`,
    };
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : String(error) };
  }
}

async function mcpAudienceOutcome(target: StackContractTarget, extra: ExtraCheckDeps): Promise<ExtraOutcome> {
  const audience = await tokenAudience(
    extra.keycloakBackchannel,
    "e2e-mcp-caller",
    extra.callerSecrets["e2e-mcp-caller"],
  );
  if (audience.status !== 200) return { ok: false, detail: `token request answered ${audience.status}` };
  return audienceOutcome(audience, true);
}

async function plainAudienceOutcome(target: StackContractTarget, extra: ExtraCheckDeps): Promise<ExtraOutcome> {
  const audience = await tokenAudience(
    extra.keycloakBackchannel,
    "e2e-plain-caller",
    extra.callerSecrets["e2e-plain-caller"],
  );
  if (audience.status !== 200) return { ok: false, detail: `token request answered ${audience.status}` };
  return audienceOutcome(audience, false);
}

async function registrationOutcome(target: StackContractTarget, extra: ExtraCheckDeps): Promise<ExtraOutcome> {
  const response = await fetch(`${extra.keycloakBackchannel}/realms/ursitoare/clients-registrations/openid-connect`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  await response.text();
  return {
    ok: response.status === 401 || response.status === 403,
    detail: `status ${response.status}`,
  };
}

async function canaryOutcome(target: StackContractTarget): Promise<ExtraOutcome> {
  const serviceId = randomUUID();
  const put = await putCredential(target.egress.vaultUrl, target.egress.vaultAdmin, {
    tenantId: target.egress.tenantId,
    serviceId,
    authScheme: 1,
    value: Buffer.from(`canary_${randomBytes(8).toString("hex")}`, "utf8"),
    headerName: "x-canary-key",
    callerActorId: CONTRACT_AGENT,
    targetUrl: CANARY_TARGET_URL,
  });
  if (put.grpcStatus !== 0) {
    return { ok: false, detail: `not run: vault put answered grpc status ${put.grpcStatus}` };
  }
  const issued = await fetch(`${target.egress.brokerUrl}/v1/issue`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-mintkey-service-token": target.egress.brokerServiceToken,
    },
    body: JSON.stringify({
      agent_id: CONTRACT_AGENT,
      service_id: serviceId,
      tenant_id: target.egress.tenantId,
      scope: "call",
      ttl_seconds: 60,
    }),
  });
  const issuedText = await issued.text();
  if (issued.status !== 200) return { ok: false, detail: `not run: broker answered ${issued.status}` };
  const body = JSON.parse(issuedText) as { token?: unknown };
  const token = body.token;
  if (typeof token !== "string") throw new Error("the broker answer has no token");
  const response = await fetch(`${target.egress.proxyUrl}/${serviceId}/healthz`, {
    method: "GET",
    headers: { authorization: `Bearer ${token}` },
    redirect: "manual",
  });
  await response.text();
  const status = response.status;
  return { ok: status < 200 || status >= 400, detail: `status ${status}` };
}

const EXTRA_RUNNERS: Readonly<Record<string, ExtraRunner>> = {
  "vault ListVersions without an identity is refused": (target) => listVersionsOutcome(target),
  "a pre-registered MCP client gets the ursitoare-mcp audience": (target, extra) =>
    mcpAudienceOutcome(target, extra),
  "a client without it gets no such audience": (target, extra) => plainAudienceOutcome(target, extra),
  "anonymous dynamic registration is refused": (target, extra) => registrationOutcome(target, extra),
  "a call to a name that resolves to loopback is refused": (target) => canaryOutcome(target),
};

interface PlannedCheck {
  suite: ContractRow["suite"];
  name: string;
  run(): Promise<ExtraOutcome>;
}

function runWithTimeout(check: PlannedCheck, timeoutMs: number): Promise<ContractRow> {
  return new Promise<ContractRow>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({
        suite: check.suite,
        name: check.name,
        ok: false,
        detail: `timed out after ${timeoutMs} ms`,
      });
    }, timeoutMs);
    const done = (outcome: ExtraOutcome): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ suite: check.suite, name: check.name, ok: outcome.ok, detail: outcome.detail });
    };
    check.run().then(done, (error: unknown) => {
      done({ ok: false, detail: error instanceof Error ? error.message : String(error) });
    });
  });
}

export async function runStackContracts(
  target: StackContractTarget,
  extra: ExtraCheckDeps,
  opts?: { flood?: boolean; checkTimeoutMs?: number },
): Promise<ContractRow[]> {
  const timeoutMs = opts?.checkTimeoutMs ?? DEFAULT_CHECK_TIMEOUT_MS;
  const checks: PlannedCheck[] = [];
  for (const check of oidcContract(target.oidc.baseUrl, target.oidc.credentials)) {
    checks.push({
      suite: "oidc",
      name: check.name,
      run: async () => {
        await check.run();
        return { ok: true, detail: "passed" };
      },
    });
  }
  for (const check of egressContract(target.egress)) {
    checks.push({
      suite: "egress",
      name: check.name,
      run: async () => {
        await check.run();
        return { ok: true, detail: "passed" };
      },
    });
  }
  for (const name of STACK_EXTRA_CHECKS) {
    if (name === FLOOD_CHECK) {
      if (opts?.flood === true) {
        checks.push({
          suite: "extra",
          name,
          run: () =>
            floodCheck(target.egress.vaultUrl, {
              identity: target.egress.vaultAdmin.identity,
              token: target.egress.vaultAdmin.token,
            }),
        });
      }
      continue;
    }
    const runner = EXTRA_RUNNERS[name];
    if (runner === undefined) continue;
    checks.push({ suite: "extra", name, run: () => runner(target, extra) });
  }
  const secrets = targetSecrets(target, extra);
  const rows: ContractRow[] = [];
  for (const check of checks) {
    const row = await runWithTimeout(check, timeoutMs);
    rows.push({ ...row, detail: redactDetail(row.detail, secrets) });
  }
  return rows;
}

const VAULT_HEALTH_PATH = "/grpc.health.v1.Health/Check";
const FLOOD_TENANT = "4b8a2c1e-0000-8000-8000-0000000000c8";

function healthServing(body: Buffer): boolean {
  if (body.length < 7) return false;
  const length = body.readUInt32BE(1);
  const payload = body.subarray(5, 5 + length);
  return payload[0] === 0x08 && payload[1] === 1;
}

function pause(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function floodCheck(
  vaultUrl: string,
  who: { identity: string; token: string },
  opts?: { calls?: number; concurrency?: number; healthWaitMs?: number },
): Promise<{ ok: boolean; detail: string }> {
  const calls = opts?.calls ?? 200;
  const concurrency = opts?.concurrency ?? 8;
  const healthWaitMs = opts?.healthWaitMs ?? 5000;
  let next = 0;
  const put = async (): Promise<void> => {
    try {
      await putCredential(
        vaultUrl,
        { identity: who.identity, token: `wrong-${randomBytes(8).toString("hex")}` },
        {
          tenantId: FLOOD_TENANT,
          serviceId: randomUUID(),
          authScheme: 1,
          value: Buffer.from("flood"),
          headerName: "x-flood-key",
          callerActorId: "flood-probe",
          targetUrl: "http://flood.fake.test",
        },
      );
    } catch {
      // A wrong token may be refused, or the call may fail: the check only measures the vault after the load.
    }
  };
  const workers: Promise<void>[] = [];
  for (let i = 0; i < Math.min(concurrency, calls); i += 1) {
    workers.push(
      (async () => {
        for (;;) {
          const index = next;
          next += 1;
          if (index >= calls) return;
          await put();
        }
      })(),
    );
  }
  await Promise.all(workers);

  const deadline = Date.now() + healthWaitMs;
  let reason: string | undefined;
  for (;;) {
    try {
      const answer = await callVault(vaultUrl, null, EMPTY_MESSAGE, { path: VAULT_HEALTH_PATH });
      if (answer.grpcStatus === 0 && healthServing(answer.body)) {
        return { ok: true, detail: `serving after ${calls} wrong-token calls` };
      }
      reason = "health did not report SERVING";
    } catch {
      reason = "health unreachable";
    }
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    await pause(Math.min(50, remaining));
  }
  const finalReason = reason ?? "health did not report SERVING";
  return { ok: false, detail: `not serving within ${healthWaitMs} ms (${finalReason})` };
}

const FLOOD_CHECK = "the vault serves after a wrong-token flood";
const CANARY_CHECK = "a call to a name that resolves to loopback is refused";

const OIDC_SUITE_NAMES: readonly string[] = oidcContract("http://127.0.0.1:1", {
  clientId: "",
  clientSecret: "",
  redirectUri: "",
  username: "",
  password: "",
  organization: "",
  groups: [],
}).map((check) => check.name);

const EGRESS_SUITE_NAMES: readonly string[] = egressContract({
  brokerUrl: "",
  proxyUrl: "",
  vaultUrl: "",
  brokerServiceToken: "",
  vaultAdmin: { identity: "", token: "" },
  vaultDenied: { identity: "", token: "" },
  tenantId: "",
  echo: { serviceId: "", targetUrl: "" },
}).map((check) => check.name);

const EXTRA_SUITE_NAMES: readonly string[] = STACK_EXTRA_CHECKS.filter(
  (name) => name !== FLOOD_CHECK && name !== CANARY_CHECK,
);

function suiteNames(suite: ContractRow["suite"]): readonly string[] {
  if (suite === "oidc") return OIDC_SUITE_NAMES;
  if (suite === "egress") return EGRESS_SUITE_NAMES;
  return EXTRA_SUITE_NAMES;
}

export function contractProblems(
  rows: readonly ContractRow[],
  wants: readonly { suite: ContractRow["suite"]; names?: readonly string[] }[],
): string[] {
  const problems: string[] = [];
  for (const want of wants) {
    for (const name of want.names ?? suiteNames(want.suite)) {
      let last: ContractRow | undefined;
      for (const row of rows) {
        if (row.suite === want.suite && row.name === name) last = row;
      }
      if (last === undefined) problems.push(`${name}: no row`);
      else if (!last.ok) problems.push(`${name}: ${last.detail}`);
    }
  }
  return problems;
}

export function summaryLines(rows: readonly ContractRow[]): string[] {
  return rows.map(
    (row) => `${row.ok ? "ok" : "not ok"} ${row.suite}: ${row.name} (${row.detail})`,
  );
}

const RUN_MODES = ["run", "flood", "bracket", "summary", "checks"] as const;
const VERDICT_NAMES = ["oidc", "egress", "exit12", "exit19", "c4"] as const;
const GENERAL_USAGE = "usage: contracts.ts run, flood, bracket, summary, checks or verdict <name>\n";
const VERDICT_USAGE = "usage: contracts.ts verdict oidc, egress, exit12, exit19 or c4\n";

type RunMode = (typeof RUN_MODES)[number];
type VerdictName = (typeof VERDICT_NAMES)[number];

function isRunMode(mode: string | undefined): mode is RunMode {
  return mode !== undefined && (RUN_MODES as readonly string[]).includes(mode);
}

function isVerdictName(name: string | undefined): name is VerdictName {
  return name !== undefined && (VERDICT_NAMES as readonly string[]).includes(name);
}

function isContractRow(value: unknown): value is ContractRow {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return (
    (row["suite"] === "oidc" || row["suite"] === "egress" || row["suite"] === "extra") &&
    typeof row["name"] === "string" &&
    typeof row["ok"] === "boolean" &&
    typeof row["detail"] === "string"
  );
}

function readContractReport(dir: string): ContractRow[] {
  const path = join(dir, STACK_CONTRACT_REPORT);
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw new Error(`${path}: not a readable contract report`);
  }
  if (!Array.isArray(parsed) || !parsed.every(isContractRow)) {
    throw new Error(`${path}: not a readable contract report`);
  }
  return parsed as ContractRow[];
}

const STACK_DIR_DEFAULT = "/run/stack-e2e";
const KEYCLOAK_BACKCHANNEL = "http://keycloak:8080";
const FLOOD_VAULT_URL = "http://mintkey-vault:8084";
const FLOOD_IDENTITY = "svcid_ursitoare";
const FLOOD_WRONG_TOKEN = "wrong";
const CHECKS_EXCLUDED: readonly string[] = ["ursitoare"];

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function reportPath(dir: string): string {
  return join(dir, STACK_CONTRACT_REPORT);
}

function replaceFloodRow(rows: ContractRow[], row: ContractRow): void {
  const index = rows.findIndex((entry) => entry.suite === "extra" && entry.name === FLOOD_CHECK);
  if (index < 0) rows.push(row);
  else rows[index] = row;
}

function stateDirectory(env: Env): string {
  return env["STACK_DIR"] ?? STACK_DIR_DEFAULT;
}

async function runMode(
  env: Env,
  io: MainIo,
  runChecks: typeof runStackContracts,
): Promise<number> {
  const dir = runDirectory(env);
  if (dir === null) {
    io.stderr("run: STACK_OUT and STACK_RUN are not set\n");
    return 1;
  }
  const stack = stateDirectory(env);
  let target: StackContractTarget;
  let extra: ExtraCheckDeps;
  try {
    target = stackContractTarget(stack, readUsers(stack));
    extra = { keycloakBackchannel: KEYCLOAK_BACKCHANNEL, callerSecrets: readClients(stack) };
  } catch {
    io.stderr("run: the state directory is unreadable\n");
    return 1;
  }
  const rows = await runChecks(target, extra, { flood: false });
  const notOk = rows.filter((row) => !row.ok).length;
  io.stdout(`contracts: ${rows.length} rows, ${notOk} not ok\n`);
  writeRunFile(reportPath(dir), JSON.stringify(rows));
  return 0;
}

async function floodMode(
  env: Env,
  io: MainIo,
  flood: typeof floodCheck,
): Promise<number> {
  const dir = runDirectory(env);
  if (dir === null) {
    io.stderr("flood: STACK_OUT and STACK_RUN are not set\n");
    return 1;
  }
  try {
    readUsers(stateDirectory(env));
  } catch {
    io.stderr("flood: the state directory is unreadable\n");
    return 1;
  }
  let rows: ContractRow[];
  try {
    rows = readContractReport(dir);
  } catch (error) {
    io.stderr(`flood: ${errorMessage(error)}\n`);
    return 1;
  }
  const outcome = await flood(FLOOD_VAULT_URL, { identity: FLOOD_IDENTITY, token: FLOOD_WRONG_TOKEN });
  replaceFloodRow(rows, { suite: "extra", name: FLOOD_CHECK, ok: outcome.ok, detail: outcome.detail });
  writeRunFile(reportPath(dir), JSON.stringify(rows));
  io.stdout(`contracts: flood row ${outcome.ok ? "ok" : "not ok"}\n`);
  return 0;
}

function bracketMode(env: Env, io: MainIo): number {
  const dir = runDirectory(env);
  if (dir === null) {
    io.stderr("bracket: STACK_OUT and STACK_RUN are not set\n");
    return 1;
  }
  let rows: ContractRow[];
  try {
    rows = readContractReport(dir);
  } catch (error) {
    io.stderr(`bracket: ${errorMessage(error)}\n`);
    return 1;
  }
  const index = rows.findIndex((entry) => entry.suite === "extra" && entry.name === FLOOD_CHECK);
  if (index < 0) {
    io.stderr("bracket: the report has no flood row\n");
    return 1;
  }
  let before: ContainerSnapshot[];
  let after: ContainerSnapshot[];
  try {
    before = readSnapshot(join(dir, "flood-before.json"));
    after = readSnapshot(join(dir, "flood-after.json"));
  } catch (error) {
    io.stderr(`bracket: ${errorMessage(error)}\n`);
    return 1;
  }
  const problems = restartProblems(before, after, { exclude: [] });
  if (problems.length > 0) {
    rows[index] = {
      suite: "extra",
      name: FLOOD_CHECK,
      ok: false,
      detail: `restart or OOM kill: ${problems.join("; ")}`,
    };
  }
  writeRunFile(reportPath(dir), JSON.stringify(rows));
  io.stdout(`contracts: bracket ${problems.length} problems\n`);
  return 0;
}

function summaryMode(env: Env, io: MainIo): number {
  const dir = runDirectory(env);
  if (dir === null) {
    io.stderr("summary: STACK_OUT and STACK_RUN are not set\n");
    return 1;
  }
  let rows: ContractRow[];
  try {
    rows = readContractReport(dir);
  } catch (error) {
    io.stderr(`summary: ${errorMessage(error)}\n`);
    return 1;
  }
  for (const line of summaryLines(rows)) io.stdout(`${line}\n`);
  return 0;
}

function checksMode(env: Env, io: MainIo): number {
  const dir = runDirectory(env);
  if (dir === null) {
    io.stderr("checks: STACK_OUT and STACK_RUN are not set\n");
    return 1;
  }
  const lines: string[] = [];
  let failed = false;
  try {
    lines.push(...summaryLines(readContractReport(dir)));
  } catch (error) {
    lines.push(`contracts: ${errorMessage(error)}`);
    failed = true;
  }
  let before: ContainerSnapshot[] | undefined;
  let after: ContainerSnapshot[] | undefined;
  try {
    before = readSnapshot(join(dir, "before.json"));
    after = readSnapshot(join(dir, "after.json"));
  } catch (error) {
    lines.push(`snapshot: ${errorMessage(error)}`);
    failed = true;
  }
  if (before !== undefined) lines.push(limitSummary(before));
  if (before !== undefined && after !== undefined) {
    const problems = restartProblems(before, after, { exclude: CHECKS_EXCLUDED });
    if (problems.length === 0) {
      lines.push("restarts: none; no OOM kill");
    } else {
      lines.push(`restarts: ${problems.join("; ")}`);
      failed = true;
    }
  }
  try {
    writeRunFile(join(dir, "summary.txt"), `${lines.join("\n")}\n`);
  } catch {
    failed = true;
  }
  try {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isFile()) chmodSync(join(dir, entry.name), 0o600);
    }
  } catch {
    failed = true;
  }
  for (const line of lines) io.stdout(`${line}\n`);
  return failed ? 1 : 0;
}

export async function contractsMain(
  argv: readonly string[],
  io: MainIo,
  opts?: { env?: Env; runChecks?: typeof runStackContracts; flood?: typeof floodCheck },
): Promise<number> {
  const env = opts?.env ?? process.env;
  const mode = argv[0];
  if (mode === "verdict") {
    const name = argv[1];
    if (!isVerdictName(name)) {
      io.stderr(VERDICT_USAGE);
      return 64;
    }
    const dir = runDirectory(env);
    if (dir === null) {
      io.stderr("verdict: STACK_OUT and STACK_RUN are not set\n");
      return 1;
    }
    let rows: ContractRow[];
    try {
      rows = readContractReport(dir);
    } catch (error) {
      io.stderr(`verdict: ${error instanceof Error ? error.message : "not a readable contract report"}\n`);
      return 1;
    }
    if (name === "oidc" || name === "egress") {
      const problems = contractProblems(rows, [{ suite: name }]);
      if (problems.length === 0) {
        io.stdout(`${name}: ok\n`);
        return 0;
      }
      for (const problem of problems) io.stdout(`${name}: ${problem}\n`);
      return 1;
    }
    if (name === "exit12") {
      const problems = contractProblems(rows, EXIT_ROWS[12]);
      if (problems.length === 0) {
        io.stdout("exit12: ok\n");
        return 0;
      }
      for (const problem of problems) io.stdout(`exit12: ${problem}\n`);
      return 1;
    }
    if (name === "exit19") {
      const problems = contractProblems(rows, EXIT_ROWS[19]);
      if (problems.length === 0) {
        io.stdout("exit19: ok\n");
        return 0;
      }
      for (const problem of problems) io.stdout(`exit19: ${problem}\n`);
      return 1;
    }
    if (name === "c4") {
      let canary: ContractRow | undefined;
      for (const row of rows) {
        if (row.suite === "extra" && row.name === CANARY_CHECK) canary = row;
      }
      if (canary === undefined) {
        io.stderr("verdict: the report has no canary row\n");
        return 1;
      }
      io.stdout(`c4: ${canary.ok ? "ok" : "not ok"} (${canary.detail})\n`);
      return canary.ok ? 0 : 1;
    }
    throw new Error("not implemented");
  }
  if (!isRunMode(mode)) {
    io.stderr(GENERAL_USAGE);
    return 64;
  }
  const runChecks = opts?.runChecks ?? runStackContracts;
  const flood = opts?.flood ?? floodCheck;
  if (mode === "run") return runMode(env, io, runChecks);
  if (mode === "flood") return floodMode(env, io, flood);
  if (mode === "bracket") return bracketMode(env, io);
  if (mode === "summary") return summaryMode(env, io);
  return checksMode(env, io);
}

// Run as a script by the steps in scripts/stack-e2e.d. The exit is explicit: an open socket of a check must not keep the
// step waiting.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const code = await contractsMain(process.argv.slice(2), {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  });
  process.exit(code);
}
