import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";

import { Secret } from "../config/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import { createGateway, createVaultWriter, mintkeyTenantId } from "../gateway/index.ts";
import { createLogger } from "../observability/index.ts";
import { createPolicyEngine, defaultSrcDir } from "../pdp/index.ts";
import type { PrincipalEntity } from "../pdp/index.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { startFakeEgress } from "../../test/support/fake-egress/index.ts";
import type { FakeEgress } from "../../test/support/fake-egress/index.ts";
import { startFakeLlm } from "../../test/support/fake-llm/index.ts";
import type { FakeLlm, FakeLlmOptions } from "../../test/support/fake-llm/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { defaultAdapters } from "./adapters.ts";
import { LlmError } from "./errors.ts";
import { callProvider } from "./egress.ts";
import type { LlmCallDeps, LlmCallInput } from "./egress.ts";
import type { LlmProviderRecord } from "./providers.ts";
import { collectEvents } from "./types.ts";
import type { LlmRequest } from "./types.ts";

const T0 = "2026-12-01T10:00:00.000Z";
const ORIGIN = "https://llm.fake.test";
const S1 = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e11";
const CREDENTIAL_VALUE = "kv-" + "anthropic-" + "7c1d";
const P_ALLOW = '@id("t-allow-llm") permit (principal, action == Action::"invoke_llm", resource);';
const BODY = '{"model":"m","max_tokens":8,"messages":[{"role":"user","content":"hi"}]}';

const RQ: LlmRequest = {
  model: "claude-x",
  system: "S",
  messages: [{ role: "user", content: "contract ping" }],
  maxTokens: 16,
};

const PRINCIPAL: PrincipalEntity = {
  tenantId: "tenant_a",
  userId: "u_carol",
  kind: "human",
  roles: ["tenant_admin"],
  teams: ["finance"],
};

const CLAUDE: LlmProviderRecord = {
  id: "claude",
  kind: "anthropic",
  origin: ORIGIN,
  local: false,
  region: "eu",
  state: "active",
  noKeyNeeded: false,
  registeredBy: "u_carol",
  registeredAt: "2026-12-01T09:00:00.000000Z",
};

const BAD_PATHS: readonly unknown[] = [
  "",
  "/",
  "api",
  "/api/",
  "/api//v1",
  "/a/../b",
  "/..",
  "/.",
  "/a/./b",
  "/../a",
  "/a b",
  "/a?x=1",
  "/a#b",
  "/a%2e%2e/b",
  "/a\\b",
  "/é",
  "/" + "a".repeat(128),
  "/a\n",
];

function withPath(basePath: string): LlmProviderRecord {
  return { ...CLAUDE, basePath };
}

function utf8(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function silentLogger() {
  return createLogger({ level: "silent", destination: { write(_line: string): void {} } });
}

function engineWith(texts: readonly string[], start: number) {
  return createPolicyEngine({
    srcDir: defaultSrcDir(),
    tenantPolicies: texts.map((text, index) => ({
      id: `t-${start}-${index}`,
      layer: "tenant" as const,
      text,
    })),
    clock: fixedClock(T0),
    ids: sequentialIds(start),
    logger: silentLogger(),
  });
}

interface Reply {
  status: number;
  body: string;
}

function H(): http.OutgoingHttpHeaders {
  return {
    "x-api-key": "k",
    "anthropic-version": "2023-06-01",
    "content-type": "application/json",
  };
}

function post(
  base: string,
  path: string,
  headers: http.OutgoingHttpHeaders,
  body: string,
): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const url = new URL(base);
    const req = http.request(
      { host: url.hostname, port: url.port, method: "POST", path, headers, agent: false },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString("utf8") });
        });
      },
    );
    req.on("error", reject);
    req.end(body);
  });
}

