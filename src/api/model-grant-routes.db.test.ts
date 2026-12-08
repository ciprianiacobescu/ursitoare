import assert from "node:assert/strict";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";
import type pg from "pg";

import type { KeyMaterial } from "../audit/index.ts";
import { sequentialIds } from "../core/index.ts";
import type { Clock } from "../core/index.ts";
import { createPolicyRuntime } from "../grants/policy-runtime.ts";
import type { PolicyRuntime } from "../grants/policy-runtime.ts";
import { aliasGrantSources } from "../llm/alias-grants.ts";
import { createModelAliasTx } from "../llm/model-store.ts";
import { registerLlmProviderTx } from "../llm/providers.ts";
import { invokeLlmRequest } from "../llm/request.ts";
import { createLogger, noopTracer } from "../observability/index.ts";
import type { LogDestination } from "../observability/index.ts";
import { defaultSrcDir } from "../pdp/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { createTestSession } from "../../test/support/api-session.ts";
import { seedFlowActors } from "../../test/support/flow-actors.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { registerModelGrantRoutes } from "./model-grant-routes.ts";
import { installPep } from "./pep.ts";
import { registerPolicyRoutes } from "./policy-routes.ts";
import { buildServer } from "./server.ts";

const BASE_URL = "http://127.0.0.1:8080";
const GRANTS = "/api/v1/model-grants";
const U0 = "2026-12-01T10:00:00.000000Z";
const KEY: KeyMaterial = { reveal: () => "k".repeat(64) };
const CAROL_ACTOR = { kind: "user", id: "u_carol" } as const;
const INTERNAL = { error: { code: "INTERNAL", message: "Internal server error" } };

const silentDestination: LogDestination = { write(): void {} };

interface Session {
  cookie: string;
  userId: string;
  csrfToken: string;
}

interface Rig {
  db: TestDatabase;
  a: TenantContext;
  b: TenantContext;
  rt: PolicyRuntime;
  clock: Clock;
  setTime: (iso: string) => void;
  failOn: { text: string | null };
  sessions: Record<string, Session>;
  server: FastifyInstance;
  servers: FastifyInstance[];
}

interface Injected {
  statusCode: number;
  headers: Record<string, unknown>;
  json: () => unknown;
}

function g(n: number): string {
  return `alias_grant_${String(n).padStart(12, "0")}`;
}

function silentLogger() {
  return createLogger({ level: "silent", destination: silentDestination });
}

function failingPool(real: TenantPool, state: { text: string | null }): TenantPool {
  return {
    connect: async () => {
      const client = await real.connect();
      return new Proxy(client, {
        get(target, prop) {
          if (prop === "query") {
            return (text: unknown, ...rest: unknown[]) => {
              if (state.text !== null && typeof text === "string" && text.includes(state.text)) {
                return Promise.reject(new Error("store down"));
              }
              return (target.query as (...args: unknown[]) => Promise<unknown>).call(target, text, ...rest);
            };
          }
          const value = Reflect.get(target, prop) as unknown;
          return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(target) : value;
        },
      }) as pg.PoolClient;
    },
  };
}

interface RigOptions {
  engineKey?: KeyMaterial | null;
  failing?: boolean;
}

async function makeServer(
  rig: Pick<Rig, "db" | "rt" | "clock" | "failOn" | "servers">,
  opts: { pool: TenantPool | null; pepPool: TenantPool | null; engineKey: KeyMaterial | null },
  extraSources: ReturnType<typeof aliasGrantSources> | undefined,
): Promise<FastifyInstance> {
  const server = await buildServer({
    version: "0.0.0",
    ids: sequentialIds(100),
    logger: silentLogger(),
    tracer: noopTracer,
  });
  rig.servers.push(server);
  installPep(server, {
    pool: opts.pepPool,
    engine: rig.rt.engine,
    clock: rig.clock,
    publicBaseUrl: BASE_URL,
  });
  assert.doesNotThrow(() => {
    registerPolicyRoutes(server, {
      pool: opts.pool,
      runtime: rig.rt,
      clock: rig.clock,
      ...(extraSources === undefined ? {} : { extraSources }),
    });
  }, "registerPolicyRoutes");
  assert.doesNotThrow(() => {
    registerModelGrantRoutes(server, {
      pool: opts.pool,
      clock: rig.clock,
      ids: sequentialIds(1),
      engineKey: opts.engineKey,
    });
  }, "registerModelGrantRoutes");
  return server;
}

