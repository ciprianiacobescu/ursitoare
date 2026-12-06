import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";

import { createPool } from "../../../src/db/index.ts";
import { hashRouteKey, withTenantTx } from "../../../src/tenancy/index.ts";
import type { TenantContext } from "../../../src/tenancy/index.ts";
import { databaseApi } from "../e2e-stack/database-part.ts";
import type { PartHandle } from "../e2e-stack/part.ts";
import { oidcApi } from "../e2e-stack/oidc-part.ts";
import { discoverParts, startE2eStack } from "../e2e-stack/stack.ts";
import type { E2eStack } from "../e2e-stack/stack.ts";
import { signInThroughKeycloak } from "./keycloak-login.ts";
import { OVERLAY_USERS } from "./project.ts";
import type { OverlayUser } from "./project.ts";
import { SeedError, seedStack } from "./seed.ts";
import type { SeedDeps } from "./seed.ts";

type Outcome<T> = { value: T } | { thrown: unknown };

async function attempt<T>(call: () => Promise<T>): Promise<Outcome<T>> {
  try {
    return { value: await call() };
  } catch (error) {
    return { thrown: error };
  }
}

function valueOf<T>(outcome: Outcome<T>): T {
  if (!("value" in outcome)) {
    const detail =
      outcome.thrown instanceof Error
        ? `${outcome.thrown.name}: ${outcome.thrown.message}`
        : String(outcome.thrown);
    assert.fail(`expected the call to resolve, but it threw ${detail}`);
  }
  return outcome.value;
}

function thrownOf(outcome: Outcome<unknown>): unknown {
  if (!("thrown" in outcome)) {
    assert.fail("expected the call to reject");
  }
  return outcome.thrown;
}

async function capturing<T>(run: () => Promise<T>): Promise<{ outcome: Outcome<T>; output: string }> {
  const chunks: string[] = [];
  const originalOut = process.stdout.write;
  const originalErr = process.stderr.write;
  // Binary chunks are the test runner's own serialized events: pass them on, so no result is lost.
  const sinkFor = (
    stream: NodeJS.WriteStream,
    original: typeof process.stdout.write,
  ): typeof process.stdout.write =>
    ((
      chunk: string | Uint8Array,
      encoding?: BufferEncoding | ((error?: Error | null) => void),
      callback?: (error?: Error | null) => void,
    ): boolean => {
      if (typeof chunk !== "string") {
        return (original as (...args: unknown[]) => boolean).call(stream, chunk, encoding, callback);
      }
      chunks.push(chunk);
      const done = typeof encoding === "function" ? encoding : callback;
      if (typeof done === "function") done();
      return true;
    }) as unknown as typeof process.stdout.write;
  process.stdout.write = sinkFor(process.stdout, originalOut);
  process.stderr.write = sinkFor(process.stderr, originalErr);
  try {
    const outcome = await attempt(run);
    return { outcome, output: chunks.join("") };
  } finally {
    process.stdout.write = originalOut;
    process.stderr.write = originalErr;
  }
}

function urlOf(input: Parameters<typeof fetch>[0]): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

function envValue(handle: PartHandle, key: string): string {
  const value = handle.env[key];
  assert.ok(value !== undefined, `the database handle exports ${key}`);
  return value;
}

function userOf(users: Readonly<Record<string, OverlayUser>>, name: string): OverlayUser {
  const found = users[name];
  assert.ok(found !== undefined, `the fixtures hold ${name}`);
  return found;
}

function withOwnerEnv(base: SeedDeps, overrides: Readonly<Record<string, string>>): SeedDeps {
  return { ...base, ownerEnv: { ...base.ownerEnv, ...overrides } };
}

function failingFetch(
  method: string,
  path: string,
  status: number,
  fallback: typeof fetch,
): typeof fetch {
  return async (input, init) => {
    const url = new URL(urlOf(input));
    if ((init?.method ?? "GET").toUpperCase() === method && url.pathname === path) {
      return new Response("{}", { status });
    }
    return fallback(input, init);
  };
}

interface Fixture {
  readonly stack: E2eStack;
  readonly dir: string;
  readonly ownerPool: ReturnType<typeof createPool>;
  readonly ownerPassword: string;
  readonly broker: string;
  readonly proxy: string;
  readonly deps: SeedDeps;
  readonly calls: string[];
}