async function assertBadStart(basePath: unknown): Promise<void> {
  let started: FakeLlm | undefined;
  try {
    await assert.rejects(
      (async (): Promise<FakeLlm> => {
        started = await startFakeLlm({ basePath: basePath as string });
        return started;
      })(),
      (error: unknown) => {
        assert.ok(error instanceof Error, "the refusal is an Error");
        assert.equal(error.message, "fake_llm_bad_base_path");
        return true;
      },
    );
  } finally {
    if (started !== undefined) {
      await started.close();
    }
  }
}

interface Captured<T> {
  value?: T;
  error?: unknown;
}

async function capture<T>(fn: () => Promise<T>): Promise<Captured<T>> {
  try {
    return { value: await fn() };
  } catch (error) {
    return { error };
  }
}

interface Rig {
  db: TestDatabase;
  ctx: TenantContext;
  fake: FakeLlm;
  egress: FakeEgress;
  gateway: ReturnType<typeof createGateway>;
  close(): Promise<void>;
}

async function startRig(basePath?: string): Promise<Rig> {
  const db = await withTestDatabase();
  const { a } = await seedTwoTenants(db);
  const options: FakeLlmOptions = {
    ...(basePath === undefined ? {} : { basePath }),
    fallback: { text: "hello world", usage: { input: 11, output: 2 } },
  };
  const fake = await startFakeLlm(options);
  const egress = await startFakeEgress({ now: () => new Date(T0) });
  try {
    egress.addUpstream("llm.fake.test", fake.origin);
    const writer = createVaultWriter(
      {
        url: egress.vaultUrl,
        identity: egress.vaultAdmin.identity,
        token: new Secret(egress.vaultAdmin.token),
      },
      { logger: silentLogger() },
    );
    await writer.putCredential({
      tenantId: mintkeyTenantId("tenant_a"),
      serviceId: S1,
      authScheme: "API_KEY_HEADER",
      value: utf8(CREDENTIAL_VALUE),
      headerName: "x-api-key",
      callerActorId: "u_carol",
      targetUrl: ORIGIN,
    });
    const gateway = createGateway(
      {
        brokerUrl: egress.brokerUrl,
        proxyUrl: egress.proxyUrl,
        brokerToken: new Secret(egress.brokerServiceToken),
        agentId: "ursitoare-engine",
        vault: null,
      },
      { clock: fixedClock(T0), logger: silentLogger() },
    );
    let closed = false;
    return {
      db,
      ctx: a,
      fake,
      egress,
      gateway,
      async close() {
        if (closed) return;
        closed = true;
        await egress.close().catch(() => undefined);
        await fake.close().catch(() => undefined);
        await db.close();
      },
    };
  } catch (error) {
    await egress.close().catch(() => undefined);
    await fake.close().catch(() => undefined);
    await db.close();
    throw error;
  }
}

function inputFor(ctx: TenantContext, over: Partial<LlmCallInput> = {}): LlmCallInput {
  return {
    ctx,
    principal: PRINCIPAL,
    flow: { id: "rf-1-core", ownerTeam: "finance" },
    nodeId: "extract",
    nodeKind: "llm.extract",
    providerId: "claude",
    modelAlias: "production",
    modelProfile: null,
    taint: ["untrusted"],
    runId: "r_1",
    request: RQ,
    ...over,
  };
}

function depsFor(
  rig: Rig,
  policy: LlmCallDeps["policy"],
  provider: LlmProviderRecord,
): LlmCallDeps {
  return {
    pool: rig.db.appPool,
    policy,
    gateway: rig.gateway,
    adapters: defaultAdapters(),
    services: {
      resolveProvider: async () => ({ serviceId: S1, origin: ORIGIN }),
    },
    providers: {
      get: async () => provider,
    },
    clock: fixedClock(T0),
  };
}

