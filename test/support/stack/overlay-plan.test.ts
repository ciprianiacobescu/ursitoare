import assert from "node:assert/strict";
import { test } from "node:test";

import type { OverlayUser } from "./project.ts";
import type { AdminState, RealmOverlay } from "./keycloak-overlay.ts";
import { planOverlay, overlayGaps, stackOverlay } from "./keycloak-overlay.ts";

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: unknown };

function attempt<T>(call: () => T): Attempt<T> {
  try {
    return { ok: true, value: call() };
  } catch (error) {
    return { ok: false, thrown: error };
  }
}

function valueOf<T>(result: Attempt<T>): T {
  if (!result.ok) {
    assert.fail(`the call threw: ${String(result.thrown)}`);
  }
  return result.value;
}

function item<T>(arr: readonly T[], i: number): T {
  return arr[i] as T;
}

const FIXTURE_USERS: Readonly<Record<string, OverlayUser>> = {
  alice: { username: "alice", password: "1f89b6a283320dfa86d95b9e194b9c95", displayName: "Alice Example", tenantName: "E2E tenant", organization: "org-a", groups: ["ursitoare-authors", "team-finance"], capabilities: ["test_flow"] },
  bob: { username: "bob", password: "7360b7bf16e5358e472a76d718f08ed7", displayName: "Bob Example", tenantName: "E2E tenant", organization: "org-a", groups: ["ursitoare-approvers", "team-finance"], capabilities: ["read_registry"] },
  carol: { username: "carol", password: "f1eac2cdfa35a8822c7036cb9ac53339", displayName: "Carol Example", tenantName: "E2E tenant", organization: "org-a", groups: ["ursitoare-admins"], capabilities: ["manage_users_roles"] },
  mallory: { username: "mallory", password: "ac8842a6ba0f937e51278d4256186b1c", displayName: "Mallory Example", tenantName: "Tenant B", organization: "org-b", groups: ["ursitoare-authors"], capabilities: ["test_flow"] },
};

const CLIENT_SECRETS = {
  "e2e-mcp-caller": "9d0257575b8418cc8fc7cac3e97d1af6",
  "e2e-plain-caller": "c1ce7f7d218b059db107436581622393",
} as const;

