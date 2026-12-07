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
import { requestDigestOf } from "./idempotency.ts";
import { registerLlmProviderRoutes } from "./llm-provider-routes.ts";
import { installPep } from "./pep.ts";
import { buildServer } from "./server.ts";

assert.equal(typeof registerLlmProviderRoutes, "function");

const BASE_URL = "http://127.0.0.1:8080";
const NOW = "2026-12-01T10:00:00Z";
const PROVIDERS_URL = "/api/v1/llm-providers";
const KEY: KeyMaterial = { reveal: () => "k".repeat(64) };
const KEY_1 = "llm-secret-" + "3b9d";
const KEY_2 = "llm-secret-" + "8e2b";
const KEY_3 = "llm-secret-" + "aa";
const KEY_4 = "llm-secret-" + "bb";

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
}

const engineDirs: string[] = [];

after(async () => {
  for (const dir of engineDirs) {
    await rm(dir, { recursive: true, force: true });
  }
});

function silentLogger() {
  return createLogger({ level: "silent", destination: { write(): void {} } satisfies LogDestination });
}

function recordingLogger(lines: string[]) {
  return createLogger({
    level: "debug",
    destination: {
      write(line: string): void {
        lines.push(line);
      },
    } satisfies LogDestination,
  });
}

async function engineFor(clock: Clock): Promise<PolicyEngine> {
  const srcDir = await mkdtemp(join(tmpdir(), "api-llm-provider-secrets-src-"));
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
  await seedFlowActors(db, a, [{ subject: "carol", roles: ["tenant_admin"], teams: [] }], clock);
  const fake = await startFakeEgress({ now: () => new Date(NOW) });
  return { db, a, b, clock, fake, writer: writerOf(fake), carol: await createTestSession(db, a, "carol", clock) };
}

async function startServer(
  base: Base,
  vault: VaultWriter,
  logs: string[],
): Promise<FastifyInstance> {
  const server = await buildServer({
    version: "0.0.0",
    ids: sequentialIds(100),
    logger: recordingLogger(logs),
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
  session: Session,
  payload?: unknown,
  key?: string,
) {
  const headers: Record<string, string> = { cookie: session.cookie };
  if (method !== "GET") headers["x-csrf-token"] = session.csrfToken;
  if (key !== undefined) headers["idempotency-key"] = key;
  return server.inject({ method, url, headers, payload: payload as never });
}

function responseText(response: { statusCode: number; headers: Record<string, unknown>; body: string }) {
  return JSON.stringify({ status: response.statusCode, headers: response.headers, body: response.body });
}

async function rowsText(base: Base): Promise<string> {
  const parts: string[] = [];
  for (const table of ["audit_event", "idempotency_key", "credential_ref", "llm_provider"]) {
    const rows = await withTenantTx(base.db.appPool, base.a, async (tx) => {
      const result = await tx.query<{ row: string }>(
        `SELECT row_to_json(t)::text AS row FROM ursitoare.${table} t`,
      );
      return result.rows.map((row) => row.row);
    });
    parts.push(...rows);
  }
  return parts.join("\n");
}

test("C-f0f2849c a canary key and the placeholder are found in no sink", async () => {
  const base = await seedBase();
  const logs: string[] = [];
  const seen: PutCredentialInput[] = [];
  const servers: FastifyInstance[] = [];
  const responses: string[] = [];
  try {
    const server = await startServer(base, recordingWriter(base.writer, seen), logs);
    servers.push(server);
    const providers = [
      { id: "claude", kind: "anthropic", origin: "https://api.anthropic.com", region: "us" },
      { id: "gpt", kind: "openai_chat", origin: "https://api.openai.com", region: "eu" },
      {
        id: "ollama_local",
        kind: "ollama",
        origin: "http://ollama:11434",
        local: true,
        region: "local",
        noKeyNeeded: true,
      },
    ];
    for (const provider of providers) {
      const registered = await send(server, "POST", PROVIDERS_URL, base.carol, provider);
      responses.push(responseText(registered));
      assert.equal(registered.statusCode, 201);
    }

    const putBody = { authScheme: "API_KEY_HEADER", headerName: "x-api-key", value: KEY_1 };
    const claudeCredential = `${PROVIDERS_URL}/claude/credential`;
    const put = await send(server, "POST", claudeCredential, base.carol, putBody, "k4");
    responses.push(responseText(put));
    assert.equal(put.statusCode, 201);
    const replay = await send(server, "POST", claudeCredential, base.carol, putBody, "k4");
    responses.push(responseText(replay));
    assert.equal(replay.statusCode, 201);
    assert.equal(replay.headers["idempotent-replayed"], "true");
    const reused = await send(
      server,
      "POST",
      claudeCredential,
      base.carol,
      { ...putBody, value: KEY_2 },
      "k4",
    );
    responses.push(responseText(reused));
    assert.equal(reused.statusCode, 422);

    for (const value of [KEY_2, KEY_3, KEY_4]) {
      const rotated = await send(
        server,
        "POST",
        `${PROVIDERS_URL}/claude/credential/rotate`,
        base.carol,
        { value },
      );
      responses.push(responseText(rotated));
      assert.equal(rotated.statusCode, 200);
    }

    const closedFake = await startFakeEgress({ now: () => new Date(NOW) });
    const closedWriter = writerOf(closedFake);
    await closedFake.close();
    const closedServer = await startServer(base, closedWriter, logs);
    servers.push(closedServer);
    const refused = await send(closedServer, "POST", `${PROVIDERS_URL}/gpt/credential`, base.carol, {
      authScheme: "BEARER_TOKEN",
      value: KEY_1,
    });
    responses.push(responseText(refused));
    assert.equal(refused.statusCode, 503);

    const placeholder = seen.find((put) => put.headerName === "x-ursitoare-placeholder");
    assert.ok(placeholder !== undefined, "the recorder saw the placeholder put");
    const placeholderValue = Buffer.from(placeholder.value).toString("utf8");
    const control = seen.map((put) => Buffer.from(put.value).toString("utf8")).join("\n");

    const stored = await withTenantTx(base.db.ownerPool, base.a, async (tx) => {
      const result = await tx.query<{ request_digest: string }>(
        "SELECT request_digest FROM ursitoare.idempotency_key WHERE tenant_id = $1 AND principal_id = $2 AND key = $3",
        [base.a.tenantId, base.carol.userId, "k4"],
      );
      return result.rows[0];
    });
    assert.ok(stored !== undefined, "the put left an idempotency row");
    assert.notEqual(
      stored.request_digest,
      requestDigestOf({
        method: "POST",
        route: "/api/v1/llm-providers/:id/credential",
        params: { id: "claude" },
        query: {},
        body: putBody,
      }),
      "the stored digest is not the plain request digest",
    );

    const sinks: [string, string][] = [
      ["rows", await rowsText(base)],
      ["logs", logs.join("\n")],
      ["responses", responses.join("\n")],
      ["fake requests", JSON.stringify(base.fake.requests())],
      ["fake events", JSON.stringify(base.fake.events())],
      ["fake issued", JSON.stringify(base.fake.issued())],
    ];
    for (const value of [KEY_1, KEY_2, KEY_3, KEY_4, placeholderValue]) {
      assert.ok(control.includes(value), "the recorder received the value");
      for (const [name, text] of sinks) {
        assert.equal(text.includes(value), false, `${name} do not contain a key`);
      }
    }
    assert.ok(base.fake.credentials().length >= 1, "the fake vault holds the stored keys");
  } finally {
    for (const server of servers) await server.close();
    await base.fake.close();
    await base.db.close();
  }
});