async function setupTenant(
  db: TestDatabase,
  ctx: TenantContext,
  region: string,
  aliases: string[],
  clock: Clock,
): Promise<void> {
  await withTenantTx(db.appPool, ctx, async (tx) => {
    await registerLlmProviderTx(
      tx,
      ctx,
      { id: "claude", kind: "anthropic", origin: "https://api.anthropic.com", region },
      CAROL_ACTOR,
      { clock },
    );
    for (const alias of aliases) {
      await createModelAliasTx(
        tx,
        ctx,
        alias,
        {
          providerId: "claude",
          model: `m-${alias}`,
          snapshot: `${alias}-2026-12-01`,
          price: { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" },
        },
        CAROL_ACTOR,
        { clock },
      );
    }
  });
}

async function makeRig(opts: RigOptions = {}): Promise<Rig> {
  const db = await withTestDatabase();
  let t = Date.parse("2026-12-01T10:00:00.000Z");
  const clock: Clock = { now: () => new Date(t) };
  const setTime = (iso: string): void => {
    t = Date.parse(iso);
  };
  const { a, b } = await seedTwoTenants(db);
  await seedFlowActors(
    db,
    a,
    [
      { subject: "alice", roles: ["author"], teams: [] },
      { subject: "bob", roles: ["approver"], teams: [] },
      { subject: "carol", roles: ["tenant_admin"], teams: [] },
      { subject: "ada", roles: ["auditor"], teams: [] },
    ],
    clock,
  );
  await seedFlowActors(db, b, [{ subject: "mallory", roles: ["tenant_admin"], teams: [] }], clock);
  const sessions: Record<string, Session> = {};
  for (const name of ["alice", "bob", "carol", "ada"]) {
    sessions[name] = await createTestSession(db, a, name, clock);
  }
  sessions["mallory"] = await createTestSession(db, b, "mallory", clock);
  await setupTenant(db, a, "eu", ["haiku-fast", "opus-big"], clock);
  await setupTenant(db, b, "us", ["b-only"], clock);

  let extraSources: ReturnType<typeof aliasGrantSources> | undefined;
  assert.doesNotThrow(() => {
    extraSources = aliasGrantSources();
  }, "aliasGrantSources");
  assert.equal(typeof extraSources, "function");
  const rt = await createPolicyRuntime({
    pool: db.appPool,
    srcDir: defaultSrcDir(),
    clock,
    ids: sequentialIds(1000),
    logger: silentLogger(),
    ...(extraSources === undefined ? {} : { extraSources }),
  });
  const failOn: { text: string | null } = { text: null };
  const partial = { db, rt, clock, failOn, servers: [] as FastifyInstance[] };
  const pool = opts.failing === true ? failingPool(db.appPool, failOn) : db.appPool;
  let server: FastifyInstance;
  try {
    server = await makeServer(
      partial,
      {
        pool,
        pepPool: db.appPool,
        engineKey: opts.engineKey === undefined ? KEY : opts.engineKey,
      },
      extraSources,
    );
  } catch (error) {
    for (const s of partial.servers) await s.close();
    await db.close();
    throw error;
  }
  return { ...partial, a, b, setTime, sessions, server };
}

async function closeRig(rig: Rig): Promise<void> {
  for (const server of rig.servers) await server.close();
  await rig.db.close();
}

async function call(
  server: FastifyInstance,
  method: "GET" | "POST",
  url: string,
  session: Session | null,
  payload?: unknown,
  key?: string,
): Promise<Injected> {
  const headers: Record<string, string> = {};
  if (session !== null) {
    headers["cookie"] = session.cookie;
    if (method !== "GET") headers["x-csrf-token"] = session.csrfToken;
  }
  if (key !== undefined) headers["idempotency-key"] = key;
  const options: { method: "GET" | "POST"; url: string; headers: Record<string, string>; payload?: object } = {
    method,
    url,
    headers,
  };
  if (payload !== undefined) options.payload = payload as object;
  return (await server.inject(options)) as unknown as Injected;
}

function session(rig: Rig, who: string): Session {
  const s = rig.sessions[who];
  if (s === undefined) throw new Error(`no session for ${who}`);
  return s;
}

function view(rig: Rig, n: number, over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: g(n),
    subject: { kind: "role", role: "author" },
    modelAlias: "haiku-fast",
    state: "active",
    createdBy: session(rig, "carol").userId,
    createdAt: U0,
    revokedAt: null,
    deployed: false,
    ...over,
  };
}

