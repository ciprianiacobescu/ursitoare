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
const PROVIDERS_URL = "/api/v1/llm-providers";
const KEY: KeyMaterial = { reveal: () => "k".repeat(64) };
const CRED1 = "cred_00000000-0000-7000-8000-000000000001";
const CRED3 = "cred_00000000-0000-7000-8000-000000000003";
const SVC2 = "00000000-0000-7000-8000-000000000002";
const VALUE_1 = "llm-secret-" + "3b9d";
const VALUE_2 = "llm-secret-" + "8e2b";
const VALUE_3 = "llm-secret-" + "aa";
const VALUE_CC = "llm-secret-" + "cc";

const KB = { authScheme: "API_KEY_HEADER", headerName: "x-api-key", value: VALUE_1 };

const P1 = {
  id: "claude",
  kind: "anthropic",
  origin: "https://api.anthropic.com",
  region: "us",
};
const P3 = { id: "gpt", kind: "openai_chat", origin: "https://api.openai.com/", region: "eu" };
const N1 = {
  id: "ollama_local",
  kind: "ollama",
  origin: "http://ollama:11434",
  local: true,
  region: "local",
  noKeyNeeded: true,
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
  const srcDir = await mkdtemp(join(tmpdir(), "api-llm-provider-keys-src-"));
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

async function startServer(base: Base, vault: VaultWriter | null): Promise<FastifyInstance> {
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
  assert.doesNotThrow(() => {
    registerLlmProviderRoutes(server, deps);
  }, "registerLlmProviderRoutes");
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
  return (detailsOf(body) as { fields?: unknown } | undefined)?.fields;
}

function recordingWriter(inner: VaultWriter, seen: PutCredentialInput[]): VaultWriter {
  return {
    async putCredential(input: PutCredentialInput): Promise<{ keyVersion: number }> {
      seen.push(input);
      return inner.putCredential(input);
    },
  };
}

async function countCredentials(base: Base): Promise<number> {
  const result = await withTenantTx(base.db.appPool, base.a, (tx) =>
    tx.query<{ n: string }>("SELECT count(*)::text AS n FROM ursitoare.credential_ref"),
  );
  return Number(result.rows[0]?.n ?? "-1");
}

test("C-679e551e a key is put once, rotated, replayed by key and refused with exact answers", async () => {
  const base = await seedBase();
  const seen: PutCredentialInput[] = [];
  const servers: FastifyInstance[] = [];
  try {
    const server = await startServer(base, recordingWriter(base.writer, seen));
    servers.push(server);
    for (const [body, key] of [
      [P1, "k1"],
      [P3, "k2"],
      [N1, "k3"],
    ] as const) {
      const registered = await send(server, "POST", PROVIDERS_URL, base.carol, body, key);
      assert.equal(registered.statusCode, 201);
    }
    assert.equal(seen.length, 1, "the placeholder is the only put so far");

    const k1Body = {
      id: CRED3,
      serviceId: SVC2,
      authScheme: "API_KEY_HEADER",
      headerName: "x-api-key",
      targetOrigin: "https://api.anthropic.com",
      keyVersion: 1,
    };
    const claudeCredential = `${PROVIDERS_URL}/claude/credential`;
    const k1 = await send(server, "POST", claudeCredential, base.carol, KB, "k4");
    assert.equal(k1.statusCode, 201);
    assert.deepEqual(k1.json(), k1Body);
    const view = await send(server, "GET", `${PROVIDERS_URL}/claude`, base.carol);
    assert.deepEqual((view.json() as { credential: unknown }).credential, {
      id: CRED3,
      authScheme: "API_KEY_HEADER",
      headerName: "x-api-key",
      keyVersion: 1,
      rotatedAt: null,
    });

    const k2 = await send(server, "POST", claudeCredential, base.carol, KB, "k4");
    assert.equal(k2.statusCode, 201);
    assert.deepEqual(k2.json(), k1Body);
    assert.equal(k2.headers["idempotent-replayed"], "true");
    assert.equal(seen.length, 2, "the replay made no vault call");
    const k3 = await send(
      server,
      "POST",
      claudeCredential,
      base.carol,
      { ...KB, value: VALUE_2 },
      "k4",
    );
    assert.equal(k3.statusCode, 422);
    assert.equal(codeOf(k3.json()), "IDEMPOTENCY_KEY_REUSED");

    for (const [id, llmProviderId] of [
      ["claude", "claude"],
      ["ollama_local", "ollama_local"],
    ] as const) {
      const taken = await send(server, "POST", `${PROVIDERS_URL}/${id}/credential`, base.carol, KB, "k5");
      assert.equal(taken.statusCode, 409, id);
      assert.equal(codeOf(taken.json()), "ALREADY_EXISTS");
      assert.deepEqual(detailsOf(taken.json()), { llmProviderId });
    }
    const k6 = await send(server, "POST", `${PROVIDERS_URL}/nope/credential`, base.carol, KB);
    assert.equal(k6.statusCode, 404);
    assert.equal(codeOf(k6.json()), "NOT_FOUND");
    assert.deepEqual(detailsOf(k6.json()), { llmProviderId: "nope" });

    const k7 = await send(server, "POST", claudeCredential, base.alice, KB);
    assert.equal(k7.statusCode, 403);
    assert.equal(codeOf(k7.json()), "FORBIDDEN");

    const gptCredential = `${PROVIDERS_URL}/gpt/credential`;
    const invalid: { body: unknown; field: string; message: string }[] = [
      {
        body: { authScheme: "BEARER_TOKEN", headerName: "x-k", value: VALUE_1 },
        field: "body/headerName",
        message: "not_allowed",
      },
      {
        body: { authScheme: "API_KEY_HEADER", value: VALUE_1 },
        field: "body/headerName",
        message: "required",
      },
      {
        body: { ...KB, serviceId: "x" },
        field: "body/serviceId",
        message: "must NOT have additional properties",
      },
    ];
    for (const row of invalid) {
      const response = await send(server, "POST", gptCredential, base.carol, row.body);
      assert.equal(response.statusCode, 400, row.field + row.message);
      assert.equal(codeOf(response.json()), "VALIDATION_FAILED");
      assert.deepEqual(fieldsOf(response.json()), [{ field: row.field, message: row.message }]);
    }

    const rotateUrl = `${PROVIDERS_URL}/claude/credential/rotate`;
    const k11 = await send(server, "POST", rotateUrl, base.carol, { value: VALUE_2 });
    assert.equal(k11.statusCode, 200);
    assert.deepEqual(k11.json(), { ...k1Body, keyVersion: 2 });
    const k12 = await send(server, "POST", rotateUrl, base.carol, {
      value: VALUE_3,
      authScheme: "BEARER_TOKEN",
    });
    assert.equal(k12.statusCode, 200);
    assert.deepEqual(k12.json(), {
      ...k1Body,
      authScheme: "BEARER_TOKEN",
      headerName: null,
      keyVersion: 3,
    });

    for (const id of ["gpt", "nope"]) {
      const missing = await send(server, "POST", `${PROVIDERS_URL}/${id}/credential/rotate`, base.carol, {
        value: VALUE_2,
      });
      assert.equal(missing.statusCode, 404, id);
      assert.equal(codeOf(missing.json()), "NOT_FOUND");
      assert.deepEqual(detailsOf(missing.json()), { llmProviderId: id });
    }
    const foreign = await send(server, "POST", rotateUrl, base.mallory, { value: VALUE_2 });
    assert.equal(foreign.statusCode, 404);
    assert.deepEqual(detailsOf(foreign.json()), { llmProviderId: "claude" });
    const author = await send(server, "POST", rotateUrl, base.alice, { value: VALUE_2 });
    assert.equal(author.statusCode, 403);

    for (const id of [CRED3, CRED1]) {
      const generic = await send(server, "POST", `/api/v1/credentials/${id}/rotate`, base.carol, {
        value: VALUE_2,
      });
      assert.equal(generic.statusCode, 404, id);
      assert.equal(codeOf(generic.json()), "NOT_FOUND");
      assert.deepEqual(detailsOf(generic.json()), { credentialId: id });
    }
    const listed = await send(server, "GET", "/api/v1/credentials", base.carol);
    assert.equal(listed.statusCode, 200);
    assert.deepEqual(listed.json(), { items: [], next_cursor: null });

    const putsBeforeK19 = seen.length;
    const k19 = await send(server, "POST", `${PROVIDERS_URL}/ollama_local/credential/rotate`, base.carol, {
      value: VALUE_CC,
    });
    assert.equal(k19.statusCode, 422);
    assert.equal(codeOf(k19.json()), "OPERATION_REFUSED");
    assert.deepEqual(detailsOf(k19.json()), { reason: "no_key_needed" });
    assert.equal(seen.length, putsBeforeK19, "the refused rotation made no vault call");
    const placeholder = await send(server, "GET", `${PROVIDERS_URL}/ollama_local`, base.carol);
    assert.equal(
      (placeholder.json() as { credential: { keyVersion: number } }).credential.keyVersion,
      1,
    );

    const closedFake = await startFakeEgress({ now: () => new Date(NOW) });
    const closedWriter = writerOf(closedFake);
    await closedFake.close();
    const closedServer = await startServer(base, closedWriter);
    servers.push(closedServer);
    const closed = await send(closedServer, "POST", gptCredential, base.carol, {
      authScheme: "BEARER_TOKEN",
      value: VALUE_1,
    });
    assert.equal(closed.statusCode, 503);
    assert.equal(codeOf(closed.json()), "EGRESS_UNAVAILABLE");
    assert.deepEqual(detailsOf(closed.json()), { reason: "unavailable" });

    const bare = await startServer(base, null);
    servers.push(bare);
    for (const url of [claudeCredential, rotateUrl]) {
      const response = await send(bare, "POST", url, base.carol, url === rotateUrl ? { value: VALUE_1 } : KB);
      assert.equal(response.statusCode, 503, url);
      assert.equal(codeOf(response.json()), "EGRESS_UNAVAILABLE");
      assert.deepEqual(detailsOf(response.json()), { reason: "vault_not_configured" });
    }
    assert.equal(await countCredentials(base), 2, "the placeholder and the claude key only");
  } finally {
    for (const server of servers) await server.close();
    await base.fake.close();
    await base.db.close();
  }
});
