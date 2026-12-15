import assert from "node:assert/strict";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import type { KeyMaterial } from "../audit/index.ts";
import { listAuditEvents } from "../audit/index.ts";
import type { AuditEventFilter, AuditEventRecord } from "../audit/index.ts";
import type { Clock } from "../core/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import { createLogger, noopTracer } from "../observability/index.ts";
import type { LogDestination } from "../observability/index.ts";
import { createPolicyEngine, defaultSrcDir } from "../pdp/index.ts";
import type { PolicyEngine } from "../pdp/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { createTestSession } from "../../test/support/api-session.ts";
import { seedFlowActors } from "../../test/support/flow-actors.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { registerContextSourceRoutes } from "./context-source-routes.ts";
import { installPep } from "./pep.ts";
import { buildServer } from "./server.ts";

const CLOCK: Clock = fixedClock("2026-12-10T09:00:00Z");
const AT = "2026-12-10T09:00:00.000000Z";
const BASE_URL = "http://127.0.0.1:8080";
const KEY: KeyMaterial = { reveal: () => "k".repeat(64) };
const SOURCES = "/api/v1/context-sources";
const URI = "resource://policies/ap-limits";
const TEXT_7500 = "AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.";
const TEXT_9000 = "AP-LIMIT-9000: Invoices up to 9000 EUR are auto-approved.";
const D1 = "sha256:178dedee4e08b38390718b684731353f32d2ed2b305dcf48e9513d6ed29ae7f9";

const REG0 = {
  uri: URI,
  title: "AP approval limits",
  ownerTeam: "finance",
  dataClass: "private" as const,
  text: TEXT_7500,
};

const ITEM_KEYS = [
  "id",
  "uri",
  "title",
  "ownerTeam",
  "dataClass",
  "tier",
  "state",
  "currentVersion",
  "createdBy",
  "createdAt",
  "updatedAt",
];

const DETAIL_KEYS = [...ITEM_KEYS, "digest", "tokens", "versions"];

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
  clock: Clock;
  engine: PolicyEngine;
  sessions: Record<string, Session>;
  servers: FastifyInstance[];
}

interface Injected {
  statusCode: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
  json: () => unknown;
}

interface ErrorBody {
  error: {
    code: string;
    message: string;
    details?: {
      fields?: { field: string; message: string }[];
      reason?: string;
      decisionId?: unknown;
    };
  };
}

interface VersionBody {
  version: number;
  digest: string;
  tokens: number;
  retired: boolean;
  createdBy: string;
  createdAt: string;
  text: string;
}

interface SourceBody {
  id: string;
  uri: string;
  title: string;
  ownerTeam: string;
  dataClass: string;
  tier: string;
  state: string;
  currentVersion: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  digest: string;
  tokens: number;
  versions: VersionBody[];
}

interface PageBody {
  items: SourceBody[];
  next_cursor: string | null;
}