function fields(field: string, message: string): unknown {
  return {
    error: {
      code: "VALIDATION_FAILED",
      message: "Request validation failed",
      details: { fields: [{ field, message }] },
    },
  };
}

function err(code: string, details?: unknown): unknown {
  return details === undefined ? { error: { code } } : { error: { code, details } };
}

function errOf(body: unknown): unknown {
  const e = (body as { error: { code: string; details?: unknown } }).error;
  return e.details === undefined ? { error: { code: e.code } } : { error: { code: e.code, details: e.details } };
}

const ROLE = { subject: { kind: "role", role: "author" }, modelAlias: "haiku-fast" };

async function events(rig: Rig, pattern: string): Promise<{ type: string; target: unknown; payload: unknown }[]> {
  const result = await withTenantTx(rig.db.ownerPool, rig.a, (tx) =>
    tx.query<{ type: string; target: unknown; payload: unknown }>(
      `SELECT event_type AS type, target, payload FROM ursitoare.audit_event
       WHERE tenant_id = $1 AND event_type LIKE $2 ORDER BY seq`,
      [rig.a.tenantId, pattern],
    ),
  );
  return result.rows;
}

async function grantCount(rig: Rig): Promise<number> {
  const result = await withTenantTx(rig.db.ownerPool, rig.a, (tx) =>
    tx.query<{ n: string }>("SELECT count(*) AS n FROM ursitoare.llm_alias_grant WHERE tenant_id = $1", [
      rig.a.tenantId,
    ]),
  );
  return Number(result.rows[0]?.n ?? -1);
}

