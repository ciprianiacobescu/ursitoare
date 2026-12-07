import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";

import type { FastifyInstance } from "fastify";

import type { KeyMaterial } from "../audit/index.ts";
import { Secret } from "../config/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import type { Clock, IdSource } from "../core/index.ts";
import { createGateway } from "../gateway/client.ts";
import type { CallTag } from "../gateway/types.ts";
import { createVaultWriter } from "../gateway/vault.ts";
import type { PutCredentialInput, VaultWriter } from "../gateway/vault.ts";
import { createLogger, noopTracer } from "../observability/index.ts";
import type { LogDestination } from "../observability/index.ts";
import { createPolicyEngine } from "../pdp/index.ts";
import type { PolicyEngine } from "../pdp/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { createTestSession } from "../../test/support/api-session.ts";
import { seedFlowActors } from "../../test/support/flow-actors.ts";
import { startEchoUpstream, startFakeEgress } from "../../test/support/fake-egress/index.ts";
import type { EchoUpstream, FakeEgress } from "../../test/support/fake-egress/index.ts";
import { issuedPermit } from "../../test/support/gateway-kit.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { provisionCredential } from "../credentials/provision.ts";
import { createServiceResolver, seedServiceId } from "../credentials/resolver.ts";
import { registerLlmProvider } from "../llm/providers.ts";
import { registerLlmProviderRoutes } from "./llm-provider-routes.ts";
import { installPep } from "./pep.ts";
import { buildServer } from "./server.ts";

assert.equal(typeof registerLlmProviderRoutes, "function");

const silentDestination: LogDestination = { write(): void {} };
const BASE_URL = "http://127.0.0.1:8080";
const NOW = "2026-12-01T10:00:00Z";
const REGISTERED_AT = "2026-12-01T10:00:00.000000Z";
const PROVIDERS_URL = "/api/v1/llm-providers";
const PLACEHOLDER_HEADER = "x-ursitoare-placeholder";
const PLACEHOLDER_SERVICE = "dbf4ff83-3b23-8efb-bf3d-22a5bc18b179";
const TENANT_A_MINTKEY = "d7f4eeba-9f57-8892-b4bb-591d220496d4";
const KEY: KeyMaterial = { reveal: () => "k".repeat(64) };

const N1_BODY = {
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
}

interface ErrorBody {
  error: { code: string; message: string; details?: Record<string, unknown> };
}

interface ServerOptions {
  pepPool?: TenantPool | null;
  depsPool?: TenantPool | null;
  vault?: VaultWriter | null;
  engineKey?: KeyMaterial | null;
  ids?: IdSource;
}

interface SeenPut {
  tenantId: string;
  serviceId: string;
  value: string;
  headerName: string | null;
  callerActorId: string;
  targetUrl: string;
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

async function copyFragment(srcDir: string, relative: string, source: string): Promise<void> {
  const text = await readFile(source, "utf8").catch(() => "");
  if (text === "") return;
  const target = join(srcDir, relative);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, text, "utf8");
}

async function engineFor(clock: Clock): Promise<PolicyEngine> {
  const srcDir = await mkdtemp(join(tmpdir(), "api-llm-provider-placeholder-src-"));
  engineDirs.push(srcDir);
  await copyFragment(srcDir, join("identity", "policy", "roles.cedar"), ROLES_CEDAR);
  await copyFragment(srcDir, join("credentials", "policy", "credentials.cedar"), CREDENTIALS_CEDAR);
  await copyFragment(srcDir, join("registry", "policy", "blocks.cedar"), BLOCKS_CEDAR);
  return createPolicyEngine({
    srcDir,
    clock,
    ids: sequentialIds(200),
    logger: silentLogger(),
  });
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
  const writer = createVaultWriter(
    {
      url: fake.vaultUrl,
      identity: fake.vaultAdmin.identity,
      token: new Secret(fake.vaultAdmin.token),
    },
    { logger: silentLogger() },
  );
  return {
    db,
    a,
    b,
    clock,
    fake,
    writer,
    carol: await createTestSession(db, a, "carol", clock),
  };
}

