import assert from "node:assert/strict";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import type { KeyMaterial } from "../audit/index.ts";
import type { Clock } from "../core/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import { createConfirmationReader, resolveProfile } from "../llm/index.ts";
import type { ProfileRefCopy } from "../llm/index.ts";
import { createLogger, noopTracer } from "../observability/index.ts";
import type { LogDestination } from "../observability/index.ts";
import { createPolicyEngine, defaultSrcDir } from "../pdp/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { createTestSession } from "../../test/support/api-session.ts";
import { seedFlowActors } from "../../test/support/flow-actors.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { editingCatalogue, seedEditingWorld } from "../../test/support/profile-editing-seed.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { installPep } from "./pep.ts";
import { registerProfileRoutes } from "./profile-routes.ts";
import { buildServer } from "./server.ts";

const CLOCK: Clock = fixedClock("2026-12-01T10:00:00.000Z");
const U0 = "2026-12-01T10:00:00.000000Z";
const BASE_URL = "http://127.0.0.1:8080";
const PROFILES = "/api/v1/profiles";
const KEY: KeyMaterial = { reveal: () => "k".repeat(64) };
const DEFAULT: ProfileRefCopy = { kind: "profile_alias", name: "default", alias: "production" };
const CAREFUL: ProfileRefCopy = { kind: "profile_alias", name: "careful", alias: "production" };
const FAST: ProfileRefCopy = { kind: "profile_alias", name: "fast", alias: "production" };
const DP = "adh1_dc421bd3bcd7e490b73271e38eda29a8d99287e18d4509e6c6c5f10949f2ee4c";
const DF = "adh1_275a1624008d3a5878fe6c0bfc58d5016ccbac128fa0049a73e417910a444a80";

const silentDestination: LogDestination = { write(): void {} };

function silentLogger() {
  return createLogger({ level: "silent", destination: silentDestination });
}

interface Session {
  cookie: string;
  userId: string;
  csrfToken: string;
}

interface Injected {
  statusCode: number;
  headers: Record<string, unknown>;
  json: () => unknown;
}

interface ErrorBody {
  error?: { code?: string; details?: unknown };
}

interface Field {
  field: string;
  message: string;
}

interface HeldRow {
  flow_id: string;
  kind: string;
  ref: string;
  held_version: number;
  diff_hash: string | null;
}

interface AuditRow {
  type: string;
  actor: unknown;
  target: unknown;
  payload: unknown;
}

interface Rig {
  db: TestDatabase;
  a: TenantContext;
  server: FastifyInstance;
  ids: Record<string, string>;
  sessions: Record<string, Session>;
}

async function assertLedger(db: TestDatabase): Promise<void> {
  const result = await db.ownerPool.query<{ version: number; name: string }>(
    "SELECT version, name FROM ursitoare.schema_migration WHERE version = 675",
  );
  const entry = result.rows[0];
  assert.ok(entry !== undefined, "the ledger holds version 675");
  assert.equal(entry.name, "llm_confirmation");
}

async function makeRig(): Promise<Rig> {
  const db = await withTestDatabase();
  try {
    await assertLedger(db);
    const { a, b } = await seedTwoTenants(db);
    const ids = await seedEditingWorld(db, a, CLOCK);
    await seedFlowActors(db, b, [{ subject: "mallory", roles: ["tenant_admin"], teams: [] }], CLOCK);
    const sessions: Record<string, Session> = {};
    for (const who of ["carol", "alice", "bob", "walt", "ada"]) {
      sessions[who] = await createTestSession(db, a, who, CLOCK);
    }
    sessions["mallory"] = await createTestSession(db, b, "mallory", CLOCK);
    const engine = await createPolicyEngine({
      srcDir: defaultSrcDir(),
      clock: CLOCK,
      ids: sequentialIds(1000),
      logger: silentLogger(),
    });
    const server = await buildServer({
      version: "0.0.0",
      ids: sequentialIds(100),
      logger: silentLogger(),
      tracer: noopTracer,
    });
    installPep(server, { pool: db.appPool, engine, clock: CLOCK, publicBaseUrl: BASE_URL });
    assert.doesNotThrow(() => {
      registerProfileRoutes(server, {
        pool: db.appPool,
        clock: CLOCK,
        engineKey: KEY,
        catalogueFor: async () => editingCatalogue(),
      });
    }, "registerProfileRoutes");
    return { db, a, server, ids, sessions };
  } catch (error) {
    await db.close();
    throw error;
  }
}