test("C-8b4fb305 H1 to H10 carol creates, lists and revokes with exact answers", async () => {
  assert.equal(typeof registerModelGrantRoutes, "function");
  const rig = await makeRig();
  try {
    const carol = session(rig, "carol");
    const alice = session(rig, "alice");
    const bob = session(rig, "bob");
    const mallory = session(rig, "mallory");
    const USER = { subject: { kind: "user", userId: alice.userId }, modelAlias: "opus-big" };
    const v2 = view(rig, 2, { subject: { kind: "user", userId: alice.userId }, modelAlias: "opus-big" });

    const h1 = await call(rig.server, "POST", GRANTS, carol, ROLE, "k1");
    assert.equal(h1.statusCode, 201, "H1");
    assert.deepEqual(h1.json(), view(rig, 1), "H1 body");
    const h2 = await call(rig.server, "POST", GRANTS, carol, ROLE, "k1");
    assert.equal(h2.statusCode, 201, "H2");
    assert.deepEqual(h2.json(), view(rig, 1), "H2 body");
    assert.equal(h2.headers["idempotent-replayed"], "true", "H2 header");

    const h3 = await call(rig.server, "POST", GRANTS, carol, { ...ROLE, modelAlias: "opus-big" }, "k1");
    assert.equal(h3.statusCode, 422, "H3");
    assert.deepEqual(errOf(h3.json()), err("IDEMPOTENCY_KEY_REUSED"), "H3 body");

    const h4 = await call(rig.server, "POST", GRANTS, carol, USER);
    assert.equal(h4.statusCode, 201, "H4");
    assert.deepEqual(h4.json(), v2, "H4 body");

    for (const who of [carol, alice, bob]) {
      const h5 = await call(rig.server, "GET", GRANTS, who);
      assert.equal(h5.statusCode, 200, "H5");
      assert.deepEqual(h5.json(), { items: [view(rig, 1), v2], next_cursor: null }, "H5 body");
    }

    const p1 = await call(rig.server, "GET", `${GRANTS}?limit=1`, carol);
    assert.equal(p1.statusCode, 200, "H6 first page");
    const first = p1.json() as { items: unknown[]; next_cursor: unknown };
    assert.deepEqual(first.items, [view(rig, 1)], "H6 first items");
    assert.equal(typeof first.next_cursor, "string", "H6 cursor");
    const p2 = await call(
      rig.server,
      "GET",
      `${GRANTS}?limit=1&cursor=${encodeURIComponent(String(first.next_cursor))}`,
      carol,
    );
    assert.equal(p2.statusCode, 200, "H6 second page");
    assert.deepEqual(p2.json(), { items: [v2], next_cursor: null }, "H6 second body");

    rig.setTime("2026-12-01T10:01:00.000Z");
    const revoked = view(rig, 1, { state: "revoked", revokedAt: "2026-12-01T10:01:00.000000Z", deployed: true });
    const h7 = await call(rig.server, "POST", `${GRANTS}/${g(1)}/revoke`, carol);
    assert.equal(h7.statusCode, 200, "H7");
    assert.deepEqual(h7.json(), revoked, "H7 body");

    rig.setTime("2026-12-01T10:02:00.000Z");
    const h8 = await call(rig.server, "POST", `${GRANTS}/${g(1)}/revoke`, carol);
    assert.equal(h8.statusCode, 200, "H8");
    assert.deepEqual(h8.json(), revoked, "H8 body");

    const h9a = await call(rig.server, "POST", `${GRANTS}/${g(99)}/revoke`, carol);
    assert.equal(h9a.statusCode, 404, "H9 unknown");
    assert.deepEqual(errOf(h9a.json()), err("NOT_FOUND", { id: g(99) }), "H9 unknown body");
    const h9b = await call(rig.server, "POST", `${GRANTS}/${g(2)}/revoke`, mallory);
    assert.equal(h9b.statusCode, 404, "H9 foreign");
    assert.deepEqual(errOf(h9b.json()), err("NOT_FOUND", { id: g(2) }), "H9 foreign body");
    const h9c = await call(rig.server, "POST", `${GRANTS}/Bad/revoke`, carol);
    assert.equal(h9c.statusCode, 400, "H9 malformed");
    assert.deepEqual(
      h9c.json(),
      fields("params/id", 'must match pattern "^alias_grant_[a-z0-9-]{1,48}$"'),
      "H9 malformed body",
    );

    const h10 = await call(rig.server, "GET", GRANTS, mallory);
    assert.equal(h10.statusCode, 200, "H10");
    assert.deepEqual(h10.json(), { items: [], next_cursor: null }, "H10 body");
    const logged = await events(rig, "llm.alias_grant%");
    assert.deepEqual(
      logged.map((e) => [e.type, e.target]),
      [
        ["llm.alias_grant_created", { kind: "alias_grant", id: g(1) }],
        ["llm.alias_grant_created", { kind: "alias_grant", id: g(2) }],
        ["llm.alias_grant_revoked", { kind: "alias_grant", id: g(1) }],
      ],
      "H10 audit",
    );
  } finally {
    await closeRig(rig);
  }
});

