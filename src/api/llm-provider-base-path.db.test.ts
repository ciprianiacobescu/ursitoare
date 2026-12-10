import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";

import type { FastifyInstance } from "fastify";

import type { KeyMaterial } from "../audit/index.ts";
import { Secret } from "../config/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import type { Clock } from "../core/index.ts";
import { createVaultWriter } from "../gateway/vault.ts";
import type { PutCredentialInput, VaultWriter } from "../gateway/vault.ts";
import { createLogger, noopTracer } from "../observability/index.ts";
import type { LogDestination } from "../observability/index.ts";
import { createPolicyEngine } from "../pdp/index.ts";
import type { PolicyEngine } from "../pdp/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { createTestSession } from "../../test/support/api-session.ts";
import { seedFlowActors } from "../../test/support/flow-actors.ts";
import { startFakeEgress } from "../../test/support/fake-egress/index.ts";
import type { FakeEgress } from "../../test/support/fake-egress/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { registerCredentialRoutes } from "./credential-routes.ts";
import { registerLlmProviderRoutes } from "./llm-provider-routes.ts";
import { installPep } from "./pep.ts";
import { buildServer } from "./server.ts";

assert.equal(typeof registerLlmProviderRoutes, "function");

const silentDestination: LogDestination = { write(): void {} };
const BASE_URL = "http://127.0.0.1:8080";
const NOW = "2026-12-01T10:00:00Z";
const REGISTERED_AT = "2026-12-01T10:00:00.000000Z";
const PROVIDERS_URL = "/api/v1/llm-providers";
const KEY: KeyMaterial = { reveal: () => "k".repeat(64) };
const KEY_1 = "llm-secret-" + "3b9d";

const OR: ProviderInput = {
  id: "or",
  kind: "openai_chat",
  origin: "https://openrouter.ai",
  region: "us",
  basePath: "/api",
};

const CL: ProviderInput = {
  id: "claude",
  kind: "anthropic",
  origin: "https://api.anthropic.com",
  region: "us",
};

const ROLES_CEDAR = join(import.meta.dirname, "..", "identity", "policy", "roles.cedar");
const CREDENTIALS_CEDAR = join(
  import.meta.dirname,
  "..",
  "credentials",
  "policy",
  "credentials.cedar",
);
const BLOCKS_CEDAR = join(import.meta.dirname, "..", "registry", "policy", "blocks.cedar");

interface ProviderInput {
  id: string;
  kind: string;
  origin: string;
  local?: boolean;
  region: string;
  basePath?: unknown;
  noKeyNeeded?: boolean;
}

interface Session {
  cookie: string;
  userId: string;
  csrfToken: string;
}

interface Base {
  db: TestDatabase;
  a: TenantContext;
  b: TenantContext;
  clock: Clock;
  fake: FakeEgress;
  writer: VaultWriter;
  carol: Session;
  alice: Session;
  mallory: Session;
}

interface ErrorBody {
  error: { code: string; message: string; details?: Record<string, unknown> };
}

const engineDirs: string[] = [];

after(async () => {
  for (const dir of engineDirs) {
    await rm(dir, { recursive: true, force: true });
  }
});

function silentLogger() {
  return createLogger({ level: "silent", destination: silentDestination });
}

async function engineFor(clock: Clock): Promise<PolicyEngine> {
  const srcDir = await mkdtemp(join(tmpdir(), "api-llm-provider-base-path-src-"));
  engineDirs.push(srcDir);
  for (const [relative, source] of [
    [join("identity", "policy", "roles.cedar"), ROLES_CEDAR],
    [join("credentials", "policy", "credentials.cedar"), CREDENTIALS_CEDAR],
    [join("registry", "policy", "blocks.cedar"), BLOCKS_CEDAR],
  ] as const) {
    const text = await readFile(source, "utf8").catch(() => "");
    if (text === "") continue;
    const target = join(srcDir, relative);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, text, "utf8");
  }
  return createPolicyEngine({
    srcDir,
    clock,
    ids: sequentialIds(200),
    logger: silentLogger(),
  });
}

function writerOf(fake: FakeEgress): VaultWriter {
  return createVaultWriter(
    {
      url: fake.vaultUrl,
      identity: fake.vaultAdmin.identity,
      token: new Secret(fake.vaultAdmin.token),
    },
    { logger: silentLogger() },
  );
}

function recordingWriter(inner: VaultWriter, seen: PutCredentialInput[]): VaultWriter {
  return {
    async putCredential(input: PutCredentialInput): Promise<{ keyVersion: number }> {
      seen.push(input);
      return inner.putCredential(input);
    },
  };
}