test("C-935d637f F1 to F3 and X1 a base path serves the composed path and the broker streams it", async () => {
  const fake = await startFakeLlm({ basePath: "/zen", fallback: { text: "hi" } });
  try {
    const first = await post(fake.origin, "/zen/v1/messages", H(), BODY);
    assert.equal(first.status, 200);
    const calls = fake.calls();
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.shape, "anthropic_messages");
    assert.equal(calls[0]?.path, "/zen/v1/messages");

    for (const path of [
      "/v1/messages",
      "/zen/zen/v1/messages",
      "/zenx/v1/messages",
      "/zen",
      "/ZEN/v1/messages",
      "/zen//v1/messages",
    ]) {
      const reply = await post(fake.origin, path, H(), BODY);
      assert.equal(reply.status, 404, `${path} is refused`);
      assert.deepEqual(JSON.parse(reply.body), { error: "not_found" });
    }
    assert.equal(fake.calls().length, 1, "the refused paths are not recorded");

    const query = await post(fake.origin, "/zen/v1/messages?x=1", H(), BODY);
    assert.equal(query.status, 200);
  } finally {
    await fake.close();
  }

  const rig = await startRig("/zen");
  try {
    const engine = await engineWith([P_ALLOW], 1);
    const deps = depsFor(rig, engine, withPath("/zen"));
    const attempted = await capture(() =>
      callProvider(deps, inputFor(rig.ctx, { runId: "r_6" }), {
        callId: "run1:n1:1:1",
        attempt: 1,
      }),
    );
    assert.equal(attempted.error, undefined, `the call failed: ${String(attempted.error)}`);
    const outcome = attempted.value;
    assert.ok(outcome !== undefined, "the call answered");
    assert.equal(outcome.status, 200);
    const result = await collectEvents(outcome.events);
    assert.equal(result.text, "hello world");
    assert.deepEqual(result.usage, { inputTokens: 11, outputTokens: 2 });

    assert.deepEqual(
      rig.fake.calls().map((call) => [
        call.shape,
        call.path,
        call.host,
        call.callHeader,
        call.authSeen,
        call.status,
      ]),
      [
        [
          "anthropic_messages",
          "/zen/v1/messages",
          "llm.fake.test",
          "run1:n1:1:1",
          "x-api-key",
          200,
        ],
      ],
    );
    assert.equal(rig.egress.credentials()[0]?.targetUrl, ORIGIN);
  } finally {
    await rig.close();
  }
});

test("C-935d637f F4 and F5 with X2 a missing base path keeps the old paths and another path is a 404", async () => {
  const plain = await startFakeLlm({ fallback: { text: "hi" } });
  try {
    const old = await post(plain.origin, "/v1/messages", H(), BODY);
    assert.equal(old.status, 200);
    const under = await post(plain.origin, "/zen/v1/messages", H(), BODY);
    assert.equal(under.status, 404);
    assert.deepEqual(JSON.parse(under.body), { error: "not_found" });
  } finally {
    await plain.close();
  }

  for (const value of [...BAD_PATHS, 7]) {
    await assertBadStart(value);
  }

  const rig = await startRig("/zen");
  try {
    const seeded = await post(rig.fake.origin, "/zen/v1/messages", H(), BODY);
    assert.equal(seeded.status, 200);
    assert.equal(rig.fake.calls().length, 1);

    const engine = await engineWith([P_ALLOW], 101);
    const deps = depsFor(rig, engine, withPath("/other"));
    await assert.rejects(
      callProvider(deps, inputFor(rig.ctx, { runId: "r_7" }), { callId: "x2", attempt: 1 }),
      (error: unknown) => {
        assert.ok(error instanceof LlmError, "the provider failure is an LlmError");
        assert.equal(error.code, "LLM_PROVIDER_ERROR");
        assert.deepEqual(error.details, { status: "404" });
        return true;
      },
    );

    const requests = rig.egress.requests();
    assert.equal(requests.length, 1);
    assert.equal(requests[0]?.path, "/other/v1/messages");
    assert.equal(rig.fake.calls().length, 1, "the fake recorded no second call");
  } finally {
    await rig.close();
  }
});