const EXCLUDED_PARTS: ReadonlySet<string> = new Set([
  "tenant-b",
  "rbac",
  "catalogue",
  "tool-servers",
  "models",
  "internal",
]);

const SINK_KINDS = ["mintkey_sink_broker", "mintkey_sink_proxy"];

let fixture: Fixture | undefined;
let root: string | undefined;

function running(): Fixture {
  assert.ok(fixture !== undefined, "the fixture started");
  return fixture;
}

before(async () => {
  const rootDir = await mkdtemp(join(tmpdir(), "seed-stack-"));
  root = rootDir;
  const parts = (await discoverParts()).filter((part) => !EXCLUDED_PARTS.has(part.name));
  const started = await startE2eStack({ port: 0, controlPort: 0, dataDir: rootDir, parts });
  let ownerPool: ReturnType<typeof createPool> | undefined;
  try {
    ownerPool = createPool(databaseApi(started.handles).ownerUrl, {
      max: 2,
      applicationName: "seed-stack",
    });

    const databaseHandle = started.handles.get("database");
    assert.ok(databaseHandle !== undefined, "the stack has a database handle");

    const ownerUrl = new URL(databaseApi(started.handles).ownerUrl);
    const ownerPassword = decodeURIComponent(ownerUrl.password);
    ownerUrl.password = "";
    const broker = "b".repeat(64);
    const proxy = "c".repeat(64);
    await writeFile(join(rootDir, "owner"), `${ownerPassword}\n`);
    await writeFile(join(rootDir, "broker"), `${broker}\n`);
    await writeFile(join(rootDir, "proxy"), `${proxy}\n`);

    await ownerPool.query(
      `INSERT INTO ursitoare.tenant (tenant_id, name, review_profile)
       VALUES ('tenant_x', 'Other X', 'solo'), ('tenant_y', 'Other Y', 'solo')
       ON CONFLICT (tenant_id) DO NOTHING`,
    );

    const fake = oidcApi(started.handles).fake;
    const users: Record<string, OverlayUser> = {};
    for (const spec of OVERLAY_USERS) {
      users[spec.username] = { ...spec, password: fake.passwordOf(spec.username) };
    }

    const calls: string[] = [];
    const recorder: typeof fetch = async (input, init) => {
      const response = await fetch(input, init);
      const url = new URL(urlOf(input));
      if (url.pathname.startsWith("/api/")) {
        calls.push(`${(init?.method ?? "GET").toUpperCase()} ${url.pathname} ${response.status}`);
      }
      return response;
    };

    const deps: SeedDeps = {
      ownerEnv: {
        URSITOARE_DATABASE_OWNER_URL: ownerUrl.toString(),
        URSITOARE_DATABASE_OWNER_PASSWORD_FILE: join(rootDir, "owner"),
        URSITOARE_DATABASE_URL: envValue(databaseHandle, "URSITOARE_DATABASE_URL"),
        URSITOARE_DATABASE_PASSWORD_FILE: envValue(databaseHandle, "URSITOARE_DATABASE_PASSWORD_FILE"),
        URSITOARE_AUDIT_SINK_BROKER_TOKEN_FILE: join(rootDir, "broker"),
        URSITOARE_AUDIT_SINK_PROXY_TOKEN_FILE: join(rootDir, "proxy"),
      },
      engineOrigin: started.url,
      issuer: fake.issuer,
      users,
      fetch: recorder,
    };

    fixture = {
      stack: started,
      dir: rootDir,
      ownerPool,
      ownerPassword,
      broker,
      proxy,
      deps,
      calls,
    };
  } catch (error) {
    await ownerPool?.end().catch(() => undefined);
    await started.close().catch(() => undefined);
    throw error;
  }
});

after(async () => {
  const current = fixture;
  fixture = undefined;
  if (current !== undefined) {
    await current.ownerPool.end().catch(() => undefined);
    await current.stack.close().catch(() => undefined);
  }
  if (root !== undefined) {
    await rm(root, { recursive: true, force: true });
  }
});

interface TenantRow {
  tenant_id: string;
  name: string;
  review_profile: string;
}

interface RouteRow {
  kind: string;
  key_hash: string;
  tenant_id: string;
}