async function seedBase(): Promise<Base> {
  const db = await withTestDatabase();
  const { a, b } = await seedTwoTenants(db);
  const clock = fixedClock(NOW);
  await seedFlowActors(
    db,
    a,
    [
      { subject: "carol", roles: ["tenant_admin"], teams: [] },
      { subject: "alice", roles: ["author"], teams: [] },
    ],
    clock,
  );
  await seedFlowActors(db, b, [{ subject: "mallory", roles: ["tenant_admin"], teams: [] }], clock);
  const fake = await startFakeEgress({ now: () => new Date(NOW) });
  return {
    db,
    a,
    b,
    clock,
    fake,
    writer: writerOf(fake),
    carol: await createTestSession(db, a, "carol", clock),
    alice: await createTestSession(db, a, "alice", clock),
    mallory: await createTestSession(db, b, "mallory", clock),
  };
}

async function startServer(base: Base, vault: VaultWriter): Promise<FastifyInstance> {
  const server = await buildServer({
    version: "0.0.0",
    ids: sequentialIds(100),
    logger: silentLogger(),
    tracer: noopTracer,
  });
  installPep(server, {
    pool: base.db.appPool,
    engine: await engineFor(base.clock),
    clock: base.clock,
    publicBaseUrl: BASE_URL,
  });
  const deps = {
    pool: base.db.appPool,
    vault,
    ids: sequentialIds(1),
    clock: base.clock,
    engineKey: KEY,
  };
  registerCredentialRoutes(server, deps);
  try {
    assert.doesNotThrow(() => {
      registerLlmProviderRoutes(server, deps);
    }, "registerLlmProviderRoutes");
  } catch (error) {
    await server.close();
    throw error;
  }
  return server;
}

function send(
  server: FastifyInstance,
  method: "GET" | "POST",
  url: string,
  session: Session | null,
  payload?: unknown,
  key?: string,
) {
  const headers: Record<string, string> = {};
  if (session !== null) {
    headers.cookie = session.cookie;
    if (method !== "GET") headers["x-csrf-token"] = session.csrfToken;
  }
  if (key !== undefined) headers["idempotency-key"] = key;
  return server.inject({ method, url, headers, payload: payload as never });
}

function codeOf(body: unknown): string {
  return (body as ErrorBody).error.code;
}

function detailsOf(body: unknown): Record<string, unknown> | undefined {
  return (body as ErrorBody).error.details;
}

function fieldsOf(body: unknown): unknown {
  return detailsOf(body)?.["fields"];
}

function viewOf(input: ProviderInput, registeredBy: string) {
  return {
    id: input.id,
    kind: input.kind,
    origin: input.origin,
    local: input.local ?? false,
    region: input.region,
    ...(typeof input.basePath === "string" ? { basePath: input.basePath } : {}),
    state: "active",
    noKeyNeeded: input.noKeyNeeded ?? false,
    registeredBy,
    registeredAt: REGISTERED_AT,
    credential: null,
  };
}

async function deniedEvents(base: Base): Promise<
  { target: unknown; payload: Record<string, unknown> }[]
> {
  const result = await withTenantTx(base.db.ownerPool, base.a, (tx) =>
    tx.query<{ target: unknown; payload: Record<string, unknown> }>(
      `SELECT target, payload FROM ursitoare.audit_event
       WHERE tenant_id = $1 AND event_type = 'authz.denied' ORDER BY seq`,
      [base.a.tenantId],
    ),
  );
  return result.rows;
}