async function withRig(run: (rig: Rig) => Promise<void>): Promise<void> {
  const rig = await makeRig();
  try {
    await run(rig);
  } finally {
    await rig.server.close();
    await rig.db.close();
  }
}

function session(rig: Rig, who: string): Session {
  const found = rig.sessions[who];
  if (found === undefined) throw new Error(`no session for ${who}`);
  return found;
}

function send(
  server: FastifyInstance,
  method: "GET" | "POST" | "PUT",
  url: string,
  who: Session,
  payload?: unknown,
): Promise<Injected> {
  const options: {
    method: "GET" | "POST" | "PUT";
    url: string;
    headers: Record<string, string>;
    payload?: object;
  } = { method, url, headers: { cookie: who.cookie, "x-csrf-token": who.csrfToken } };
  if (payload !== undefined) options.payload = payload as object;
  return server.inject(options) as unknown as Promise<Injected>;
}

function codeOf(body: unknown): string {
  return (body as ErrorBody | null)?.error?.code ?? "<none>";
}

function detailsOf(body: unknown): unknown {
  return (body as ErrorBody | null)?.error?.details;
}

function fieldsOf(body: unknown): Field[] {
  const details = detailsOf(body) as { fields?: Field[] } | undefined;
  return details?.fields ?? [];
}

async function heldRows(rig: Rig): Promise<HeldRow[]> {
  return withTenantTx(rig.db.appPool, rig.a, async (tx) => {
    const result = await tx.query<HeldRow>(
      `SELECT flow_id, kind, ref, held_version, diff_hash
         FROM ursitoare.llm_flow_confirmation ORDER BY flow_id, kind, ref`,
    );
    return result.rows;
  });
}

async function eventsOf(rig: Rig, pattern: string): Promise<AuditRow[]> {
  return withTenantTx(rig.db.ownerPool, rig.a, async (tx) => {
    const result = await tx.query<AuditRow>(
      `SELECT event_type AS type, actor, target, payload FROM ursitoare.audit_event
        WHERE tenant_id = $1 AND event_type LIKE $2 ORDER BY seq`,
      [rig.a.tenantId, pattern],
    );
    return result.rows;
  });
}

function resolve(rig: Rig, ref: ProfileRefCopy, flowId: string): Promise<unknown> {
  return resolveProfile(
    { pool: rig.db.appPool, confirmations: createConfirmationReader(rig.db.appPool) },
    rig.a,
    ref,
    flowId,
  );
}

async function pinOf(rig: Rig, ref: ProfileRefCopy, flowId: string): Promise<[number, string, string]> {
  const pin = (await resolve(rig, ref, flowId)) as { modelVersion: number; providerId: string; region: string };
  return [pin.modelVersion, pin.providerId, pin.region];
}

async function pinProfileOf(
  rig: Rig,
  ref: ProfileRefCopy,
  flowId: string,
): Promise<[number, { temperature?: number; max_tokens?: number }]> {
  const pin = (await resolve(rig, ref, flowId)) as {
    profileVersion: number;
    params: { temperature?: number; max_tokens?: number };
  };
  return [pin.profileVersion, pin.params];
}

async function storeState(rig: Rig): Promise<unknown> {
  return withTenantTx(rig.db.appPool, rig.a, async (tx) => {
    const versions = await tx.query<{ n: string }>(
      "SELECT count(*) AS n FROM ursitoare.node_profile_version WHERE tenant_id = $1",
      [rig.a.tenantId],
    );
    const aliases = await tx.query<{ n: string }>(
      "SELECT count(*) AS n FROM ursitoare.node_profile_alias WHERE tenant_id = $1",
      [rig.a.tenantId],
    );
    return {
      versions: Number(versions.rows[0]?.n ?? -1),
      aliases: Number(aliases.rows[0]?.n ?? -1),
    };
  });
}

