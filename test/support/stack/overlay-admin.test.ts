import assert from "node:assert/strict";
import { test } from "node:test";

import type { OverlayUser } from "./project.ts";
import type { AdminDeps } from "./keycloak-overlay.ts";
import { MAX_OVERLAY_ROUNDS, applyRealmOverlay, readAdminState, stackOverlay } from "./keycloak-overlay.ts";
import type { FakeAdmin, FakeAdminOptions, RecordedRequest } from "./fake-admin.ts";
import { startFakeAdmin } from "./fake-admin.ts";

const ADMIN = "ADMIN";
const TOKEN = "tok-fake-admin-0001";
const REALM = "/admin/realms/ursitoare";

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

const SECRETS: readonly string[] = [
  ADMIN,
  "wrong-fixture",
  ...Object.values(FIXTURE_USERS).map((u) => u.password),
  ...Object.values(CLIENT_SECRETS),
];

function overlay() {
  return stackOverlay(FIXTURE_USERS, CLIENT_SECRETS);
}

function item<T>(arr: readonly T[], i: number): T {
  return arr[i] as T;
}

async function withFake<T>(opts: Partial<FakeAdminOptions>, body: (fake: FakeAdmin) => Promise<T>): Promise<T> {
  const started: { fake?: FakeAdmin } = {};
  await assert.doesNotReject(async () => {
    started.fake = await startFakeAdmin({ adminPassword: ADMIN, ...opts });
  });
  const fake = started.fake;
  assert.ok(fake, "the fake admin server started");
  try {
    return await body(fake);
  } finally {
    await fake.close();
  }
}

function depsFor(fake: FakeAdmin, extra: Partial<AdminDeps> = {}): AdminDeps {
  return { adminBaseUrl: fake.url, adminUser: "admin", adminPassword: ADMIN, ...extra };
}

function isToken(r: RecordedRequest): boolean {
  return r.path === "/realms/master/protocol/openid-connect/token";
}

function isWrite(r: RecordedRequest): boolean {
  return r.method !== "GET" && !isToken(r);
}

function urlOf(input: Parameters<typeof fetch>[0]): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

async function rejection(promise: Promise<unknown>): Promise<Error> {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof Error, "the call rejects with an Error");
  return caught;
}

function assertNoSecret(message: string): void {
  for (const s of SECRETS) {
    assert.equal(message.includes(s), false, "the message holds no password or secret");
  }
}

const F0 = {
  groups: [
    { id: "grp-0001", name: "ursitoare-admins" },
    { id: "grp-0002", name: "ursitoare-authors" },
    { id: "grp-0003", name: "team-default" },
  ],
  organizations: [{ id: "org-0005", alias: "home", members: ["owner"] }],
  users: [{ id: "usr-0004", username: "owner", groups: ["ursitoare-admins", "ursitoare-authors", "team-default"] }],
  clients: ["ursitoare-engine", "ursitoare-mcp"],
};

