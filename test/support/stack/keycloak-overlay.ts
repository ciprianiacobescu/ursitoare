// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import type { OverlayUser } from "./project.ts";
import { readClients, readUsers } from "./project.ts";
import { REALM_GROUPS } from "../../deploy/realm.ts";

export const MAX_OVERLAY_ROUNDS: number = 3;

export interface RealmOverlay {
  groups: readonly string[];
  organizations: readonly string[];
  users: readonly OverlayUser[];
  clients: readonly { clientId: string; secret: string; mcpAudience: boolean }[];
}

export function stackOverlay(
  users: Readonly<Record<string, OverlayUser>>,
  clientSecrets: Readonly<Record<"e2e-mcp-caller" | "e2e-plain-caller", string>>,
): RealmOverlay {
  const userVals = Object.values(users) as OverlayUser[];
  const groupSet = new Set<string>();
  for (const u of userVals) for (const g of u.groups) groupSet.add(g);
  const groups = [...groupSet].filter((g) => !REALM_GROUPS.includes(g)).sort();
  const orgSet = new Set(userVals.map((u) => u.organization));
  const organizations = [...orgSet].sort();
  const clients = [
    { clientId: "e2e-mcp-caller", secret: clientSecrets["e2e-mcp-caller"], mcpAudience: true },
    { clientId: "e2e-plain-caller", secret: clientSecrets["e2e-plain-caller"], mcpAudience: false },
  ];
  return { groups, organizations, users: userVals, clients };
}

export interface AdminState {
  groups: { id: string; name: string }[];
  organizations: { id: string; alias: string; members: string[] }[];
  users: { id: string; username: string; groups: string[] }[];
  clients: string[];
}

export type OverlayRequest = { method: "POST" | "PUT"; path: string; body: unknown };

function userRequestBody(u: OverlayUser): Record<string, unknown> {
  const parts = u.displayName.split(" ");
  return {
    username: u.username,
    enabled: true,
    emailVerified: true,
    firstName: parts[0],
    lastName: parts.slice(1).join(" "),
    email: `${u.username}@example.invalid`,
    credentials: [{ type: "password", value: u.password, temporary: false }],
    groups: u.groups.map((g) => `/${g}`),
  };
}

function clientRequestBody(c: { clientId: string; secret: string; mcpAudience: boolean }): Record<string, unknown> {
  return {
    clientId: c.clientId,
    protocol: "openid-connect",
    enabled: true,
    publicClient: false,
    clientAuthenticatorType: "client-secret",
    secret: c.secret,
    standardFlowEnabled: false,
    implicitFlowEnabled: false,
    directAccessGrantsEnabled: false,
    serviceAccountsEnabled: true,
    protocolMappers: c.mcpAudience
      ? [{ name: "ursitoare-mcp-audience", protocol: "openid-connect", protocolMapper: "oidc-audience-mapper", config: { "included.custom.audience": "ursitoare-mcp", "access.token.claim": "true" } }]
      : [],
  };
}

export function planOverlay(state: AdminState, overlay: RealmOverlay): OverlayRequest[] {
  const stateGroupNames = new Set(state.groups.map((g) => g.name));
  const overlayGroupNames = new Set(overlay.groups);
  for (const u of overlay.users) {
    for (const g of u.groups) {
      if (!stateGroupNames.has(g) && !overlayGroupNames.has(g)) {
        throw new Error(`group ${g} is neither in the realm nor in the overlay`);
      }
    }
  }

  const requests: OverlayRequest[] = [];

  const missingGroups = overlay.groups.filter((g) => !stateGroupNames.has(g));
  for (const g of missingGroups) {
    requests.push({ method: "POST", path: "/admin/realms/ursitoare/groups", body: { name: g } });
  }

  const stateOrgAliases = new Set(state.organizations.map((o) => o.alias));
  const missingOrgs = overlay.organizations.filter((a) => !stateOrgAliases.has(a));
  for (const alias of missingOrgs) {
    requests.push({ method: "POST", path: "/admin/realms/ursitoare/organizations", body: { name: alias, alias, enabled: true, domains: [] } });
  }

  const stateClients = new Set(state.clients);
  const missingClients = overlay.clients.filter((c) => !stateClients.has(c.clientId));
  for (const c of missingClients) {
    requests.push({ method: "POST", path: "/admin/realms/ursitoare/clients", body: clientRequestBody(c) });
  }

  const stateUsersByUsername = new Map(state.users.map((u) => [u.username, u]));
  const missingUsers = overlay.users.filter((u) => !stateUsersByUsername.has(u.username));
  for (const u of missingUsers) {
    requests.push({ method: "POST", path: "/admin/realms/ursitoare/users", body: userRequestBody(u) });
  }

  for (const u of overlay.users) {
    const stateUser = stateUsersByUsername.get(u.username);
    if (!stateUser) continue;
    const seen = new Set<string>();
    for (const g of u.groups) {
      if (seen.has(g)) continue;
      seen.add(g);
      const sg = state.groups.find((x) => x.name === g);
      if (sg && !stateUser.groups.includes(g)) {
        requests.push({ method: "PUT", path: `/admin/realms/ursitoare/users/${stateUser.id}/groups/${sg.id}`, body: null });
      }
    }
  }

  for (const u of overlay.users) {
    const stateUser = stateUsersByUsername.get(u.username);
    if (!stateUser) continue;
    const org = state.organizations.find((o) => o.alias === u.organization);
    if (!org) continue;
    if (!org.members.includes(u.username)) {
      requests.push({ method: "POST", path: `/admin/realms/ursitoare/organizations/${org.id}/members`, body: stateUser.id });
    }
  }

  return requests;
}