test("C-7d288115 E1 to E7 refusals answer their code and write nothing", async () => {
  assert.equal(typeof registerModelGrantRoutes, "function");
  const rig = await makeRig();
  try {
    const carol = session(rig, "carol");
    const post = (body: unknown) => call(rig.server, "POST", GRANTS, carol, body);

    const e1 = await post({ ...ROLE, modelAlias: "nope" });
    assert.equal(e1.statusCode, 404, "E1");
    assert.deepEqual(errOf(e1.json()), err("NOT_FOUND", { modelAlias: "nope" }), "E1 body");
    const e2 = await post({ ...ROLE, modelAlias: "b-only" });
    assert.equal(e2.statusCode, 404, "E2");
    assert.deepEqual(errOf(e2.json()), err("NOT_FOUND", { modelAlias: "b-only" }), "E2 body");

    const bad: [string, unknown, string, string][] = [
      ["no subject", { modelAlias: "haiku-fast" }, "body/subject", "must have required property 'subject'"],
      ["role missing", { subject: { kind: "role" }, modelAlias: "haiku-fast" }, "body/subject/role", "required"],
      ["user missing", { subject: { kind: "user" }, modelAlias: "haiku-fast" }, "body/subject/userId", "required"],
      [
        "role on user",
        { subject: { kind: "user", userId: "u", role: "author" }, modelAlias: "haiku-fast" },
        "body/subject/role",
        "not_allowed",
      ],
      [
        "userId on role",
        { subject: { kind: "role", role: "author", userId: "u" }, modelAlias: "haiku-fast" },
        "body/subject/userId",
        "not_allowed",
      ],
      [
        "kind group",
        { subject: { kind: "group" }, modelAlias: "haiku-fast" },
        "body/subject/kind",
        "must be equal to one of the allowed values",
      ],
      [
        "role Admin",
        { subject: { kind: "role", role: "Admin" }, modelAlias: "haiku-fast" },
        "body/subject/role",
        'must match pattern "^[a-z][a-z0-9_]{0,31}$"',
      ],
      [
        "alias Haiku",
        { ...ROLE, modelAlias: "Haiku" },
        "body/modelAlias",
        'must match pattern "^[a-z][a-z0-9_-]{0,63}$"',
      ],
      ["extra", { ...ROLE, extra: 1 }, "body/extra", "must NOT have additional properties"],
    ];
    for (const [name, body, field, message] of bad) {
      const r = await post(body);
      assert.equal(r.statusCode, 400, `E3 ${name}`);
      assert.deepEqual(r.json(), fields(field, message), `E3 ${name} body`);
    }
    assert.equal(await grantCount(rig), 0, "E3 writes nothing");

    await withTenantTx(rig.db.appPool, rig.a, (tx) =>
      tx.query(
        `INSERT INTO ursitoare.llm_alias_grant
           (tenant_id, grant_id, subject_kind, subject_ref, alias_name, state, created_by, created_at)
         SELECT $1, 'alias_grant_s' || lpad(i::text, 4, '0'), 'role', 'author', 'haiku-fast', 'active',
                'u_carol', '2026-12-01T10:00:00Z'
         FROM generate_series(1, 256) AS i`,
        [rig.a.tenantId],
      ),
    );
    const e4 = await post(ROLE);
    assert.equal(e4.statusCode, 422, "E4");
    assert.deepEqual(errOf(e4.json()), err("OPERATION_REFUSED", { reason: "limit" }), "E4 body");
    assert.equal(await grantCount(rig), 256, "E4 rows");

    const e5a = await call(rig.server, "POST", GRANTS, session(rig, "alice"), ROLE);
    const e5b = await call(rig.server, "POST", `${GRANTS}/alias_grant_s0001/revoke`, session(rig, "bob"));
    const e5c = await call(rig.server, "GET", GRANTS, session(rig, "ada"));
    const e5d = await call(rig.server, "GET", GRANTS, null);
    const decisionIds: string[] = [];
    for (const r of [e5a, e5b, e5c]) {
      assert.equal(r.statusCode, 403, "E5 forbidden");
      const body = r.json() as { error: { code: string; details: { decisionId: unknown } } };
      assert.equal(body.error.code, "FORBIDDEN");
      assert.equal(typeof body.error.details.decisionId, "string", "E5 decisionId");
      decisionIds.push(String(body.error.details.decisionId));
    }
    assert.equal(e5d.statusCode, 401, "E5 no session");
    assert.equal((e5d.json() as { error: { code: string } }).error.code, "UNAUTHENTICATED");
    assert.equal(await grantCount(rig), 256, "E5 rows");
    const denied = await events(rig, "authz.denied");
    assert.deepEqual(
      denied.map((e) => e.target),
      [
        { kind: "action", id: "deploy_policy" },
        { kind: "action", id: "deploy_policy" },
        { kind: "action", id: "read_registry" },
      ],
      "E5 targets",
    );
    assert.deepEqual(
      denied.map((e) => e.payload),
      [
        { route: GRANTS, method: "POST", decisionId: decisionIds[0], resourceType: "Tenant" },
        { route: `${GRANTS}/:id/revoke`, method: "POST", decisionId: decisionIds[1], resourceType: "Tenant" },
        { route: GRANTS, method: "GET", decisionId: decisionIds[2], resourceType: "Tenant" },
      ],
      "E5 payloads",
    );

    const e6a = await call(rig.server, "GET", `${GRANTS}?limit=0`, carol);
    assert.equal(e6a.statusCode, 400, "E6 limit");
    assert.deepEqual(e6a.json(), fields("querystring/limit", "must be >= 1"), "E6 limit body");
    const e6b = await call(rig.server, "GET", `${GRANTS}?cursor=zzz`, carol);
    assert.equal(e6b.statusCode, 400, "E6 cursor");
    assert.deepEqual(errOf(e6b.json()), err("CURSOR_INVALID"), "E6 cursor body");

    const bare = await makeServer(rig, { pool: null, pepPool: null, engineKey: KEY }, undefined);
    for (const r of [
      await call(bare, "GET", GRANTS, carol),
      await call(bare, "POST", GRANTS, carol, ROLE),
      await call(bare, "POST", `${GRANTS}/${g(1)}/revoke`, carol),
    ]) {
      assert.equal(r.statusCode, 503, "E7");
      assert.deepEqual(errOf(r.json()), err("AUTHZ_UNAVAILABLE"), "E7 body");
    }
  } finally {
    await closeRig(rig);
  }
});