test("C-b5f086b2 applyRealmOverlay applies on a fresh realm then again", async () => {
  assert.equal(MAX_OVERLAY_ROUNDS, 3);
  await withFake({}, async (fake) => {
    const first = await applyRealmOverlay(depsFor(fake), overlay());
    assert.deepEqual(first, { applied: 14 });

    const snap = fake.snapshot();
    assert.deepEqual(snap.groups, ["ursitoare-admins", "ursitoare-authors", "team-default", "team-finance", "ursitoare-approvers"]);
    assert.deepEqual(snap.organizations, [
      { alias: "home", members: ["owner"] },
      { alias: "org-a", members: ["alice", "bob", "carol"] },
      { alias: "org-b", members: ["mallory"] },
    ]);
    const owner = item(snap.users, 0);
    assert.equal(owner.username, "owner");
    assert.deepEqual(owner.groups, ["ursitoare-admins", "ursitoare-authors", "team-default"]);
    assert.equal(owner.password, null);
    const expectedUsers: Record<string, string[]> = {
      alice: ["ursitoare-authors", "team-finance"],
      bob: ["ursitoare-approvers", "team-finance"],
      carol: ["ursitoare-admins"],
      mallory: ["ursitoare-authors"],
    };
    for (const [name, groups] of Object.entries(expectedUsers)) {
      const u = snap.users.find((x) => x.username === name);
      assert.ok(u, `user ${name} exists`);
      assert.deepEqual(u.groups, groups);
      assert.equal(u.password, (FIXTURE_USERS[name] as OverlayUser).password);
      assert.equal(u.email, `${name}@example.invalid`);
      assert.equal(u.firstName, `${name.charAt(0).toUpperCase()}${name.slice(1)}`);
      assert.equal(u.lastName, "Example");
    }
    assert.deepEqual(snap.clients, [
      { clientId: "ursitoare-engine", secret: null, serviceAccounts: false, standardFlow: true, audiences: [] },
      { clientId: "ursitoare-mcp", secret: null, serviceAccounts: false, standardFlow: true, audiences: [] },
      { clientId: "e2e-mcp-caller", secret: CLIENT_SECRETS["e2e-mcp-caller"], serviceAccounts: true, standardFlow: false, audiences: ["ursitoare-mcp"] },
      { clientId: "e2e-plain-caller", secret: CLIENT_SECRETS["e2e-plain-caller"], serviceAccounts: true, standardFlow: false, audiences: [] },
    ]);

    const reqs = fake.requests;
    assert.equal(reqs.length, 47);
    const tokens = reqs.filter(isToken);
    assert.equal(tokens.length, 3);
    for (const t of tokens) {
      assert.ok(t.body.includes("username=admin"));
      assert.ok(t.body.includes(ADMIN));
      assert.ok(t.body.includes("grant_type=password"));
      assert.ok(t.body.includes("client_id=admin-cli"));
    }
    assert.equal(reqs.filter((r) => r.method === "GET").length, 30);
    const writes = reqs.filter(isWrite);
    assert.deepEqual(
      writes.map((w) => `${w.method} ${w.path}`),
      [
        `POST ${REALM}/groups`,
        `POST ${REALM}/groups`,
        `POST ${REALM}/organizations`,
        `POST ${REALM}/organizations`,
        `POST ${REALM}/clients`,
        `POST ${REALM}/clients`,
        `POST ${REALM}/users`,
        `POST ${REALM}/users`,
        `POST ${REALM}/users`,
        `POST ${REALM}/users`,
        `POST ${REALM}/organizations/org-0010/members`,
        `POST ${REALM}/organizations/org-0010/members`,
        `POST ${REALM}/organizations/org-0010/members`,
        `POST ${REALM}/organizations/org-0011/members`,
      ],
    );
    assert.deepEqual(
      writes.slice(10).map((w) => w.body),
      ['"usr-0014"', '"usr-0015"', '"usr-0016"', '"usr-0017"'],
    );
    for (const r of reqs) {
      if (!isToken(r)) assert.equal(r.authorization, `Bearer ${TOKEN}`);
    }
    for (const w of writes) assert.equal(w.contentType, "application/json");

    const before = fake.requests.length;
    const second = await applyRealmOverlay(depsFor(fake), overlay());
    assert.deepEqual(second, { applied: 0 });
    const added = fake.requests.slice(before);
    assert.equal(added.length, 13);
    assert.equal(added.filter(isToken).length, 1);
    assert.equal(added.filter((r) => r.method === "GET").length, 12);
  });

  await withFake({}, async (fake) => {
    assert.deepEqual(await readAdminState(depsFor(fake)), F0);
  });
});

test("C-73d5b45e E1 a wrong admin password names the token request", async () => {
  await withFake({}, async (fake) => {
    const error = await rejection(applyRealmOverlay(depsFor(fake, { adminPassword: "wrong-fixture" }), overlay()));
    assert.equal(error.message, "overlay: the admin token request answered 401");
    assert.equal(fake.requests.length, 1);
    assertNoSecret(error.message);
  });
});