interface TenantState {
  blocks: number;
  teams: string[];
  mappings: Array<{ group: string; roleId: string | null; teamId: string | null }>;
  servers: Array<{ id: string; adapter: string; origin: string }>;
  credentials: string[];
}

async function tenants(): Promise<TenantRow[]> {
  const current = running();
  const result = await current.ownerPool.query<TenantRow>(
    `SELECT tenant_id, name, review_profile FROM ursitoare.tenant ORDER BY name COLLATE "C"`,
  );
  return result.rows;
}

async function tenantState(ctx: TenantContext): Promise<TenantState> {
  const current = running();
  return withTenantTx(current.ownerPool, ctx, async (tx) => {
    const blocks = await tx.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM ursitoare.block_version WHERE tenant_id = $1",
      [ctx.tenantId],
    );
    const teams = await tx.query<{ team_id: string }>(
      'SELECT team_id FROM ursitoare.team WHERE tenant_id = $1 ORDER BY team_id COLLATE "C"',
      [ctx.tenantId],
    );
    const mappings = await tx.query<{
      group_name: string;
      role_id: string | null;
      team_id: string | null;
    }>(
      `SELECT group_name, role_id, team_id FROM ursitoare.idp_group_map
       WHERE tenant_id = $1 ORDER BY group_name COLLATE "C"`,
      [ctx.tenantId],
    );
    const servers = await tx.query<{ tool_server_id: string; adapter: string; origin: string }>(
      "SELECT tool_server_id, adapter, origin FROM ursitoare.tool_server WHERE tenant_id = $1 ORDER BY tool_server_id",
      [ctx.tenantId],
    );
    const credentials = await tx.query<{ tool_server_id: string }>(
      "SELECT tool_server_id FROM ursitoare.credential_ref WHERE tenant_id = $1 ORDER BY tool_server_id",
      [ctx.tenantId],
    );
    return {
      blocks: blocks.rows[0]?.count ?? 0,
      teams: teams.rows.map((row) => row.team_id),
      mappings: mappings.rows.map((row) => ({
        group: row.group_name,
        roleId: row.role_id,
        teamId: row.team_id,
      })),
      servers: servers.rows.map((row) => ({
        id: row.tool_server_id,
        adapter: row.adapter,
        origin: row.origin,
      })),
      credentials: credentials.rows.map((row) => row.tool_server_id),
    };
  });
}

function tenantIdOf(rows: readonly TenantRow[], name: string): string {
  const found = rows.find((row) => row.name === name);
  assert.ok(found !== undefined, `the stack holds the tenant ${name}`);
  return found.tenant_id;
}

function assertNoSeedText(output: string): void {
  for (const text of [
    "tenant ",
    "idp ",
    "sink tokens",
    "mapped ",
    "already mapped",
    "catalogue",
    "CLI_",
    "seed failed at",
  ]) {
    assert.equal(output.includes(text), false, `the seed wrote ${text} to stdout or stderr`);
  }
}

function assertNoSecret(current: Fixture, message: string): void {
  const secrets = [
    current.ownerPassword,
    current.broker,
    current.proxy,
    ...Object.values(current.deps.users).map((user) => user.password),
  ];
  for (const secret of secrets) {
    assert.equal(message.includes(secret), false, "the message holds no secret");
  }
  assert.equal(message.includes(current.dir), false, "the message holds no path");
}