export function overlayGaps(state: AdminState, overlay: RealmOverlay): string[] {
  const gaps: string[] = [];
  const stateGroupNames = new Set(state.groups.map((g) => g.name));
  for (const g of overlay.groups) {
    if (!stateGroupNames.has(g)) gaps.push(`group ${g}`);
  }
  const stateOrgAliases = new Set(state.organizations.map((o) => o.alias));
  for (const a of overlay.organizations) {
    if (!stateOrgAliases.has(a)) gaps.push(`organization ${a}`);
  }
  const stateClients = new Set(state.clients);
  for (const c of overlay.clients) {
    if (!stateClients.has(c.clientId)) gaps.push(`client ${c.clientId}`);
  }
  const stateUsersByUsername = new Map(state.users.map((u) => [u.username, u]));
  for (const u of overlay.users) {
    const su = stateUsersByUsername.get(u.username);
    if (!su) {
      gaps.push(`user ${u.username}`);
      continue;
    }
    const seen = new Set<string>();
    for (const g of u.groups) {
      if (seen.has(g)) continue;
      seen.add(g);
      const sg = state.groups.find((x) => x.name === g);
      if (sg && !su.groups.includes(g)) {
        gaps.push(`user ${u.username} in group ${g}`);
      }
    }
    const org = state.organizations.find((o) => o.alias === u.organization);
    if (org && !org.members.includes(u.username)) {
      gaps.push(`user ${u.username} in organization ${u.organization}`);
    }
  }
  return gaps;
}

export interface AdminDeps {
  adminBaseUrl: string;
  adminUser: string;
  adminPassword: string;
  fetch?: typeof fetch;
  requestTimeoutMs?: number;
}

const REALM_PATH = "/admin/realms/ursitoare";
const TOKEN_STEP = "the admin token request";

async function send(deps: AdminDeps, step: string, url: string, init: RequestInit): Promise<Response> {
  const doFetch = deps.fetch ?? fetch;
  try {
    return await doFetch(url, { ...init, signal: AbortSignal.timeout(deps.requestTimeoutMs ?? 30000) });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    throw new Error(`overlay: ${step} ${name === "TimeoutError" || name === "AbortError" ? "timed out" : "could not be sent"}`, { cause: error });
  }
}

async function readJson(res: Response): Promise<unknown> {
  try {
    return (await res.json()) as unknown;
  } catch {
    return undefined;
  }
}