test("C-73d5b45e E2 a missing realm names the first read", async () => {
  await withFake({ missingRealm: true }, async (fake) => {
    const error = await rejection(applyRealmOverlay(depsFor(fake), overlay()));
    assert.equal(error.message, `overlay: GET ${REALM}/groups?first=0&max=1000 answered 404`);
    assert.equal(fake.requests.length, 2);
    assertNoSecret(error.message);
  });
});

test("C-73d5b45e E3 a failing client create leaves the callers uncreated", async () => {
  await withFake({ failOn: { method: "POST", path: `${REALM}/clients`, status: 500 } }, async (fake) => {
    const error = await rejection(applyRealmOverlay(depsFor(fake), overlay()));
    assert.equal(error.message, `overlay: POST ${REALM}/clients answered 500`);
    assertNoSecret(error.message);
    const snap = fake.snapshot();
    assert.equal(snap.clients.some((c) => c.clientId.startsWith("e2e")), false);
    assert.deepEqual(snap.users.map((u) => u.username), ["owner"]);
    assert.equal(snap.groups.length, 5);
    assert.deepEqual(snap.organizations.map((o) => o.alias), ["home", "org-a", "org-b"]);
  });
});

test("C-73d5b45e E4 a silent server times out", async () => {
  await withFake({ hang: true }, async (fake) => {
    const error = await rejection(applyRealmOverlay(depsFor(fake, { requestTimeoutMs: 150 }), overlay()));
    assert.equal(error.message, "overlay: the admin token request timed out");
    assertNoSecret(error.message);
  });
});

test("C-73d5b45e E5 nothing listening could not be sent", async () => {
  const error = await rejection(
    applyRealmOverlay({ adminBaseUrl: "http://127.0.0.1:1", adminUser: "admin", adminPassword: ADMIN }, overlay()),
  );
  assert.equal(error.message, "overlay: the admin token request could not be sent");
  assertNoSecret(error.message);
});

test("C-73d5b45e E6 a user the list hides is still lacking after the rounds", async () => {
  await withFake({}, async (fake) => {
    const hide: typeof fetch = async (input, init) => {
      const res = await fetch(input, init);
      if (urlOf(input).includes(`${REALM}/users?first=0`)) {
        const list = (await res.json()) as { username: string }[];
        return new Response(JSON.stringify(list.filter((u) => u.username !== "alice")), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return res;
    };
    const error = await rejection(applyRealmOverlay(depsFor(fake, { fetch: hide }), overlay()));
    assert.equal(error.message, "overlay: the realm still lacks user alice");
    assertNoSecret(error.message);
    const creates = fake.requests.filter((r) => r.method === "POST" && r.path === `${REALM}/users`);
    assert.equal(creates.length, 6);
  });
});

test("C-73d5b45e E7 a groups answer that is not a list", async () => {
  await withFake({}, async (fake) => {
    const notList: typeof fetch = async (input, init) => {
      if (urlOf(input).includes(`${REALM}/groups?first=0`)) {
        return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
      }
      return fetch(input, init);
    };
    const error = await rejection(applyRealmOverlay(depsFor(fake, { fetch: notList }), overlay()));
    assert.equal(error.message, `overlay: GET ${REALM}/groups?first=0&max=1000 answered a body that is not a list`);
    assertNoSecret(error.message);
  });
});

test("C-73d5b45e E8 a token answer without an access token", async () => {
  await withFake({}, async (fake) => {
    const noToken: typeof fetch = async (input, init) => {
      if (urlOf(input).includes("/protocol/openid-connect/token")) {
        return new Response('{"x":1}', { status: 200, headers: { "content-type": "application/json" } });
      }
      return fetch(input, init);
    };
    const error = await rejection(applyRealmOverlay(depsFor(fake, { fetch: noToken }), overlay()));
    assert.equal(error.message, "overlay: the admin token request answered no access token");
    assertNoSecret(error.message);
  });
});
