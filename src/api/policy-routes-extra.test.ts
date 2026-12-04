import assert from "node:assert/strict";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import { fixedClock, sequentialIds } from "../core/index.ts";
import { createPolicyRuntime } from "../grants/policy-runtime.ts";
import type { ExtraPolicySources, PolicyRuntime } from "../grants/policy-runtime.ts";
import { createLogger, noopTracer } from "../observability/index.ts";
import type { LogDestination } from "../observability/index.ts";
import { defaultSrcDir } from "../pdp/index.ts";
import type { PolicyEngine } from "../pdp/index.ts";
import { importCatalogue } from "../registry/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { createTestSession } from "../../test/support/api-session.ts";
import { seedFlowActors } from "../../test/support/flow-actors.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { registerPolicyRoutes } from "./policy-routes.ts";
import type { PolicyApiDeps } from "./policy-routes.ts";
import { installPep } from "./pep.ts";
import { buildServer } from "./server.ts";

const T = "tenant_a";
const CLOCK = fixedClock("2026-11-06T09:00:00.000Z");
const BASE_URL = "http://127.0.0.1:8080";
const CAROL = { kind: "user", id: "carol" } as const;

const silentDestination: LogDestination = { write(): void {} };

function G(n: number): string {
  return "grant_00000000-0000-7000-8000-" + n.toString(16).padStart(12, "0");
}

const ACME = {
  "acme.lookup_vendor@1": {
    effect: "read",
    input: {
      type: "object",
      properties: {
        vendor_name: { type: "string" },
        limit: { type: "integer" },
        exact: { type: "boolean" },
        tags: { type: "array", items: { type: "string" } },
      },
    },
    output: { type: "object" },
  },
  "acme.create_payment@1": {
    effect: "pay",
    input: {
      type: "object",
      properties: {
        vendor_id: { type: "string" },
        amount: { type: "number" },
        currency: { type: "string" },
      },
    },
    output: { type: "object" },
  },
};

const AGR = (id: string): string =>
  `@id("alias_grant_${id}")\npermit (principal, action == Action::"invoke_tool", resource is Block)\nwhen { context.tool.effect == "read" };\n`;

type Source = { id: string; text: string };
type ApiDeps = PolicyApiDeps & { extraSources?: ExtraPolicySources };

interface Session {
  cookie: string;
  userId: string;
  csrfToken: string;
}

interface Harness {
  db: TestDatabase;
  a: TenantContext;
  b: TenantContext;
  rt: PolicyRuntime;
  sessions: Record<string, Session>;
}

async function setup(provider: ExtraPolicySources): Promise<Harness> {
  const db = await withTestDatabase();
  const { a, b } = await seedTwoTenants(db);
  await seedFlowActors(
    db,
    a,
    [
      { subject: "alice", roles: ["author"], teams: [] },
      { subject: "bob", roles: ["approver"], teams: [] },
      { subject: "carol", roles: ["tenant_admin"], teams: [] },
    ],
    CLOCK,
  );
  await seedFlowActors(db, b, [{ subject: "mallory", roles: ["tenant_admin"], teams: [] }], CLOCK);
  const sessions: Record<string, Session> = {};
  for (const name of ["alice", "bob", "carol"]) {
    sessions[name] = await createTestSession(db, a, name, CLOCK);
  }
  sessions["mallory"] = await createTestSession(db, b, "mallory", CLOCK);
  await importCatalogue(db.appPool, a, ACME as never, CAROL, { clock: CLOCK });

  const logger = createLogger({ level: "silent", destination: silentDestination });
  const rt = await createPolicyRuntime({
    pool: db.appPool,
    srcDir: defaultSrcDir(),
    clock: CLOCK,
    ids: sequentialIds(1000),
    logger,
    extraSources: provider,
  });
  const harness: Harness = { db, a, b, rt, sessions };
  await seedGrant(harness, { id: G(0), role: "author", tool: "acme.lookup_vendor@1" });
  await seedGrant(harness, {
    id: G(1),
    user: "bob",
    tool: "acme.lookup_vendor@1",
  });
  return harness;
}

async function seedGrant(
  h: Harness,
  grant: {
    id: string;
    role?: string;
    user?: string;
    tool: string;
  },
): Promise<void> {
  await withTenantTx(h.db.appPool, h.a, async (tx) => {
    await tx.query(
      `INSERT INTO ursitoare."grant"
         (tenant_id, grant_id, subject_kind, subject_id, tool, scope_kind, flow_id, node_id,
          args, fingerprints, state, created_by, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::text[], 'active', 'carol',
               '2026-11-06T09:00:00Z')`,
      [
        T,
        grant.id,
        grant.user !== undefined ? "user" : "role",
        grant.user ?? grant.role ?? "author",
        grant.tool,
        "any_step",
        null,
        null,
        "[]",
        [],
      ],
    );
  });
}