async function fetchToken(deps: AdminDeps): Promise<string> {
  const body = new URLSearchParams({
    grant_type: "password",
    client_id: "admin-cli",
    username: deps.adminUser,
    password: deps.adminPassword,
  }).toString();
  const res = await send(deps, TOKEN_STEP, `${deps.adminBaseUrl}/realms/master/protocol/openid-connect/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) throw new Error(`overlay: ${TOKEN_STEP} answered ${res.status}`);
  const parsed = (await readJson(res)) as { access_token?: unknown } | null | undefined;
  const token = parsed?.access_token;
  if (typeof token !== "string" || token === "") throw new Error(`overlay: ${TOKEN_STEP} answered no access token`);
  return token;
}

async function readList(deps: AdminDeps, token: string, path: string): Promise<Record<string, unknown>[]> {
  const step = `GET ${path}`;
  const res = await send(deps, step, `${deps.adminBaseUrl}${path}`, { method: "GET", headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`overlay: ${step} answered ${res.status}`);
  const parsed = await readJson(res);
  if (!Array.isArray(parsed)) throw new Error(`overlay: ${step} answered a body that is not a list`);
  return parsed as Record<string, unknown>[];
}

function text(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  return typeof value === "string" ? value : "";
}

async function readWithToken(deps: AdminDeps, token: string): Promise<AdminState> {
  const groups = (await readList(deps, token, `${REALM_PATH}/groups?first=0&max=1000`)).map((g) => ({ id: text(g, "id"), name: text(g, "name") }));
  const orgRows = await readList(deps, token, `${REALM_PATH}/organizations?first=0&max=1000`);
  const organizations: AdminState["organizations"] = [];
  for (const o of orgRows) {
    const id = text(o, "id");
    const members = await readList(deps, token, `${REALM_PATH}/organizations/${id}/members?first=0&max=1000`);
    organizations.push({ id, alias: text(o, "alias"), members: members.map((m) => text(m, "username")) });
  }
  const userRows = await readList(deps, token, `${REALM_PATH}/users?first=0&max=1000&briefRepresentation=true`);
  const users: AdminState["users"] = [];
  for (const u of userRows) {
    const id = text(u, "id");
    const memberOf = await readList(deps, token, `${REALM_PATH}/users/${id}/groups?briefRepresentation=true`);
    users.push({ id, username: text(u, "username"), groups: memberOf.map((g) => text(g, "name")) });
  }
  const clients = (await readList(deps, token, `${REALM_PATH}/clients?first=0&max=1000`)).map((c) => text(c, "clientId"));
  return { groups, organizations, users, clients };
}

export async function readAdminState(deps: AdminDeps): Promise<AdminState> {
  return readWithToken(deps, await fetchToken(deps));
}

async function write(deps: AdminDeps, token: string, request: OverlayRequest): Promise<boolean> {
  const step = `${request.method} ${request.path}`;
  const res = await send(deps, step, `${deps.adminBaseUrl}${request.path}`, {
    method: request.method,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    ...(request.body === null ? {} : { body: JSON.stringify(request.body) }),
  });
  if (res.status === 409 && request.method === "POST") return false;
  if (!res.ok) throw new Error(`overlay: ${step} answered ${res.status}`);
  return true;
}

export async function applyRealmOverlay(
  deps: AdminDeps,
  overlay: RealmOverlay,
): Promise<{ applied: number }> {
  let applied = 0;
  let gaps: string[] = [];
  for (let round = 1; round <= MAX_OVERLAY_ROUNDS; round += 1) {
    const token = await fetchToken(deps);
    const state = await readWithToken(deps, token);
    gaps = overlayGaps(state, overlay);
    if (gaps.length === 0) return { applied };
    for (const request of planOverlay(state, overlay)) {
      if (await write(deps, token, request)) applied += 1;
    }
  }
  throw new Error(`overlay: the realm still lacks ${gaps.join(", ")}`);
}

export function stackAdminDeps(dir: string): AdminDeps {
  const adminPassword = readFileSync(join(dir, "secrets", "keycloak_admin_password"), "utf8").replace(/\r?\n$/, "");
  return { adminBaseUrl: "http://keycloak:8080", adminUser: "admin", adminPassword };
}

export async function overlayMain(
  argv: readonly string[],
  io: { stdout(text: string): void; stderr(text: string): void },
  opts?: { dir?: string; adminBaseUrl?: string; fetch?: typeof fetch },
): Promise<number> {
  if (argv.length > 0) {
    io.stderr("usage: keycloak-overlay.ts\n");
    return 64;
  }
  try {
    const dir = opts?.dir ?? process.env.STACK_DIR ?? "/run/stack-e2e";
    const overlay = stackOverlay(readUsers(dir), readClients(dir));
    const base = stackAdminDeps(dir);
    const deps: AdminDeps = {
      ...base,
      ...(opts?.adminBaseUrl === undefined ? {} : { adminBaseUrl: opts.adminBaseUrl }),
      ...(opts?.fetch === undefined ? {} : { fetch: opts.fetch }),
    };
    const { applied } = await applyRealmOverlay(deps, overlay);
    io.stdout(`overlay: applied ${applied}\n`);
    return 0;
  } catch (error) {
    io.stderr(`overlay failed: ${error instanceof Error ? error.message : "unknown error"}\n`);
    return 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await overlayMain(process.argv.slice(2), {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  });
}