function userBody(u: OverlayUser): Record<string, unknown> {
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

function clientBody(clientId: string, secret: string, mcpAudience: boolean): Record<string, unknown> {
  return {
    clientId,
    protocol: "openid-connect",
    enabled: true,
    publicClient: false,
    clientAuthenticatorType: "client-secret",
    secret,
    standardFlowEnabled: false,
    implicitFlowEnabled: false,
    directAccessGrantsEnabled: false,
    serviceAccountsEnabled: true,
    protocolMappers: mcpAudience
      ? [{ name: "ursitoare-mcp-audience", protocol: "openid-connect", protocolMapper: "oidc-audience-mapper", config: { "included.custom.audience": "ursitoare-mcp", "access.token.claim": "true" } }]
      : [],
  };
}

function stateB(): AdminState {
  return {
    groups: [
      { id: "g1", name: "ursitoare-admins" },
      { id: "g2", name: "ursitoare-authors" },
      { id: "g3", name: "team-default" },
    ],
    organizations: [{ id: "o1", alias: "home", members: ["owner"] }],
    users: [{ id: "u1", username: "owner", groups: ["ursitoare-admins", "ursitoare-authors", "team-default"] }],
    clients: ["ursitoare-engine", "ursitoare-mcp"],
  };
}

function stateFull(): AdminState {
  return {
    groups: [
      { id: "g1", name: "ursitoare-admins" },
      { id: "g2", name: "ursitoare-authors" },
      { id: "g3", name: "team-default" },
      { id: "g-team-finance", name: "team-finance" },
      { id: "g-ursitoare-approvers", name: "ursitoare-approvers" },
    ],
    organizations: [
      { id: "o1", alias: "home", members: ["owner"] },
      { id: "o-org-a", alias: "org-a", members: ["alice", "bob", "carol"] },
      { id: "o-org-b", alias: "org-b", members: ["mallory"] },
    ],
    users: [
      { id: "u1", username: "owner", groups: ["ursitoare-admins", "ursitoare-authors", "team-default"] },
      { id: "u-alice", username: "alice", groups: ["ursitoare-authors", "team-finance"] },
      { id: "u-bob", username: "bob", groups: ["ursitoare-approvers", "team-finance"] },
      { id: "u-carol", username: "carol", groups: ["ursitoare-admins"] },
      { id: "u-mallory", username: "mallory", groups: ["ursitoare-authors"] },
    ],
    clients: ["ursitoare-engine", "ursitoare-mcp", "e2e-mcp-caller", "e2e-plain-caller"],
  };
}

test("C-9920f974 stackOverlay lists what the base realm lacks", () => {
  assert.equal(typeof stackOverlay, "function");
  const overlay = valueOf(attempt(() => stackOverlay(FIXTURE_USERS, CLIENT_SECRETS)));
  assert.deepEqual([...overlay.groups], ["team-finance", "ursitoare-approvers"]);
  assert.deepEqual([...overlay.organizations], ["org-a", "org-b"]);
  assert.deepEqual(overlay.users.map((u) => u.username), ["alice", "bob", "carol", "mallory"]);
  assert.equal(overlay.clients.length, 2);
  assert.equal(item(overlay.clients, 0).clientId, "e2e-mcp-caller");
  assert.equal(item(overlay.clients, 0).mcpAudience, true);
  assert.equal(item(overlay.clients, 0).secret, "9d0257575b8418cc8fc7cac3e97d1af6");
  assert.equal(item(overlay.clients, 1).clientId, "e2e-plain-caller");
  assert.equal(item(overlay.clients, 1).mcpAudience, false);
  assert.equal(item(overlay.clients, 1).secret, "c1ce7f7d218b059db107436581622393");

  const zedUsers: Readonly<Record<string, OverlayUser>> = {
    zed: { username: "zed", password: "p", displayName: "Zed", tenantName: "t", organization: "org-b", groups: ["team-x", "ursitoare-admins", "team-x"], capabilities: [] },
  };
  const overlay2 = valueOf(attempt(() => stackOverlay(zedUsers, CLIENT_SECRETS)));
  assert.deepEqual([...overlay2.groups], ["team-x"]);
  assert.deepEqual([...overlay2.organizations], ["org-b"]);
  assert.equal(overlay2.users.length, 1);

  const overlay3 = valueOf(attempt(() => stackOverlay({}, CLIENT_SECRETS)));
  assert.deepEqual([...overlay3.groups], []);
  assert.deepEqual([...overlay3.organizations], []);
  assert.deepEqual([...overlay3.users], []);
  assert.equal(overlay3.clients.length, 2);
});

test("C-5dd23c67 planOverlay answers only what is missing, in creation order", () => {
  assert.equal(typeof planOverlay, "function");
  assert.equal(typeof overlayGaps, "function");
  const overlay = valueOf(attempt(() => stackOverlay(FIXTURE_USERS, CLIENT_SECRETS)));

  // P1
  const p1 = valueOf(attempt(() => planOverlay(stateB(), overlay)));
  assert.equal(p1.length, 10);
  assert.deepEqual(p1[0], { method: "POST", path: "/admin/realms/ursitoare/groups", body: { name: "team-finance" } });
  assert.deepEqual(p1[1], { method: "POST", path: "/admin/realms/ursitoare/groups", body: { name: "ursitoare-approvers" } });
  const p1gaps = valueOf(attempt(() => overlayGaps(stateB(), overlay)));
  assert.deepEqual(p1gaps, [
    "group team-finance",
    "group ursitoare-approvers",
    "organization org-a",
    "organization org-b",
    "client e2e-mcp-caller",
    "client e2e-plain-caller",
    "user alice",
    "user bob",
    "user carol",
    "user mallory",
  ]);

  // P2
  const p2 = valueOf(attempt(() => planOverlay(stateFull(), overlay)));
  assert.deepEqual(p2, []);
  const p2gaps = valueOf(attempt(() => overlayGaps(stateFull(), overlay)));
  assert.deepEqual(p2gaps, []);

  // P3
  const st3 = stateFull();
  item(st3.organizations, 2).members = [];
  const p3 = valueOf(attempt(() => planOverlay(st3, overlay)));
  assert.deepEqual(p3, [{ method: "POST", path: "/admin/realms/ursitoare/organizations/o-org-b/members", body: "u-mallory" }]);
  const p3gaps = valueOf(attempt(() => overlayGaps(st3, overlay)));
  assert.deepEqual(p3gaps, ["user mallory in organization org-b"]);

  // P4
  const st4 = stateFull();
  item(st4.users, 1).groups = ["ursitoare-authors"];
  const p4 = valueOf(attempt(() => planOverlay(st4, overlay)));
  assert.deepEqual(p4, [{ method: "PUT", path: "/admin/realms/ursitoare/users/u-alice/groups/g-team-finance", body: null }]);
  const p4gaps = valueOf(attempt(() => overlayGaps(st4, overlay)));
  assert.deepEqual(p4gaps, ["user alice in group team-finance"]);

  // P5
  const st5 = stateFull();
  item(st5.users, 2).groups = ["ursitoare-approvers", "team-finance", "extra"];
  const p5 = valueOf(attempt(() => planOverlay(st5, overlay)));
  assert.deepEqual(p5, []);
  const p5gaps = valueOf(attempt(() => overlayGaps(st5, overlay)));
  assert.deepEqual(p5gaps, []);

  // P6
  const st6: AdminState = {
    groups: [
      { id: "g1", name: "ursitoare-admins" },
      { id: "g2", name: "ursitoare-authors" },
      { id: "g3", name: "team-default" },
      { id: "g-team-finance", name: "team-finance" },
      { id: "g-ursitoare-approvers", name: "ursitoare-approvers" },
    ],
    organizations: [
      { id: "o1", alias: "home", members: ["owner"] },
      { id: "o-org-a", alias: "org-a", members: [] },
    ],
    users: [
      { id: "u1", username: "owner", groups: ["ursitoare-admins", "ursitoare-authors", "team-default"] },
      { id: "u-alice", username: "alice", groups: ["ursitoare-authors", "team-finance"] },
    ],
    clients: ["ursitoare-engine", "ursitoare-mcp"],
  };
  const p6 = valueOf(attempt(() => planOverlay(st6, overlay)));
  // organizations org-b, clients x2, users bob/carol/mallory, then member request alice
  assert.deepEqual(item(p6, 0), { method: "POST", path: "/admin/realms/ursitoare/organizations", body: { name: "org-b", alias: "org-b", enabled: true, domains: [] } });
  assert.deepEqual(item(p6, 1), { method: "POST", path: "/admin/realms/ursitoare/clients", body: clientBody("e2e-mcp-caller", "9d0257575b8418cc8fc7cac3e97d1af6", true) });
  assert.deepEqual(item(p6, 2), { method: "POST", path: "/admin/realms/ursitoare/clients", body: clientBody("e2e-plain-caller", "c1ce7f7d218b059db107436581622393", false) });
  assert.deepEqual(item(p6, 3), { method: "POST", path: "/admin/realms/ursitoare/users", body: userBody(FIXTURE_USERS.bob as OverlayUser) });
  assert.deepEqual(item(p6, 4), { method: "POST", path: "/admin/realms/ursitoare/users", body: userBody(FIXTURE_USERS.carol as OverlayUser) });
  // mallory is 5th create? Actually bob, carol, mallory = 3 users -> indices 3,4,5, then member 6
  assert.equal(p6.length, 7);
  assert.deepEqual(item(p6, 5), { method: "POST", path: "/admin/realms/ursitoare/users", body: userBody(FIXTURE_USERS.mallory as OverlayUser) });
  assert.deepEqual(item(p6, 6), { method: "POST", path: "/admin/realms/ursitoare/organizations/o-org-a/members", body: "u-alice" });
  const p6gaps = valueOf(attempt(() => overlayGaps(st6, overlay)));
  assert.deepEqual(p6gaps, [
    "organization org-b",
    "client e2e-mcp-caller",
    "client e2e-plain-caller",
    "user alice in organization org-a",
    "user bob",
    "user carol",
    "user mallory",
  ]);

  // P7
  const aliceUser = FIXTURE_USERS.alice as OverlayUser;
  const overlayNope: RealmOverlay = {
    groups: [],
    organizations: overlay.organizations,
    users: [{ ...aliceUser, groups: ["nope"] }],
    clients: overlay.clients,
  };
  let thrown: unknown;
  try {
    planOverlay(stateB(), overlayNope);
  } catch (e) {
    thrown = e;
  }
  assert.ok(thrown instanceof Error);
  assert.equal((thrown as Error).message, "group nope is neither in the realm nor in the overlay");
});