async function startServer(base: Base, opts: ServerOptions = {}): Promise<FastifyInstance> {
  const engine = await engineFor(base.clock);
  const server = await buildServer({
    version: "0.0.0",
    ids: sequentialIds(100),
    logger: silentLogger(),
    tracer: noopTracer,
  });
  installPep(server, {
    pool: opts.pepPool === undefined ? base.db.appPool : opts.pepPool,
    engine,
    clock: base.clock,
    publicBaseUrl: BASE_URL,
  });
  const deps = {
    pool: opts.depsPool === undefined ? base.db.appPool : opts.depsPool,
    vault: opts.vault === undefined ? base.writer : opts.vault,
    ids: opts.ids ?? sequentialIds(1),
    clock: base.clock,
    engineKey: opts.engineKey === undefined ? KEY : opts.engineKey,
  };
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

function recordingWriter(inner: VaultWriter, seen: SeenPut[]): VaultWriter {
  return {
    async putCredential(input: PutCredentialInput): Promise<{ keyVersion: number }> {
      seen.push({
        tenantId: input.tenantId,
        serviceId: input.serviceId,
        value: new TextDecoder().decode(input.value),
        headerName: input.headerName,
        callerActorId: input.callerActorId,
        targetUrl: input.targetUrl,
      });
      return inner.putCredential(input);
    },
  };
}

function placeholderView(registeredBy: string) {
  return {
    id: "ollama_local",
    kind: "ollama",
    origin: "http://ollama:11434",
    local: true,
    region: "local",
    state: "active",
    noKeyNeeded: true,
    registeredBy,
    registeredAt: REGISTERED_AT,
    credential: {
      id: "cred_00000000-0000-7000-8000-000000000001",
      authScheme: "API_KEY_HEADER",
      headerName: PLACEHOLDER_HEADER,
      keyVersion: 1,
      rotatedAt: null,
    },
  };
}

async function countRows(base: Base, table: string): Promise<number> {
  const result = await withTenantTx(base.db.appPool, base.a, (tx) =>
    tx.query<{ n: string }>(`SELECT count(*)::text AS n FROM ursitoare.${table}`),
  );
  return Number(result.rows[0]?.n ?? "-1");
}

async function closeBase(base: Base): Promise<void> {
  await base.fake.close();
  await base.db.close();
}

test("C-0f438e16 the placeholder is provisioned with the provider and replayed without a second put", async () => {
  const base = await seedBase();
  const seen: SeenPut[] = [];
  let server: FastifyInstance | undefined;
  try {
    server = await startServer(base, { vault: recordingWriter(base.writer, seen) });
    const first = await send(server, "POST", PROVIDERS_URL, base.carol, N1_BODY, "k3");
    assert.equal(first.statusCode, 201);
    assert.deepEqual(first.json(), placeholderView(base.carol.userId));
    assert.equal(seen.length, 1);
    const put = seen[0];
    assert.ok(put !== undefined, "the recorder saw the put");
    assert.match(put.value, /^[0-9a-f]{64}$/);
    assert.equal(put.serviceId, PLACEHOLDER_SERVICE);
    assert.equal(put.headerName, PLACEHOLDER_HEADER);
    assert.equal(put.targetUrl, "http://ollama:11434");
    assert.equal(put.tenantId, TENANT_A_MINTKEY);
    assert.equal(put.callerActorId, base.carol.userId);

    const replay = await send(server, "POST", PROVIDERS_URL, base.carol, N1_BODY, "k3");
    assert.equal(replay.statusCode, 201);
    assert.deepEqual(replay.json(), placeholderView(base.carol.userId));
    assert.equal(replay.headers["idempotent-replayed"], "true");
    assert.equal(seen.length, 1, "the replay made no second put");
  } finally {
    await server?.close();
    await closeBase(base);
  }
});

test("C-0f438e16 a placeholder without a vault or over a closed vault leaves no row", async () => {
  const base = await seedBase();
  const seen: SeenPut[] = [];
  const servers: FastifyInstance[] = [];
  try {
    const nullVault = await startServer(base, { vault: null });
    servers.push(nullVault);
    const withoutVault = await send(nullVault, "POST", PROVIDERS_URL, base.carol, N1_BODY, "k3");
    assert.equal(withoutVault.statusCode, 503);
    assert.equal(codeOf(withoutVault.json()), "EGRESS_UNAVAILABLE");
    assert.deepEqual(detailsOf(withoutVault.json()), { reason: "vault_not_configured" });
    assert.equal(await countRows(base, "llm_provider"), 0);
    assert.equal(await countRows(base, "credential_ref"), 0);

    const working = await startServer(base, { vault: recordingWriter(base.writer, seen) });
    servers.push(working);
    await base.fake.close();
    const closed = await send(working, "POST", PROVIDERS_URL, base.carol, N1_BODY, "k4");
    assert.equal(closed.statusCode, 503);
    assert.equal(codeOf(closed.json()), "EGRESS_UNAVAILABLE");
    assert.deepEqual(detailsOf(closed.json()), { reason: "unavailable" });
    assert.equal(await countRows(base, "llm_provider"), 0);
    assert.equal(await countRows(base, "credential_ref"), 0);

    const gone = await send(working, "GET", `${PROVIDERS_URL}/ollama_local`, base.carol);
    assert.equal(gone.statusCode, 404);
    assert.equal(codeOf(gone.json()), "NOT_FOUND");
  } finally {
    for (const server of servers) await server.close();
    await closeBase(base);
  }
});

test("C-0f438e16 a registration without noKeyNeeded needs no vault", async () => {
  const base = await seedBase();
  let server: FastifyInstance | undefined;
  try {
    server = await startServer(base, { vault: null });
    const response = await send(server, "POST", PROVIDERS_URL, base.carol, {
      id: "plain",
      kind: "openai_chat",
      origin: "https://api.openai.com",
      region: "eu",
    });
    assert.equal(response.statusCode, 201);
    assert.deepEqual(response.json(), {
      id: "plain",
      kind: "openai_chat",
      origin: "https://api.openai.com",
      local: false,
      region: "eu",
      state: "active",
      noKeyNeeded: false,
      registeredBy: base.carol.userId,
      registeredAt: REGISTERED_AT,
      credential: null,
    });
  } finally {
    await server?.close();
    await closeBase(base);
  }
});

test("C-0f438e16 the placeholder is injected on a proxied call and never recorded", async () => {
  const base = await seedBase();
  let echo: EchoUpstream | undefined;
  let server: FastifyInstance | undefined;
  try {
    server = await startServer(base, { vault: null });
    echo = await startEchoUpstream();
    base.fake.addUpstream("llm.fake.test", echo.origin);

    const actor = { kind: "user", id: base.carol.userId } as const;
    await registerLlmProvider(
      base.db.appPool,
      base.a,
      { id: "ollama_local", kind: "ollama", origin: "https://llm.fake.test", region: "local" },
      actor,
      { clock: base.clock },
    );
    const value = "0123456789abcdef".repeat(4);
    const serviceId = seedServiceId("tenant_a", "llm:ollama_local");
    await provisionCredential(
      {
        pool: base.db.appPool,
        ids: sequentialIds(1),
        clock: base.clock,
        vault: base.writer,
      },
      base.a,
      {
        llmProviderId: "ollama_local",
        authScheme: "API_KEY_HEADER",
        headerName: PLACEHOLDER_HEADER,
        value,
        serviceId,
      },
      actor,
    );

    const target = await createServiceResolver(base.db.appPool).resolveProvider(
      base.a,
      "ollama_local",
    );
    assert.ok(target !== null, "the provider resolves");
    assert.deepEqual(target, {
      serviceId: PLACEHOLDER_SERVICE,
      origin: "https://llm.fake.test",
    });

    const logger = silentLogger();
    const gateway = createGateway(
      {
        brokerUrl: base.fake.brokerUrl,
        proxyUrl: base.fake.proxyUrl,
        brokerToken: new Secret(base.fake.brokerServiceToken),
        agentId: "ursitoare-engine",
        vault: null,
      },
      { clock: { now: () => new Date(NOW) }, logger },
    );
    const body = '{"a":1}';
    const digest = createHash("sha256").update(body).digest("hex");
    const tag: CallTag = { tenantId: "tenant_a", runId: "r_1", nodeId: "llm", attempt: 1 };
    const permit = await issuedPermit({
      serviceId: target.serviceId,
      host: "llm.fake.test",
      method: "POST",
      path: "/api/chat",
      bodyDigest: digest,
      ttlSeconds: 60,
    });
    const token = await gateway.requestToken(permit, tag);
    const answer = await gateway.send(
      permit,
      {
        method: "POST",
        origin: "https://llm.fake.test",
        path: "/api/chat",
        headers: {},
        body: new TextEncoder().encode(body),
      },
      token,
      tag,
    );
    assert.equal(answer.status, 200);
    const seen = JSON.parse(new TextDecoder().decode(answer.body)) as {
      headers: Record<string, string>;
    };
    assert.equal(seen.headers[PLACEHOLDER_HEADER], value);
    assert.equal(seen.headers["x-ursitoare-call"], "r_1:llm:1");
    assert.ok(JSON.stringify(base.fake.requests()).includes("[credential]"));
    for (const text of [
      JSON.stringify(base.fake.requests()),
      JSON.stringify(base.fake.events()),
      JSON.stringify(base.fake.issued()),
    ]) {
      assert.ok(!text.includes(value), "the fake's records hold no placeholder value");
    }
  } finally {
    await server?.close();
    await echo?.close();
    await closeBase(base);
  }
});