async function snapshot(rig: Rig): Promise<unknown> {
  return {
    store: await storeState(rig),
    rows: await heldRows(rig),
    firstBindings: await eventsOf(rig, "llm.first_binding"),
    profileEvents: await eventsOf(rig, "llm.profile%"),
  };
}

test("C-63e7b4f4 P1 lists careful default and fast", async () => {
  assert.equal(typeof registerProfileRoutes, "function");
  await withRig(async (rig) => {
    const response = await send(rig.server, "GET", PROFILES, session(rig, "alice"));
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), {
      items: [
        { name: "careful", aliases: [{ alias: "production", version: 1 }], latestVersion: 2 },
        { name: "default", aliases: [{ alias: "production", version: 1 }], latestVersion: 2 },
        { name: "fast", aliases: [], latestVersion: 1 },
      ],
      next_cursor: null,
    });
  });
});

test("C-63e7b4f4 P2 reads default with two versions and a missing name is 404", async () => {
  assert.equal(typeof registerProfileRoutes, "function");
  await withRig(async (rig) => {
    const author = session(rig, "carol").userId;
    const found = await send(rig.server, "GET", `${PROFILES}/default`, session(rig, "alice"));
    assert.equal(found.statusCode, 200);
    assert.deepEqual(found.json(), {
      name: "default",
      versions: [
        {
          version: 1,
          modelAlias: "haiku-fast",
          params: {},
          schemaRetries: 2,
          onJournalMismatch: "fail",
          notes: null,
          createdBy: author,
          createdAt: U0,
        },
        {
          version: 2,
          modelAlias: "haiku-fast",
          params: { temperature: 0.2 },
          schemaRetries: 2,
          onJournalMismatch: "fail",
          notes: null,
          createdBy: author,
          createdAt: U0,
        },
      ],
      aliases: [{ alias: "production", version: 1 }],
    });
    const missing = await send(rig.server, "GET", `${PROFILES}/nope`, session(rig, "alice"));
    assert.equal(missing.statusCode, 404);
    assert.equal(codeOf(missing.json()), "NOT_FOUND");
    assert.deepEqual(detailsOf(missing.json()), { name: "nope" });
  });
});

test("C-63e7b4f4 P3 saves a new version and a new profile without moving a head", async () => {
  assert.equal(typeof registerProfileRoutes, "function");
  await withRig(async (rig) => {
    const third = await send(rig.server, "POST", `${PROFILES}/default/versions`, session(rig, "alice"), {
      modelAlias: "haiku-fast",
      params: { max_tokens: 512 },
      schemaRetries: 3,
      notes: "third",
    });
    assert.equal(third.statusCode, 201);
    assert.deepEqual(third.json(), { name: "default", version: 3 });
    assert.deepEqual(await pinProfileOf(rig, DEFAULT, "rf-1-core"), [1, {}], "production stays at 1");
    const created = await eventsOf(rig, "llm.profile_version_created");
    const last = created[created.length - 1];
    assert.ok(last !== undefined, "a creation event exists");
    assert.deepEqual(last.payload, { name: "default", version: 3, modelAlias: "haiku-fast" });

    const brandNew = await send(rig.server, "POST", `${PROFILES}/brand-new/versions`, session(rig, "alice"), {
      modelAlias: "haiku-fast",
    });
    assert.equal(brandNew.statusCode, 201);
    assert.deepEqual(brandNew.json(), { name: "brand-new", version: 1 });
    const read = await send(rig.server, "GET", `${PROFILES}/brand-new`, session(rig, "alice"));
    assert.equal(read.statusCode, 200);
    assert.deepEqual((read.json() as { aliases: unknown }).aliases, [], "the new profile has no alias");
  });
});