async function silentServer(): Promise<FastifyInstance> {
  return buildServer({
    version: "0.0.0",
    ids: sequentialIds(100),
    logger: createLogger({ level: "silent", destination: silentDestination }),
    tracer: noopTracer,
  });
}

async function start(
  deps: ApiDeps,
  engine: PolicyEngine | null,
  pepPool: TenantPool | null = deps.pool,
): Promise<FastifyInstance> {
  const server = await silentServer();
  installPep(server, {
    pool: pepPool,
    engine,
    clock: deps.clock,
    publicBaseUrl: BASE_URL,
  });
  assert.doesNotThrow(() => {
    registerPolicyRoutes(server, deps);
  }, "registerPolicyRoutes registers the policy routes");
  return server;
}

type Method = "GET" | "POST";

interface Injected {
  statusCode: number;
  headers: Record<string, unknown>;
  json: () => unknown;
}

async function call(
  server: FastifyInstance,
  method: Method,
  url: string,
  session: Session | null,
  payload?: unknown,
): Promise<Injected> {
  let headers: Record<string, string> = {};
  if (session !== null) {
    headers = { cookie: session.cookie, "x-csrf-token": session.csrfToken };
  }
  const options: {
    method: Method;
    url: string;
    headers: Record<string, string>;
    payload?: object;
  } = { method, url, headers };
  if (payload !== undefined) {
    options.payload = payload as object;
  }
  return (await server.inject(options)) as unknown as Injected;
}

test("C-0f4a3213 The list counts extra sources and a failing provider is a 500", async () => {
  assert.equal(typeof registerPolicyRoutes, "function", "registerPolicyRoutes is exported");
  let sources: Source[] | null = [{ id: "x1", text: AGR("x1") }];
  const provider: ExtraPolicySources = () =>
    sources === null ? Promise.reject(new Error("alias store down")) : Promise.resolve(sources);
  const h = await setup(provider);
  const deps: ApiDeps = { pool: h.db.appPool, runtime: h.rt, clock: CLOCK, extraSources: provider };
  const server = await start(deps, h.rt.engine);
  let bare!: FastifyInstance;
  try {
    const carol = h.sessions["carol"] as Session;

    const r1 = await call(server, "GET", "/api/v1/policies", carol);
    assert.equal(r1.statusCode, 200, "R1 lists");
    assert.deepEqual(r1.json(), { current: null, pendingGrants: 3 }, "R1 counts both grants and x1");

    const r2 = await call(server, "POST", "/api/v1/policies/deploy", carol, { source: "" });
    assert.equal(r2.statusCode, 201, "R2 deploys the empty source");

    const r3 = await call(server, "GET", "/api/v1/policies", carol);
    assert.equal(r3.statusCode, 200, "R3 lists");
    const deployed = (r3.json() as { current: unknown; pendingGrants: number }).current;
    assert.deepEqual(r3.json(), { current: deployed, pendingGrants: 0 }, "R3 counts nothing pending");

    sources = [];
    const r4 = await call(server, "GET", "/api/v1/policies", carol);
    assert.equal(r4.statusCode, 200, "R4 lists");
    assert.deepEqual(r4.json(), { current: deployed, pendingGrants: 1 }, "R4 counts the recalled x1");

    sources = null;
    const r5 = await call(server, "GET", "/api/v1/policies", carol);
    assert.equal(r5.statusCode, 500, "R5 answers INTERNAL");
    const body = r5.json();
    assert.deepEqual(body, { error: { code: "INTERNAL", message: "Internal server error" } }, "R5 body");
    assert.equal(JSON.stringify(body).includes("alias store down"), false, "R5 hides the provider error");

    bare = await start({ pool: h.db.appPool, runtime: h.rt, clock: CLOCK }, h.rt.engine);
    const r6 = await call(bare, "GET", "/api/v1/policies", carol);
    assert.equal(r6.statusCode, 200, "R6 lists");
    assert.deepEqual(
      r6.json(),
      { current: deployed, pendingGrants: 0 },
      "R6 ignores stored extra sources without a provider",
    );
  } finally {
    await server.close();
    if (bare !== undefined) await bare.close();
    await h.db.close();
  }
});