test("C-7d288115 K1 to K3 and F1 to F5 paging without a key and a failing store", async () => {
  assert.equal(typeof registerModelGrantRoutes, "function");
  const rig = await makeRig({ engineKey: null, failing: true });
  try {
    const carol = session(rig, "carol");
    const c1 = await call(rig.server, "POST", GRANTS, carol, ROLE);
    const c2 = await call(rig.server, "POST", GRANTS, carol, { ...ROLE, modelAlias: "opus-big" });
    assert.equal(c1.statusCode, 201, "K1 first");
    assert.equal(c2.statusCode, 201, "K1 second");
    const k1 = await call(rig.server, "GET", GRANTS, carol);
    assert.equal(k1.statusCode, 200, "K1");
    const k1body = k1.json() as { items: unknown[]; next_cursor: unknown };
    assert.equal(k1body.items.length, 2, "K1 items");
    assert.equal(k1body.next_cursor, null, "K1 cursor");

    for (const url of [`${GRANTS}?limit=1`, `${GRANTS}?cursor=abc`]) {
      const r = await call(rig.server, "GET", url, carol);
      assert.equal(r.statusCode, 503, `K2 ${url}`);
      assert.deepEqual(errOf(r.json()), err("ENGINE_KEY_REQUIRED"), `K2 ${url} body`);
    }

    const steps: [string, () => Promise<Injected>][] = [
      ["INSERT INTO ursitoare.llm_alias_grant", () => call(rig.server, "POST", GRANTS, carol, ROLE)],
      ["FROM ursitoare.llm_alias_grant", () => call(rig.server, "GET", GRANTS, carol)],
      ["FROM ursitoare.policy_set", () => call(rig.server, "GET", GRANTS, carol)],
      ["UPDATE ursitoare.llm_alias_grant", () => call(rig.server, "POST", `${GRANTS}/${g(1)}/revoke`, carol)],
    ];
    for (const [text, run] of steps) {
      rig.failOn.text = text;
      const r = await run();
      assert.equal(r.statusCode, 500, `F ${text}`);
      assert.deepEqual(r.json(), INTERNAL, `F ${text} body`);
    }
    rig.failOn.text = null;
    assert.equal(await grantCount(rig), 2, "F5 grants");
    assert.equal((await events(rig, "llm.alias_grant%")).length, 2, "F5 events");
    const f5 = await call(rig.server, "GET", GRANTS, carol);
    assert.equal(f5.statusCode, 200, "F5 list");
  } finally {
    await closeRig(rig);
  }
});

