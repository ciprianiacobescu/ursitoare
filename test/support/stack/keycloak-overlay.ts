// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { OverlayUser } from "./project.ts";
import { REALM_GROUPS } from "../../deploy/realm.ts";

export const MAX_OVERLAY_ROUNDS: number = 0;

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

export async function readAdminState(_deps: AdminDeps): Promise<AdminState> {
  throw new Error("not implemented");
}

export async function applyRealmOverlay(
  _deps: AdminDeps,
  _overlay: RealmOverlay,
): Promise<{ applied: number }> {
  throw new Error("not implemented");
}

export function stackAdminDeps(_dir: string): AdminDeps {
  throw new Error("not implemented");
}

export async function overlayMain(
  _argv: readonly string[],
  _io: { stdout(text: string): void; stderr(text: string): void },
  _opts?: { dir?: string; adminBaseUrl?: string; fetch?: typeof fetch },
): Promise<number> {
  throw new Error("not implemented");
}