function id(n: number): string {
  return `ctx_00000000-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
}

function silentLogger() {
  return createLogger({ level: "silent", destination: silentDestination });
}

async function addServer(
  rig: Rig,
  opts: { pool: TenantPool | null; engineKey: KeyMaterial | null },
): Promise<FastifyInstance> {
  const server = await buildServer({
    version: "0.0.0",
    ids: sequentialIds(100),
    logger: silentLogger(),
    tracer: noopTracer,
  });
  rig.servers.push(server);
  installPep(server, {
    pool: rig.db.appPool,
    engine: rig.engine,
    clock: rig.clock,
    publicBaseUrl: BASE_URL,
  });
  assert.doesNotThrow(() => {
    registerContextSourceRoutes(server, {
      pool: opts.pool,
      clock: rig.clock,
      ids: sequentialIds(0),
      engineKey: opts.engineKey,
    });
  }, "registerContextSourceRoutes");
  return server;
}

async function makeRig(): Promise<Rig> {
  const db = await withTestDatabase();
  const { a, b } = await seedTwoTenants(db);
  await seedFlowActors(
    db,
    a,
    [
      { subject: "alice", roles: ["author"], teams: ["finance"] },
      { subject: "bob", roles: ["approver"], teams: ["finance"] },
      { subject: "carol", roles: ["tenant_admin"], teams: [] },
      { subject: "nora", roles: [], teams: [] },
    ],
    CLOCK,
  );
  await seedFlowActors(
    db,
    b,
    [
      { subject: "mallory", roles: ["author"], teams: [] },
      { subject: "zed", roles: ["tenant_admin"], teams: [] },
    ],
    CLOCK,
  );
  const sessions: Record<string, Session> = {};
  for (const who of ["alice", "bob", "carol", "nora"]) {
    sessions[who] = await createTestSession(db, a, who, CLOCK);
  }
  for (const who of ["mallory", "zed"]) {
    sessions[who] = await createTestSession(db, b, who, CLOCK);
  }
  const engine = await createPolicyEngine({
    srcDir: defaultSrcDir(),
    clock: CLOCK,
    ids: sequentialIds(200),
    logger: silentLogger(),
  });
  const rig: Rig = { db, a, b, clock: CLOCK, engine, sessions, servers: [] };
  await addServer(rig, { pool: db.appPool, engineKey: KEY });
  return rig;
}

async function closeRig(rig: Rig): Promise<void> {
  for (const server of rig.servers) {
    await server.close();
  }
  await rig.db.close();
}

function sessionOf(rig: Rig, who: string): Session {
  const found = rig.sessions[who];
  if (found === undefined) throw new Error(`no session for ${who}`);
  return found;
}

async function call(
  server: FastifyInstance,
  session: Session | null,
  method: "GET" | "POST",
  url: string,
  payload?: object,
  key?: string,
): Promise<Injected> {
  const headers: Record<string, string> = {};
  if (session !== null) {
    headers["cookie"] = session.cookie;
    if (method !== "GET") headers["x-csrf-token"] = session.csrfToken;
  }
  if (key !== undefined) headers["idempotency-key"] = key;
  const options: {
    method: "GET" | "POST";
    url: string;
    headers: Record<string, string>;
    payload?: object;
  } = { method, url, headers };
  if (payload !== undefined) options.payload = payload;
  return (await server.inject(options)) as unknown as Injected;
}

function errorOf(response: Injected): ErrorBody["error"] {
  return (response.json() as ErrorBody).error;
}

function fieldsOf(response: Injected): { field: string; message: string }[] {
  return errorOf(response).details?.fields ?? [];
}

async function counts(rig: Rig, ctx: TenantContext): Promise<{ s: number; v: number }> {
  return withTenantTx(rig.db.appPool, ctx, async (tx) => {
    const result = await tx.query<{ s: number; v: number }>(
      `SELECT (SELECT count(*) FROM ursitoare.context_source)::int AS s,
              (SELECT count(*) FROM ursitoare.context_source_version)::int AS v`,
    );
    const row = result.rows[0];
    assert.ok(row !== undefined, "the count query returned a row");
    return row;
  });
}

async function events(
  rig: Rig,
  ctx: TenantContext,
  filter: AuditEventFilter,
): Promise<AuditEventRecord[]> {
  return listAuditEvents(rig.db.appPool, ctx, { filter, order: "asc", limit: 50 });
}

test("C-b0063f25 the admin registers every member lists and the routes refuse others", async () => {
  const rig = await makeRig();
  try {
    const server = rig.servers[0];
    if (server === undefined) assert.fail("the default server is built");
    const carol = sessionOf(rig, "carol");
    const alice = sessionOf(rig, "alice");
    const bob = sessionOf(rig, "bob");
    const mallory = sessionOf(rig, "mallory");
    const zed = sessionOf(rig, "zed");

    const created = await call(server, carol, "POST", SOURCES, REG0);
    assert.equal(created.statusCode, 201, "carol registers the source");
    const detail = created.json() as SourceBody;
    assert.deepEqual(Object.keys(detail).sort(), [...DETAIL_KEYS].sort(), "the detail keys");
    assert.equal(detail.id, id(0));
    assert.equal(detail.uri, URI);
    assert.equal(detail.title, "AP approval limits");
    assert.equal(detail.ownerTeam, "finance");
    assert.equal(detail.dataClass, "private");
    assert.equal(detail.tier, "approved");
    assert.equal(detail.state, "active");
    assert.equal(detail.currentVersion, 1);
    assert.equal(detail.createdBy, carol.userId);
    assert.equal(detail.createdAt, AT);
    assert.equal(detail.updatedAt, AT);
    assert.equal(detail.digest, D1);
    assert.equal(detail.tokens, 15);
    assert.deepEqual(detail.versions, [
      {
        version: 1,
        digest: D1,
        tokens: 15,
        retired: false,
        createdBy: carol.userId,
        createdAt: AT,
        text: TEXT_7500,
      },
    ]);

    const alicePost = await call(server, alice, "POST", SOURCES, {
      ...REG0,
      uri: "resource://policies/alice",
    });
    assert.equal(alicePost.statusCode, 403, "alice may not register");
    assert.equal(errorOf(alicePost).code, "FORBIDDEN");
    assert.equal(typeof errorOf(alicePost).details?.decisionId, "string");

    const bobDetail = await call(server, bob, "GET", `${SOURCES}/${id(0)}`);
    assert.equal(bobDetail.statusCode, 403, "bob may not read the detail");
    assert.equal(errorOf(bobDetail).code, "FORBIDDEN");
    assert.equal(typeof errorOf(bobDetail).details?.decisionId, "string");

    const denied = await events(rig, rig.a, { eventType: "authz.denied" });
    assert.equal(denied.length, 2, "one authz.denied event per refusal");
    assert.deepEqual(
      denied.map((event) => event.target),
      [
        { kind: "action", id: "register_context_source" },
        { kind: "action", id: "register_context_source" },
      ],
      "the denied action targets",
    );
    assert.deepEqual(
      denied.map((event) => event.actor),
      [
        { kind: "user", id: alice.userId },
        { kind: "user", id: bob.userId },
      ],
      "the denied actors",
    );

    for (const who of ["alice", "bob", "nora"]) {
      const listed = await call(server, sessionOf(rig, who), "GET", SOURCES);
      assert.equal(listed.statusCode, 200, `${who} lists`);
      const page = listed.json() as PageBody;
      assert.deepEqual(
        page.items.map((item) => item.uri),
        [URI],
        `${who} sees the source`,
      );
    }

    const malloryDetail = await call(server, mallory, "GET", `${SOURCES}/${id(0)}`);
    assert.equal(malloryDetail.statusCode, 403, "mallory may not read tenant A's detail");
    assert.equal(errorOf(malloryDetail).code, "FORBIDDEN");

    const malloryList = await call(server, mallory, "GET", SOURCES);
    assert.equal(malloryList.statusCode, 200, "mallory lists her own tenant");
    assert.deepEqual(malloryList.json(), { items: [], next_cursor: null });

    const zedDetail = await call(server, zed, "GET", `${SOURCES}/${id(0)}`);
    assert.equal(zedDetail.statusCode, 404, "zed cannot see tenant A's source");
    assert.equal(errorOf(zedDetail).code, "NOT_FOUND");

    const zedVersion = await call(server, zed, "POST", `${SOURCES}/${id(0)}/versions`, {
      text: "q",
    });
    assert.equal(zedVersion.statusCode, 404, "zed cannot version tenant A's source");
    assert.equal(errorOf(zedVersion).code, "NOT_FOUND");
  } finally {
    await closeRig(rig);
  }
});

test("C-dfdfe0b9 the list pages in uri order and carries names only", async () => {
  const rig = await makeRig();
  try {
    const server = rig.servers[0];
    if (server === undefined) assert.fail("the default server is built");
    const carol = sessionOf(rig, "carol");
    const bob = sessionOf(rig, "bob");
    const mallory = sessionOf(rig, "mallory");

    for (const [uri, text] of [
      ["resource://p/b", "t0"],
      ["resource://p/a", "t1"],
      ["resource://p/c", "t2"],
    ] as const) {
      const registered = await call(server, carol, "POST", SOURCES, { ...REG0, uri, text });
      assert.equal(registered.statusCode, 201, `register ${uri}`);
    }

    const first = await call(server, bob, "GET", `${SOURCES}?limit=2`);
    assert.equal(first.statusCode, 200, "page 1");
    const page1 = first.json() as PageBody;
    assert.deepEqual(
      page1.items.map((item) => item.uri),
      ["resource://p/a", "resource://p/b"],
      "page 1 is in uri order",
    );
    assert.equal(typeof page1.next_cursor, "string", "page 1 has a cursor");
    const firstItem = page1.items[0];
    if (firstItem === undefined) assert.fail("page 1 has an item");
    assert.deepEqual(Object.keys(firstItem).sort(), [...ITEM_KEYS].sort(), "an item carries names only");

    const second = await call(
      server,
      bob,
      "GET",
      `${SOURCES}?limit=2&cursor=${encodeURIComponent(page1.next_cursor ?? "")}`,
    );
    assert.equal(second.statusCode, 200, "page 2");
    const page2 = second.json() as PageBody;
    assert.deepEqual(
      page2.items.map((item) => item.uri),
      ["resource://p/c"],
      "page 2 holds the last source",
    );
    assert.equal(page2.next_cursor, null, "page 2 has no cursor");

    const cursor = page1.next_cursor ?? "";
    const tampered = `${cursor.slice(0, -2)}xx`;
    const bad = await call(server, bob, "GET", `${SOURCES}?cursor=${encodeURIComponent(tampered)}`);
    assert.equal(bad.statusCode, 400, "a tampered cursor is refused");
    assert.equal(errorOf(bad).code, "CURSOR_INVALID");

    const zero = await call(server, bob, "GET", `${SOURCES}?limit=0`);
    assert.equal(zero.statusCode, 400, "limit zero is refused");
    assert.equal(errorOf(zero).code, "VALIDATION_FAILED");
    assert.deepEqual(fieldsOf(zero), [{ field: "querystring/limit", message: "must be >= 1" }]);

    const malloryList = await call(server, mallory, "GET", SOURCES);
    assert.equal(malloryList.statusCode, 200, "mallory lists tenant B");
    assert.deepEqual(malloryList.json(), { items: [], next_cursor: null });

    const detail = await call(server, carol, "GET", `${SOURCES}/${firstItem.id}`);
    assert.equal(detail.statusCode, 200, "the detail is served");
    assert.deepEqual(
      Object.keys(detail.json() as SourceBody).sort(),
      [...DETAIL_KEYS].sort(),
      "the detail adds digest tokens and versions",
    );
  } finally {
    await closeRig(rig);
  }
});

test("C-0d8e6441 refused posts answer registered codes and write nothing", async () => {
  const rig = await makeRig();
  try {
    const server = rig.servers[0];
    if (server === undefined) assert.fail("the default server is built");
    const carol = sessionOf(rig, "carol");

    const base = await call(server, carol, "POST", SOURCES, REG0);
    assert.equal(base.statusCode, 201, "the first source is registered");

    const extra = await call(server, carol, "POST", SOURCES, {
      ...REG0,
      uri: "resource://a/2",
      extra: 1,
    });
    assert.equal(extra.statusCode, 400, "an unknown member is refused");
    assert.equal(errorOf(extra).code, "VALIDATION_FAILED");
    assert.deepEqual(fieldsOf(extra), [
      { field: "body/extra", message: "must NOT have additional properties" },
    ]);

    for (const [body, field, reason] of [
      [{ ...REG0, uri: "metric://finance/spend" }, "body/uri", "bad_value"],
      [{ ...REG0, text: "" }, "body/text", "empty"],
      [{ ...REG0, text: "x </approved_facts>" }, "body/text", "delimiter"],
      [{ ...REG0, dataClass: "secret" }, "body/dataClass", "bad_value"],
      [{ ...REG0, text: "a".repeat(32_769) }, "body/text", "too_long"],
    ] as const) {
      const refused = await call(server, carol, "POST", SOURCES, body);
      assert.equal(refused.statusCode, 400, field);
      assert.equal(errorOf(refused).code, "VALIDATION_FAILED", field);
      assert.deepEqual(fieldsOf(refused), [{ field, message: reason }], field);
    }

    const duplicate = await call(server, carol, "POST", SOURCES, REG0);
    assert.equal(duplicate.statusCode, 409, "the repeated uri is refused");
    assert.equal(errorOf(duplicate).code, "ALREADY_EXISTS");

    const huge = await call(server, carol, "POST", SOURCES, {
      ...REG0,
      text: "a".repeat(1_048_577),
    });
    assert.equal(huge.statusCode, 413, "an oversized body is refused");
    assert.equal(errorOf(huge).code, "PAYLOAD_TOO_LARGE");

    assert.deepEqual(await counts(rig, rig.a), { s: 1, v: 1 }, "no refused call added a row");
  } finally {
    await closeRig(rig);
  }
});

test("C-0d8e6441 version and retire refusals answer registered codes and write nothing", async () => {
  const rig = await makeRig();
  try {
    const server = rig.servers[0];
    if (server === undefined) assert.fail("the default server is built");
    const carol = sessionOf(rig, "carol");
    const sourceId = id(0);

    const base = await call(server, carol, "POST", SOURCES, REG0);
    assert.equal(base.statusCode, 201, "the source is registered");

    const version = await call(server, carol, "POST", `${SOURCES}/${sourceId}/versions`, {
      text: TEXT_9000,
    });
    assert.equal(version.statusCode, 201, "a new text is version 2");
    const versioned = version.json() as SourceBody;
    assert.equal(versioned.currentVersion, 2);
    assert.equal(versioned.versions.length, 2);

    const same = await call(server, carol, "POST", `${SOURCES}/${sourceId}/versions`, {
      text: TEXT_9000,
    });
    assert.equal(same.statusCode, 422, "the same text is refused");
    assert.equal(errorOf(same).code, "OPERATION_REFUSED");
    assert.deepEqual(errorOf(same).details, { reason: "unchanged" });

    const retired = await call(server, carol, "POST", `${SOURCES}/${sourceId}/retire`, {});
    assert.equal(retired.statusCode, 200, "the first retire changes the source");
    const retiredBody = retired.json() as SourceBody;
    assert.equal(retiredBody.state, "retired");
    assert.equal(retiredBody.currentVersion, 3);

    const again = await call(server, carol, "POST", `${SOURCES}/${sourceId}/retire`, {});
    assert.equal(again.statusCode, 200, "the second retire does nothing");
    assert.equal((again.json() as SourceBody).currentVersion, 3);

    const retiredVersion = await call(
      server,
      carol,
      "POST",
      `${SOURCES}/${sourceId}/versions`,
      { text: "zzz" },
    );
    assert.equal(retiredVersion.statusCode, 409, "a retired source takes no text");
    assert.equal(errorOf(retiredVersion).code, "CONTEXT_SOURCE_RETIRED");

    const unknownId = id(255);
    for (const [method, url, body] of [
      ["GET", `${SOURCES}/${unknownId}`, undefined],
      ["POST", `${SOURCES}/${unknownId}/versions`, { text: "q" }],
      ["POST", `${SOURCES}/${unknownId}/retire`, {}],
    ] as const) {
      const response = await call(server, carol, method, url, body);
      assert.equal(response.statusCode, 404, url);
      assert.equal(errorOf(response).code, "NOT_FOUND", url);
    }

    for (const [method, url, body] of [
      ["GET", `${SOURCES}/ctx_x`, undefined],
      ["POST", `${SOURCES}/ctx_x/versions`, { text: "q" }],
      ["POST", `${SOURCES}/ctx_x/retire`, {}],
    ] as const) {
      const response = await call(server, carol, method, url, body);
      assert.equal(response.statusCode, 400, url);
      assert.equal(errorOf(response).code, "VALIDATION_FAILED", url);
      assert.equal(fieldsOf(response)[0]?.field, "params/id", url);
    }

    assert.deepEqual(await counts(rig, rig.a), { s: 1, v: 3 }, "no refused call added a row");
  } finally {
    await closeRig(rig);
  }
});

test("C-0d8e6441 a null pool and a null engine key answer registered codes", async () => {
  const rig = await makeRig();
  try {
    const server = rig.servers[0];
    if (server === undefined) assert.fail("the default server is built");
    const carol = sessionOf(rig, "carol");
    const alice = sessionOf(rig, "alice");

    for (const uri of ["resource://p/a", "resource://p/b", "resource://p/c"]) {
      const registered = await call(server, carol, "POST", SOURCES, { ...REG0, uri });
      assert.equal(registered.statusCode, 201, `register ${uri}`);
    }

    const noPool = await addServer(rig, { pool: null, engineKey: KEY });
    for (const [who, method, url, body] of [
      ["carol", "POST", SOURCES, REG0],
      ["alice", "GET", SOURCES, undefined],
      ["carol", "GET", `${SOURCES}/${id(0)}`, undefined],
    ] as const) {
      const response = await call(noPool, sessionOf(rig, who), method, url, body);
      assert.equal(response.statusCode, 503, `${who} ${method} ${url}`);
      assert.equal(errorOf(response).code, "AUTHZ_UNAVAILABLE", `${who} ${method} ${url}`);
    }

    const noKey = await addServer(rig, { pool: rig.db.appPool, engineKey: null });
    const cursor = await call(noKey, alice, "GET", `${SOURCES}?cursor=abc`);
    assert.equal(cursor.statusCode, 503, "a cursor needs the engine key");
    assert.equal(errorOf(cursor).code, "ENGINE_KEY_REQUIRED");

    const one = await call(noKey, alice, "GET", `${SOURCES}?limit=1`);
    assert.equal(one.statusCode, 503, "a further page needs the engine key");
    assert.equal(errorOf(one).code, "ENGINE_KEY_REQUIRED");

    const whole = await call(noKey, alice, "GET", `${SOURCES}?limit=200`);
    assert.equal(whole.statusCode, 200, "a whole page fits without a key");
    assert.equal((whole.json() as PageBody).items.length, 3);

    assert.deepEqual(await counts(rig, rig.a), { s: 3, v: 3 }, "no refused call added a row");
  } finally {
    await closeRig(rig);
  }
});

test("C-9d07400c posts are idempotent", async () => {
  const rig = await makeRig();
  try {
    const server = rig.servers[0];
    if (server === undefined) assert.fail("the default server is built");
    const carol = sessionOf(rig, "carol");
    const body = { ...REG0, uri: "resource://policies/idempotent" };

    const first = await call(server, carol, "POST", SOURCES, body, "key-0001");
    assert.equal(first.statusCode, 201, "the first post creates the source");

    const replay = await call(server, carol, "POST", SOURCES, body, "key-0001");
    assert.equal(replay.statusCode, 201, "the replay answers 201");
    assert.equal(replay.headers["idempotent-replayed"], "true", "the replay is marked");
    assert.deepEqual(replay.json(), first.json(), "the replay holds the same body");

    const other = await call(
      server,
      carol,
      "POST",
      SOURCES,
      { ...REG0, uri: "resource://policies/other" },
      "key-0001",
    );
    assert.equal(other.statusCode, 422, "the key cannot be reused for another body");
    assert.equal(errorOf(other).code, "IDEMPOTENCY_KEY_REUSED");

    assert.deepEqual(await counts(rig, rig.a), { s: 1, v: 1 }, "one source exists");
  } finally {
    await closeRig(rig);
  }
});