test("C-63e7b4f4 P4 moves careful to two without a hold or an affected flow", async () => {
  assert.equal(typeof registerProfileRoutes, "function");
  await withRig(async (rig) => {
    const body = { version: 2 };
    const response = await send(
      rig.server,
      "PUT",
      `${PROFILES}/careful/aliases/production`,
      session(rig, "carol"),
      body,
    );
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), {
      name: "careful",
      alias: "production",
      kind: "profile",
      from: 1,
      to: 2,
      authorityChange: false,
      guardsConsequential: false,
      affectedFlows: [],
    });
    assert.deepEqual(await heldRows(rig), []);
    assert.deepEqual(await pinProfileOf(rig, CAREFUL, "rf-1-core"), [2, { max_tokens: 256 }]);
    const again = await send(
      rig.server,
      "PUT",
      `${PROFILES}/careful/aliases/production`,
      session(rig, "carol"),
      body,
    );
    assert.equal(again.statusCode, 200);
    assert.deepEqual(again.json(), {
      name: "careful",
      alias: "production",
      kind: "profile",
      from: 2,
      to: 2,
      authorityChange: false,
      guardsConsequential: false,
      affectedFlows: [],
    });
    assert.deepEqual(await heldRows(rig), [], "a move to the current head writes nothing");
  });
});

test("C-63e7b4f4 P5 moves default to two and holds rf-1-core with its flag", async () => {
  assert.equal(typeof registerProfileRoutes, "function");
  await withRig(async (rig) => {
    const response = await send(
      rig.server,
      "PUT",
      `${PROFILES}/default/aliases/production`,
      session(rig, "carol"),
      { version: 2 },
    );
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), {
      name: "default",
      alias: "production",
      kind: "profile",
      from: 1,
      to: 2,
      authorityChange: false,
      guardsConsequential: true,
      affectedFlows: [
        { flowId: "rf-1-core", flags: ["guards_consequential"], needsConfirmation: true, diffHash: DP },
        { flowId: "triage-reads", flags: [], needsConfirmation: false, diffHash: DP },
      ],
    });
    assert.deepEqual(await heldRows(rig), [
      {
        flow_id: "rf-1-core",
        kind: "profile",
        ref: "default@production",
        held_version: 1,
        diff_hash: DP,
      },
    ]);
    assert.deepEqual(await pinProfileOf(rig, DEFAULT, "rf-1-core"), [1, {}]);
    assert.deepEqual(await pinProfileOf(rig, DEFAULT, "triage-reads"), [2, { temperature: 0.2 }]);
  });
});

test("C-63e7b4f4 P6 binds fast first and default candidate without a hold", async () => {
  assert.equal(typeof registerProfileRoutes, "function");
  await withRig(async (rig) => {
    const first = await send(
      rig.server,
      "PUT",
      `${PROFILES}/fast/aliases/production`,
      session(rig, "alice"),
      { version: 1 },
    );
    assert.equal(first.statusCode, 200);
    assert.deepEqual(first.json(), {
      name: "fast",
      alias: "production",
      kind: "profile",
      from: null,
      to: 1,
      authorityChange: true,
      guardsConsequential: false,
      affectedFlows: [
        {
          flowId: "triage-named",
          flags: ["widens_residency"],
          needsConfirmation: false,
          diffHash: DF,
          firstBinding: true,
        },
      ],
    });
    assert.deepEqual(await heldRows(rig), []);
    const moves = (await eventsOf(rig, "llm.profile_alias_moved")).filter(
      (event) => (event.payload as { name?: string }).name === "fast",
    );
    assert.equal(moves.length, 1);
    assert.deepEqual(moves[0]?.payload, { name: "fast", alias: "production", from: null, to: 1 });
    const bindings = await eventsOf(rig, "llm.first_binding");
    assert.equal(bindings.length, 1);
    assert.deepEqual(bindings[0]?.target, { kind: "node_profile", id: "fast" });
    assert.deepEqual(bindings[0]?.payload, {
      name: "fast",
      alias: "production",
      version: 1,
      flows: [{ flowId: "triage-named", flags: ["widens_residency"] }],
      count: 1,
    });
    assert.deepEqual(await pinOf(rig, FAST, "triage-named"), [1, "fake_llm", "eu"]);

    const candidate = await send(
      rig.server,
      "PUT",
      `${PROFILES}/default/aliases/candidate`,
      session(rig, "alice"),
      { version: 1 },
    );
    assert.equal(candidate.statusCode, 200);
    assert.deepEqual(candidate.json(), {
      name: "default",
      alias: "candidate",
      kind: "profile",
      from: null,
      to: 1,
      authorityChange: false,
      guardsConsequential: false,
      affectedFlows: [],
    });
    assert.deepEqual(await heldRows(rig), []);
    assert.equal((await eventsOf(rig, "llm.first_binding")).length, 1, "no second first-binding event");
  });
});