test("C-9ab4dd6d V1 to V7 a grant and its revocation wait for a deploy", async () => {
  assert.equal(typeof registerModelGrantRoutes, "function");
  const rig = await makeRig();
  try {
    const carol = session(rig, "carol");
    const alice = session(rig, "alice");
    const aliceEntity = { tenantId: "tenant_a", userId: alice.userId, kind: "human", roles: ["author"], teams: [] } as const;
    const P = async () => (await call(rig.server, "GET", "/api/v1/policies", carol)).json() as {
      current: { version: string } | null;
      pendingGrants: number;
    };
    const L = async () =>
      ((await call(rig.server, "GET", GRANTS, carol)).json() as {
        items: { id: string; state: string; deployed: boolean }[];
      }).items.map((i) => [i.id, i.state, i.deployed]);
    const CHK = async (alias: string) => {
      const d = await rig.rt.engine.check(
        invokeLlmRequest({
          ctx: rig.a,
          principal: { ...aliasPrincipal(aliceEntity) },
          flow: { id: "rf-1-core", ownerTeam: "finance" },
          nodeId: "extract",
          nodeKind: "llm.extract",
          providerId: "claude",
          region: "eu",
          modelAlias: alias,
          modelProfile: null,
          taint: ["untrusted"],
          egress: null,
        }),
      );
      return [d.decision, d.reasons, d.errors];
    };
    const DENY = ["deny", [], []];
    const deploy = async () => {
      const r = await call(rig.server, "POST", "/api/v1/policies/deploy", carol, { source: "" });
      assert.equal(r.statusCode, 201, "deploy");
      return r.json() as { version: string; source: string; grantIds: string[] };
    };

    assert.deepEqual(await P(), { current: null, pendingGrants: 0 }, "V1 list");
    assert.deepEqual(await CHK("haiku-fast"), DENY, "V1 check");

    const v2 = await call(rig.server, "POST", GRANTS, carol, ROLE);
    assert.equal(v2.statusCode, 201, "V2 create");
    assert.equal((v2.json() as { deployed: boolean }).deployed, false, "V2 deployed");
    assert.equal((await P()).pendingGrants, 1, "V2 pending");
    assert.deepEqual(await L(), [[g(1), "active", false]], "V2 list");
    assert.deepEqual(await CHK("haiku-fast"), DENY, "V2 check");

    rig.setTime("2026-12-01T10:01:00.000Z");
    const d1 = await deploy();
    assert.deepEqual(d1.grantIds, [], "V3 grantIds");
    assert.equal(d1.source, "", "V3 source");
    const after1 = await P();
    assert.equal(after1.pendingGrants, 0, "V3 pending");
    assert.equal(after1.current?.version, d1.version, "V3 version");
    assert.deepEqual(await L(), [[g(1), "active", true]], "V3 list");
    assert.deepEqual(await CHK("haiku-fast"), ["allow", [g(1)], []], "V3 allow");
    assert.deepEqual(await CHK("opus-big"), DENY, "V3 other alias");

    rig.setTime("2026-12-01T10:02:00.000Z");
    const rev = await call(rig.server, "POST", `${GRANTS}/${g(1)}/revoke`, carol);
    assert.equal(rev.statusCode, 200, "V4 revoke");
    const revBody = rev.json() as { state: string; deployed: boolean };
    assert.equal(revBody.state, "revoked", "V4 state");
    assert.equal(revBody.deployed, false, "V4 deployed");
    assert.equal((await P()).pendingGrants, 1, "V4 pending");
    assert.deepEqual(await L(), [[g(1), "revoked", false]], "V4 list");
    assert.deepEqual(await CHK("haiku-fast"), ["allow", [g(1)], []], "V4 still allowed");

    rig.setTime("2026-12-01T10:03:00.000Z");
    const d2 = await deploy();
    assert.equal((await P()).pendingGrants, 0, "V5 pending");
    assert.deepEqual(await L(), [[g(1), "revoked", true]], "V5 list");
    assert.deepEqual(await CHK("haiku-fast"), DENY, "V5 denied");

    rig.setTime("2026-12-01T10:04:00.000Z");
    const second = await call(rig.server, "POST", GRANTS, carol, {
      subject: { kind: "role", role: "approver" },
      modelAlias: "opus-big",
    });
    assert.equal((second.json() as { id: string }).id, g(2), "V6 id");
    assert.equal((await P()).pendingGrants, 1, "V6 pending after create");
    const rev2 = await call(rig.server, "POST", `${GRANTS}/${g(2)}/revoke`, carol);
    assert.equal((rev2.json() as { deployed: boolean }).deployed, true, "V6 revoked deployed");
    assert.equal((await P()).pendingGrants, 0, "V6 pending after revoke");
    assert.deepEqual(
      await L(),
      [
        [g(1), "revoked", true],
        [g(2), "revoked", true],
      ],
      "V6 list",
    );

    const deployedEvents = await events(rig, "policy.deployed");
    assert.deepEqual(
      deployedEvents.map((e) => e.payload),
      [
        { version: d1.version, grantIds: [], extraIds: [g(1)] },
        { version: d2.version, grantIds: [] },
      ],
      "V7 payloads",
    );
    const mallory = await call(rig.server, "GET", "/api/v1/policies", session(rig, "mallory"));
    assert.deepEqual(mallory.json(), { current: null, pendingGrants: 0 }, "V7 tenant B");
  } finally {
    await closeRig(rig);
  }
});

function aliasPrincipal(p: { tenantId: string; userId: string; kind: "human"; roles: readonly string[]; teams: readonly string[] }) {
  return { tenantId: p.tenantId, userId: p.userId, kind: p.kind, roles: [...p.roles], teams: [...p.teams] };
}