test("C-dac2edea seedStack seeds and repeats", async () => {
  assert.equal(typeof seedStack, "function");
  assert.equal(typeof signInThroughKeycloak, "function");
  const current = running();

  const captured = await capturing(async () => {
    const first = valueOf(await attempt(() => seedStack(current.deps)));
    const second = valueOf(await attempt(() => seedStack(current.deps)));
    return [first, second] as const;
  });
  assertNoSeedText(captured.output);
  assert.deepEqual(valueOf(captured.outcome), [{ steps: 18 }, { steps: 18 }]);

  assert.deepEqual(current.calls, [
    "GET /api/v1/me 200",
    "POST /api/v1/teams 201",
    "PUT /api/v1/idp-group-map 200",
    "PUT /api/v1/idp-group-map 200",
    "PUT /api/v1/idp-group-map 200",
    "POST /api/v1/tool-servers 201",
    "POST /api/v1/credentials 201",
    "POST /api/v1/tool-servers 201",
    "POST /api/v1/credentials 201",
    "POST /api/v1/tool-servers 201",
    "POST /api/v1/credentials 201",
    "GET /api/v1/me 200",
    "POST /api/v1/teams 409",
    "PUT /api/v1/idp-group-map 200",
    "PUT /api/v1/idp-group-map 200",
    "PUT /api/v1/idp-group-map 200",
    "POST /api/v1/tool-servers 409",
    "POST /api/v1/credentials 409",
    "POST /api/v1/tool-servers 409",
    "POST /api/v1/credentials 409",
    "POST /api/v1/tool-servers 409",
    "POST /api/v1/credentials 409",
  ]);

  const rows = await tenants();
  assert.deepEqual(
    rows.map((row) => [row.name, row.review_profile]),
    [
      ["E2E tenant", "solo"],
      ["Other X", "solo"],
      ["Other Y", "solo"],
      ["Tenant B", "solo"],
    ],
  );

  const expected: Record<string, TenantState> = {
    "E2E tenant": {
      blocks: 20,
      teams: ["finance"],
      mappings: [
        { group: "team-finance", roleId: null, teamId: "finance" },
        { group: "ursitoare-admins", roleId: "tenant_admin", teamId: null },
        { group: "ursitoare-approvers", roleId: "approver", teamId: null },
        { group: "ursitoare-authors", roleId: "author", teamId: null },
      ],
      servers: [
        { id: "acme", adapter: "fixture", origin: "https://tools.fake.test" },
        { id: "erp", adapter: "fixture", origin: "https://tools.fake.test" },
        { id: "invoices", adapter: "fixture", origin: "https://tools.fake.test" },
      ],
      credentials: ["acme", "erp", "invoices"],
    },
    "Tenant B": {
      blocks: 0,
      teams: [],
      mappings: [{ group: "ursitoare-authors", roleId: "author", teamId: null }],
      servers: [],
      credentials: [],
    },
    "Other X": { blocks: 0, teams: [], mappings: [], servers: [], credentials: [] },
    "Other Y": { blocks: 0, teams: [], mappings: [], servers: [], credentials: [] },
  };

  for (const row of rows) {
    const state = await tenantState({ tenantId: row.tenant_id, reviewProfile: "solo" });
    assert.deepEqual(state, expected[row.name], `${row.name} holds its seeded rows`);
  }

  const routes = await current.ownerPool.query<RouteRow>(
    `SELECT kind, encode(key_hash, 'hex') AS key_hash, tenant_id FROM ursitoare.tenant_route
     WHERE kind = ANY ($1::text[]) ORDER BY kind`,
    [SINK_KINDS],
  );
  assert.deepEqual(routes.rows, [
    {
      kind: "mintkey_sink_broker",
      key_hash: hashRouteKey(current.broker).toString("hex"),
      tenant_id: tenantIdOf(rows, "E2E tenant"),
    },
    {
      kind: "mintkey_sink_proxy",
      key_hash: hashRouteKey(current.proxy).toString("hex"),
      tenant_id: tenantIdOf(rows, "E2E tenant"),
    },
  ]);

  for (const spec of OVERLAY_USERS) {
    const session = valueOf(
      await attempt(() =>
        signInThroughKeycloak({
          engineOrigin: current.stack.url,
          username: spec.username,
          password: userOf(current.deps.users, spec.username).password,
          fetch: current.deps.fetch ?? fetch,
        }),
      ),
    );
    for (const capability of spec.capabilities) {
      assert.ok(
        session.capabilities.includes(capability),
        `${spec.username} holds ${capability}`,
      );
    }
    const me = valueOf(await attempt(() => session.request("GET", "/api/v1/me")));
    assert.equal(me.status, 200);
    assert.equal(
      (me.body as { tenant?: { name?: unknown } }).tenant?.name,
      spec.tenantName,
      `${spec.username} sees ${spec.tenantName}`,
    );
  }
});