test("C-63e7b4f4 P7 refusals write nothing", async () => {
  assert.equal(typeof registerProfileRoutes, "function");
  await withRig(async (rig) => {
    const before = await snapshot(rig);
    const missing: [string, unknown, unknown][] = [
      [`${PROFILES}/default/aliases/production`, { version: 9 }, { ref: "default@production", reason: "version" }],
      [`${PROFILES}/nope/aliases/production`, { version: 1 }, { ref: "nope@production", reason: "version" }],
    ];
    for (const [url, body, details] of missing) {
      const response = await send(rig.server, "PUT", url, session(rig, "alice"), body);
      assert.equal(response.statusCode, 404, url);
      assert.equal(codeOf(response.json()), "NOT_FOUND", url);
      assert.deepEqual(detailsOf(response.json()), details, url);
    }

    const badAlias = await send(
      rig.server,
      "PUT",
      `${PROFILES}/default/aliases/Prod`,
      session(rig, "alice"),
      { version: 1 },
    );
    assert.equal(badAlias.statusCode, 400);
    assert.equal(codeOf(badAlias.json()), "VALIDATION_FAILED");
    assert.ok(fieldsOf(badAlias.json()).some((entry) => entry.field === "params/alias"));

    const badModel = await send(rig.server, "POST", `${PROFILES}/default/versions`, session(rig, "alice"), {
      modelAlias: "nope",
    });
    assert.equal(badModel.statusCode, 404);
    assert.equal(codeOf(badModel.json()), "NOT_FOUND");
    assert.deepEqual(detailsOf(badModel.json()), { modelAlias: "nope" });

    const badParams = await send(rig.server, "POST", `${PROFILES}/default/versions`, session(rig, "alice"), {
      modelAlias: "haiku-fast",
      params: { temperature: 3 },
    });
    assert.equal(badParams.statusCode, 400);
    assert.equal(codeOf(badParams.json()), "VALIDATION_FAILED");
    assert.deepEqual(fieldsOf(badParams.json()), [{ field: "body/params", message: "bad_value" }]);

    assert.deepEqual(await snapshot(rig), before);
  });
});

test("C-63e7b4f4 P8 principals without the action are refused", async () => {
  assert.equal(typeof registerProfileRoutes, "function");
  await withRig(async (rig) => {
    const before = await snapshot(rig);
    const denials = (await eventsOf(rig, "authz.denied")).length;
    const move = await send(
      rig.server,
      "PUT",
      `${PROFILES}/careful/aliases/production`,
      session(rig, "walt"),
      { version: 2 },
    );
    assert.equal(move.statusCode, 403);
    assert.equal(codeOf(move.json()), "FORBIDDEN");
    const create = await send(rig.server, "POST", `${PROFILES}/default/versions`, session(rig, "ada"), {
      modelAlias: "haiku-fast",
    });
    assert.equal(create.statusCode, 403);
    assert.equal(codeOf(create.json()), "FORBIDDEN");
    assert.equal((await eventsOf(rig, "authz.denied")).length, denials + 2, "one denial each");
    assert.deepEqual(await snapshot(rig), before);
  });
});