test("C-3e4ff34c the route registers a base path in every view and refuses a bad one with 400", async () => {
  const base = await seedBase();
  const seen: PutCredentialInput[] = [];
  let server: FastifyInstance | undefined;
  try {
    server = await startServer(base, recordingWriter(base.writer, seen));

    const h1 = await send(server, "POST", PROVIDERS_URL, base.carol, OR, "k1");
    assert.equal(h1.statusCode, 201, h1.body);
    assert.deepEqual(h1.json(), viewOf(OR, base.carol.userId));
    const h1Replay = await send(server, "POST", PROVIDERS_URL, base.carol, OR, "k1");
    assert.equal(h1Replay.statusCode, 201, h1Replay.body);
    assert.deepEqual(h1Replay.json(), viewOf(OR, base.carol.userId));
    assert.equal(h1Replay.headers["idempotent-replayed"], "true");

    const h2 = await send(server, "POST", PROVIDERS_URL, base.carol, CL, "k2");
    assert.equal(h2.statusCode, 201, h2.body);
    assert.deepEqual(h2.json(), viewOf(CL, base.carol.userId));
    assert.equal(Object.hasOwn(h2.json() as object, "basePath"), false);

    const h3Read = await send(server, "GET", `${PROVIDERS_URL}/or`, base.carol);
    assert.equal(h3Read.statusCode, 200, h3Read.body);
    assert.deepEqual(h3Read.json(), viewOf(OR, base.carol.userId));
    const expectedList = [viewOf(CL, base.carol.userId), viewOf(OR, base.carol.userId)];
    for (const session of [base.carol, base.alice]) {
      const list = await send(server, "GET", PROVIDERS_URL, session);
      assert.equal(list.statusCode, 200, list.body);
      assert.deepEqual(list.json(), { items: expectedList, next_cursor: null });
    }

    const badPaths: { value: unknown; message: string }[] = [
      { value: "api", message: "bad_value" },
      { value: "/api/", message: "bad_value" },
      { value: "/a/../b", message: "bad_value" },
      { value: "/..", message: "bad_value" },
      { value: "/a b", message: "bad_value" },
      { value: "", message: "must NOT have fewer than 1 characters" },
      {
        value: "/" + "a".repeat(129),
        message: "must NOT have more than 128 characters",
      },
      { value: 7, message: "bad_value" },
    ];
    for (const [index, row] of badPaths.entries()) {
      const request = await send(server, "POST", PROVIDERS_URL, base.carol, {
        ...CL,
        id: `bad${index + 1}`,
        basePath: row.value,
      });
      assert.equal(request.statusCode, 400, `bad${index + 1}`);
      assert.equal(codeOf(request.json()), "VALIDATION_FAILED", `bad${index + 1}`);
      assert.deepEqual(
        fieldsOf(request.json()),
        [{ field: "body/basePath", message: row.message }],
        `bad${index + 1}`,
      );
    }
    const unchanged = await send(server, "GET", PROVIDERS_URL, base.carol);
    assert.equal(unchanged.statusCode, 200, unchanged.body);
    assert.deepEqual(unchanged.json(), { items: expectedList, next_cursor: null });

    const h5 = await send(server, "POST", PROVIDERS_URL, base.carol, {
      ...CL,
      id: "bad9",
      origin: "https://openrouter.ai/api",
    });
    assert.equal(h5.statusCode, 422, h5.body);
    assert.equal(codeOf(h5.json()), "OPERATION_REFUSED");
    assert.deepEqual(detailsOf(h5.json()), { reason: "path" });

    const h6 = await send(server, "POST", PROVIDERS_URL, base.alice, { ...OR, id: "or2" });
    assert.equal(h6.statusCode, 403, h6.body);
    assert.equal(codeOf(h6.json()), "FORBIDDEN");
    const denied = await deniedEvents(base);
    assert.equal(denied.length, 1);
    assert.equal(denied[0]?.payload["route"], PROVIDERS_URL);
    assert.equal(denied[0]?.payload["method"], "POST");
    const malloryList = await send(server, "GET", PROVIDERS_URL, base.mallory);
    assert.equal(malloryList.statusCode, 200, malloryList.body);
    assert.deepEqual(malloryList.json(), { items: [], next_cursor: null });
    const malloryRead = await send(server, "GET", `${PROVIDERS_URL}/or`, base.mallory);
    assert.equal(malloryRead.statusCode, 404, malloryRead.body);
    assert.equal(codeOf(malloryRead.json()), "NOT_FOUND");
    const noOr2 = await send(server, "GET", PROVIDERS_URL, base.carol);
    assert.equal(noOr2.statusCode, 200, noOr2.body);
    assert.deepEqual(noOr2.json(), { items: expectedList, next_cursor: null });

    const credential = await send(
      server,
      "POST",
      `${PROVIDERS_URL}/or/credential`,
      base.carol,
      { authScheme: "API_KEY_HEADER", headerName: "x-api-key", value: KEY_1 },
    );
    assert.equal(credential.statusCode, 201, credential.body);
    const credentialBody = credential.json() as {
      authScheme: string;
      headerName: string;
      targetOrigin: string;
      keyVersion: number;
    };
    assert.equal(credentialBody.authScheme, "API_KEY_HEADER");
    assert.equal(credentialBody.headerName, "x-api-key");
    assert.equal(credentialBody.targetOrigin, "https://openrouter.ai");
    assert.equal(credentialBody.keyVersion, 1);
    assert.equal(seen.length, 1, "the credential put is the only vault call");
    assert.equal(seen[0]?.targetUrl, "https://openrouter.ai");

    const afterCredential = await send(server, "GET", `${PROVIDERS_URL}/or`, base.carol);
    assert.equal(afterCredential.statusCode, 200, afterCredential.body);
    const viewAfter = afterCredential.json() as {
      basePath?: string;
      credential: { keyVersion: number };
    };
    assert.equal(viewAfter.basePath, "/api");
    assert.equal(viewAfter.credential.keyVersion, 1);
  } finally {
    await server?.close();
    await base.fake.close();
    await base.db.close();
  }
});