test("C-d8fca0bb The seed leaves invoices and erp with their credentials in the E2E tenant only", async () => {
  assert.equal(typeof seedStack, "function");
  const current = running();

  const first = valueOf(await attempt(() => seedStack(current.deps)));
  const second = valueOf(await attempt(() => seedStack(current.deps)));
  assert.deepEqual([first, second], [{ steps: 18 }, { steps: 18 }]);

  const rows = await tenants();
  const expected: Record<string, { servers: TenantState["servers"]; credentials: string[] }> = {
    "E2E tenant": {
      servers: [
        { id: "acme", adapter: "fixture", origin: "https://tools.fake.test" },
        { id: "erp", adapter: "fixture", origin: "https://tools.fake.test" },
        { id: "invoices", adapter: "fixture", origin: "https://tools.fake.test" },
      ],
      credentials: ["acme", "erp", "invoices"],
    },
    "Tenant B": { servers: [], credentials: [] },
    "Other X": { servers: [], credentials: [] },
    "Other Y": { servers: [], credentials: [] },
  };

  for (const row of rows) {
    const state = await tenantState({ tenantId: row.tenant_id, reviewProfile: "solo" });
    assert.deepEqual(
      { servers: state.servers, credentials: state.credentials },
      expected[row.name],
      `${row.name} holds its servers and credentials`,
    );
  }
});

test("C-5f0e0f91 seedStack failures name steps", async () => {
  assert.equal(typeof seedStack, "function");
  assert.equal(typeof SeedError, "function");
  const current = running();
  const base = current.deps;
  const fallback: typeof fetch = base.fetch ?? fetch;
  const carol = userOf(base.users, "carol");
  const bob = userOf(base.users, "bob");
  const alice = userOf(base.users, "alice");

  const rows: ReadonlyArray<{ label: string; deps: SeedDeps; message: string }> = [
    {
      label: "E1",
      deps: withOwnerEnv(base, {
        URSITOARE_DATABASE_OWNER_PASSWORD_FILE: join(current.dir, "nope"),
      }),
      message: "seed failed at step owner password (unreadable)",
    },
    {
      label: "E2",
      deps: withOwnerEnv(base, {
        URSITOARE_AUDIT_SINK_PROXY_TOKEN_FILE: join(current.dir, "broker"),
      }),
      message: "seed failed at step tenant-sink (CLI_SINK_TOKENS_EQUAL)",
    },
    {
      label: "E3",
      deps: withOwnerEnv(base, {
        URSITOARE_AUDIT_SINK_PROXY_TOKEN_FILE: join(current.dir, "nope"),
      }),
      message: "seed failed at step tenant-sink (CLI_CONFIG_INVALID)",
    },
    {
      label: "E4",
      deps: withOwnerEnv(base, {
        URSITOARE_DATABASE_OWNER_PASSWORD_FILE: join(current.dir, "broker"),
      }),
      message: "seed failed at step tenant-create (CLI_DATABASE_UNAVAILABLE)",
    },
    {
      label: "E5",
      deps: { ...base, users: { ...base.users, carol: { ...carol, password: "wrong" } } },
      message: "seed failed at step sign-in carol (STACK_LOGIN_FAILED)",
    },
    {
      label: "E6",
      deps: { ...base, users: { alice } },
      message: "seed failed at step sign-in carol (no_user)",
    },
    {
      label: "E7",
      deps: {
        ...base,
        users: {
          ...base.users,
          carol: { ...bob, capabilities: ["manage_users_roles"] },
        },
      },
      message: "seed failed at step roles carol (missing_manage_users_roles)",
    },
    {
      label: "E8",
      deps: { ...base, engineOrigin: "http://127.0.0.1:1" },
      message: "seed failed at step sign-in carol (STACK_LOGIN_FAILED)",
    },
    {
      label: "E9",
      deps: {
        ...base,
        fetch: failingFetch("POST", "/api/v1/tool-servers", 500, fallback),
      },
      message: "seed failed at step POST /api/v1/tool-servers (http_500)",
    },
    {
      label: "E10",
      deps: { ...base, fetch: failingFetch("POST", "/api/v1/teams", 403, fallback) },
      message: "seed failed at step POST /api/v1/teams (http_403)",
    },
  ];

  for (const row of rows) {
    const thrown = thrownOf(await attempt(() => seedStack(row.deps)));
    assert.ok(thrown instanceof SeedError, `${row.label} rejects SeedError`);
    assert.equal(thrown.message, row.message, `${row.label} names its step`);
    assertNoSecret(current, thrown.message);
  }
});
