import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";

import { createPool } from "../../../src/db/pool.ts";
import { mintkeyTenantId } from "../../../src/gateway/tenant.ts";
import { currentPolicySet } from "../../../src/grants/policy-sets.ts";
import { provisionTenantIdp } from "../../../src/identity/tenant-idp.ts";
import {
  aliasGrantDeployed,
  compileAliasGrant,
  listAliasGrants,
} from "../../../src/llm/alias-grants.ts";
import type { AliasGrantRecord } from "../../../src/llm/alias-grants.ts";
import { getModelAlias } from "../../../src/llm/model-store.ts";
import { listProfiles } from "../../../src/llm/profile-store.ts";
import { listLlmProviders } from "../../../src/llm/providers.ts";
import { resolveProfile } from "../../../src/llm/profiles.ts";
import { listCredentials, listProviderCredentials } from "../../../src/credentials/store.ts";
import type { TenantContext } from "../../../src/tenancy/context.ts";
import { ensureDefaultTenant } from "../../../src/tenancy/bootstrap.ts";
import { withTenantTx } from "../../../src/tenancy/tx.ts";
import type { TenantPool } from "../../../src/tenancy/tx.ts";

import { E2E_TENANT_NAME, databaseApi, databasePart } from "./database-part.ts";
import { egressApi, egressPart } from "./egress-part.ts";
import { llmApi, llmPart } from "./llm-part.ts";
import { modelsPart } from "./models-part.ts";
import { oidcApi, oidcPart } from "./oidc-part.ts";
import type { PartContext, PartHandle } from "./part.ts";
import { toolsPart } from "./tools-part.ts";

const TENANT_A_ID = "ten_00000000-0000-7000-8000-000000000001";
const TENANT_B = "tenant_b";
const TENANT_C = "tenant_c";
const KEY_A = "ac48eded-13ac-8beb-ba80-03bb2a146c4d";
const KEY_B = "c910b37a-811d-805b-898f-36bcd88ada73";
const PROVIDER = "fake_llm";
const ALIAS = "haiku-fast";
const ORIGIN = "https://llm.fake.test";
const MODEL = "fake-haiku";
const SNAPSHOT = "fake-haiku-2026-12-01";
const PRICE = { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" } as const;
const EVENTS = [
  "llm_provider.registered",
  "credentials.provisioned",
  "llm.model_alias_created",
  "llm.profile_version_created",
  "llm.profile_alias_moved",
  "llm.profile_version_created",
  "llm.profile_alias_moved",
  "llm.profile_version_created",
  "llm.profile_alias_moved",
  "llm.alias_grant_created",
] as const;
const TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/;
const HEX32 = /[0-9a-f]{32}/;

type Outcome<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: unknown };

async function settle<T>(run: () => Promise<T>): Promise<Outcome<T>> {
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    return { ok: false, error };
  }
}

async function must<T>(run: () => Promise<T>): Promise<T> {
  const outcome = await settle(run);
  if (!outcome.ok) {
    assert.fail(`expected the call to resolve: ${String(outcome.error)}`);
  }
  return outcome.value;
}

function seeded(outcome: Outcome<unknown>): void {
  if (!outcome.ok) {
    assert.fail(`the seed resolved: ${String(outcome.error)}`);
  }
}

const tempRoots: string[] = [];

function tempRoot(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "e2e-models-seed-"));
  tempRoots.push(dir);
  return dir;
}

interface Harness {
  readonly pool: TenantPool;
  readonly handles: ReadonlyMap<string, PartHandle>;
  readonly a: TenantContext;
  readonly b: TenantContext;
  readonly c: TenantContext;
  readonly seedOutcome: Outcome<void>;
  close(): Promise<void>;
}

async function startHarness(): Promise<Harness> {
  const root = tempRoot();
  const handles = new Map<string, PartHandle>();
  const open: PartHandle[] = [];
  let pool: ReturnType<typeof createPool> | undefined;

  const context = (name: string, leaf: string): PartContext => ({
    name,
    dataDir: path.join(root, leaf),
    engineOrigin: "http://127.0.0.1:39080",
    controlOrigin: "http://127.0.0.1:39081",
    env: {},
    handles: new Map(handles),
  });

  try {
    const databaseDir = path.join(root, "database");
    mkdirSync(databaseDir, { recursive: true });
    const database = await must(() => databasePart.start(context("database", "database")));
    open.push(database);
    handles.set("database", database);
    await must(() => databasePart.seed?.(context("database", "database")) ?? Promise.resolve());

    const oidc = await must(() => oidcPart.start(context("oidc", "oidc")));
    open.push(oidc);
    handles.set("oidc", oidc);
    await must(() => oidcPart.seed?.(context("oidc", "oidc")) ?? Promise.resolve());

    pool = createPool(databaseApi(handles).ownerUrl, {
      max: 2,
      applicationName: "e2e-models-seed",
    });
    await pool.query(
      `INSERT INTO ursitoare.tenant (tenant_id, name, review_profile)
       VALUES ($1, 'Tenant B', 'solo'), ($2, 'Tenant C', 'solo')
       ON CONFLICT (tenant_id) DO NOTHING`,
      [TENANT_B, TENANT_C],
    );
    const b: TenantContext = { tenantId: TENANT_B, reviewProfile: "solo" };
    const c: TenantContext = { tenantId: TENANT_C, reviewProfile: "solo" };
    await must(() =>
      provisionTenantIdp(pool as TenantPool, b, {
        issuer: oidcApi(handles).fake.issuer,
        organization: "org-b",
      }),
    );
    const a = await must(() => ensureDefaultTenant(pool as TenantPool, E2E_TENANT_NAME));
    assert.equal(a.tenantId, TENANT_A_ID);

    const egress = await must(() => egressPart.start(context("egress", "egress")));
    open.push(egress);
    handles.set("egress", egress);
    const tools = await must(() => toolsPart.start(context("tools", "tools")));
    open.push(tools);
    handles.set("tools", tools);
    const llm = await must(() => llmPart.start(context("llm", "llm")));
    open.push(llm);
    handles.set("llm", llm);
    const models = await must(() => modelsPart.start(context("models", "models")));
    open.push(models);
    handles.set("models", models);

    const seedOutcome = await settle(
      () => modelsPart.seed?.(context("models", "models")) ?? Promise.resolve(),
    );
    return {
      pool: pool as TenantPool,
      handles,
      a,
      b,
      c,
      seedOutcome,
      close: async (): Promise<void> => {
        for (const handle of [...open].reverse()) {
          await handle.close().catch(() => undefined);
        }
        await pool?.end().catch(() => undefined);
      },
    };
  } catch (error) {
    for (const handle of [...open].reverse()) {
      await handle.close().catch(() => undefined);
    }
    await pool?.end().catch(() => undefined);
    throw error;
  }
}

let harness: Harness | undefined;
let bootError: unknown;

before(async () => {
  try {
    harness = await startHarness();
  } catch (error) {
    bootError = error;
  }
});

after(async () => {
  await harness?.close().catch(() => undefined);
  for (const dir of tempRoots) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function ready(): Harness {
  assert.equal(bootError, undefined, `the harness booted: ${String(bootError)}`);
  assert.ok(harness !== undefined);
  seeded(harness.seedOutcome);
  return harness;
}

async function eventTypes(pool: TenantPool, ctx: TenantContext): Promise<string[]> {
  return withTenantTx(pool, ctx, async (tx) => {
    const result = await tx.query<{ event_type: string }>(
      `SELECT event_type FROM ursitoare.audit_event
       WHERE tenant_id = $1 AND actor->>'id' = 'e2e-seed' ORDER BY seq`,
      [ctx.tenantId],
    );
    return result.rows.map((row) => row.event_type);
  });
}

async function payloads(pool: TenantPool, ctx: TenantContext): Promise<string> {
  return withTenantTx(pool, ctx, async (tx) => {
    const result = await tx.query<{ payload: unknown }>(
      "SELECT payload FROM ursitoare.audit_event",
    );
    return JSON.stringify(result.rows.map((row) => row.payload));
  });
}

function assertProvider(provider: Awaited<ReturnType<typeof listLlmProviders>>[number]): void {
  assert.equal(provider.id, PROVIDER);
  assert.equal(provider.kind, "anthropic");
  assert.equal(provider.origin, ORIGIN);
  assert.equal(provider.local, false);
  assert.equal(provider.region, "eu");
  assert.equal(provider.state, "active");
  assert.equal(provider.noKeyNeeded, false);
  assert.equal(provider.registeredBy, "e2e-seed");
  assert.match(provider.registeredAt, TIME);
}

function assertAlias(alias: NonNullable<Awaited<ReturnType<typeof getModelAlias>>>): void {
  assert.equal(alias.alias, ALIAS);
  assert.equal(alias.currentVersion, 1);
  assert.equal(alias.updatedBy, "e2e-seed");
  assert.match(alias.updatedAt, TIME);
  assert.equal(alias.versions.length, 1);
  const version = alias.versions[0];
  assert.ok(version !== undefined);
  assert.equal(version.version, 1);
  assert.equal(version.providerId, PROVIDER);
  assert.equal(version.region, "eu");
  assert.equal(version.model, MODEL);
  assert.equal(version.snapshot, SNAPSHOT);
  assert.deepEqual(version.price, PRICE);
  assert.equal(version.retireOn, null);
  assert.equal(version.createdBy, "e2e-seed");
  assert.match(version.createdAt, TIME);
}

function assertProfiles(profiles: Awaited<ReturnType<typeof listProfiles>>): void {
  assert.deepEqual(
    profiles.map((profile) => profile.name),
    ["careful", "default", "fast"],
  );
  for (const profile of profiles) {
    assert.equal(profile.versions.length, 1);
    const version = profile.versions[0];
    assert.ok(version !== undefined);
    assert.equal(version.version, 1);
    assert.equal(version.modelAlias, ALIAS);
    assert.deepEqual(version.params, {});
    assert.equal(version.schemaRetries, 2);
    assert.equal(version.onJournalMismatch, "fail");
    assert.equal(version.notes, null);
    assert.equal(version.createdBy, "e2e-seed");
    assert.match(version.createdAt, TIME);
    assert.equal(profile.aliases.length, 1);
    const alias = profile.aliases[0];
    assert.ok(alias !== undefined);
    assert.equal(alias.alias, "production");
    assert.equal(alias.version, 1);
    assert.equal(alias.updatedBy, "e2e-seed");
    assert.match(alias.updatedAt, TIME);
  }
}

function assertGrant(grant: AliasGrantRecord): void {
  assert.match(grant.id, /^alias_grant_[0-9a-f]{12}$/);
  assert.deepEqual(grant.subject, { kind: "role", role: "author" });
  assert.equal(grant.modelAlias, ALIAS);
  assert.equal(grant.state, "active");
  assert.equal(grant.createdBy, "e2e-seed");
  assert.match(grant.createdAt, TIME);
  assert.equal(grant.revokedAt, null);
}

test("C-24677057 A seed gives tenants A and B the provider, its key, the alias, three profiles and the author grant and tenant C nothing", async () => {
  assert.equal(typeof modelsPart.seed, "function", "the models part has a seed");
  const h = ready();

  const providersA = await must(() => listLlmProviders(h.pool, h.a));
  const providersB = await must(() => listLlmProviders(h.pool, h.b));
  const providersC = await must(() => listLlmProviders(h.pool, h.c));
  assert.equal(providersA.length, 1);
  assert.equal(providersB.length, 1);
  assert.deepEqual(providersC, []);
  const providerA = providersA[0];
  const providerB = providersB[0];
  assert.ok(providerA !== undefined && providerB !== undefined);
  assertProvider(providerA);
  assertProvider(providerB);

  const credentialsA = await must(() => listProviderCredentials(h.pool, h.a));
  const credentialsB = await must(() => listProviderCredentials(h.pool, h.b));
  const credentialsC = await must(() => listProviderCredentials(h.pool, h.c));
  const toolCredentialsA = await must(() => listCredentials(h.pool, h.a));
  assert.equal(credentialsA.length, 1);
  assert.equal(credentialsB.length, 1);
  assert.deepEqual(credentialsC, []);
  assert.deepEqual(toolCredentialsA, []);
  const credentialA = credentialsA[0];
  const credentialB = credentialsB[0];
  assert.ok(credentialA !== undefined && credentialB !== undefined);
  for (const [credential, serviceId] of [
    [credentialA, KEY_A],
    [credentialB, KEY_B],
  ] as const) {
    assert.match(credential.id, /^cred_/);
    assert.equal(credential.toolServerId, null);
    assert.equal(credential.llmProviderId, PROVIDER);
    assert.equal(credential.serviceId, serviceId);
    assert.equal(credential.authScheme, "API_KEY_HEADER");
    assert.equal(credential.headerName, "x-api-key");
    assert.equal(credential.targetOrigin, ORIGIN);
    assert.equal(credential.keyVersion, 1);
    assert.equal(credential.provisionedBy, "e2e-seed");
    assert.equal(credential.rotatedAt, null);
    assert.match(credential.provisionedAt, TIME);
  }

  const aliasA = await must(() => getModelAlias(h.pool, h.a, ALIAS));
  const aliasB = await must(() => getModelAlias(h.pool, h.b, ALIAS));
  assert.ok(aliasA !== null && aliasB !== null, "tenants A and B hold the alias");
  assertAlias(aliasA);
  assertAlias(aliasB);
  assert.equal(await must(() => getModelAlias(h.pool, h.c, ALIAS)), null);

  const profilesA = await must(() => listProfiles(h.pool, h.a));
  const profilesB = await must(() => listProfiles(h.pool, h.b));
  assert.equal(profilesA.length, 3);
  assert.equal(profilesB.length, 3);
  assertProfiles(profilesA);
  assertProfiles(profilesB);
  assert.deepEqual(await must(() => listProfiles(h.pool, h.c)), []);

  const grantsA = await must(() => listAliasGrants(h.pool, h.a));
  const grantsB = await must(() => listAliasGrants(h.pool, h.b));
  assert.equal(grantsA.length, 1);
  assert.equal(grantsB.length, 1);
  assert.deepEqual(await must(() => listAliasGrants(h.pool, h.c)), []);
  const grantA = grantsA[0];
  const grantB = grantsB[0];
  assert.ok(grantA !== undefined && grantB !== undefined);
  assertGrant(grantA);
  assertGrant(grantB);

  assert.deepEqual(await must(() => eventTypes(h.pool, h.a)), [...EVENTS]);
  assert.deepEqual(await must(() => eventTypes(h.pool, h.b)), [...EVENTS]);
  assert.deepEqual(await must(() => eventTypes(h.pool, h.c)), []);

  const stored = egressApi(h.handles).fake.credentials();
  assert.equal(stored.length, 2, "the fake vault holds exactly the two seeded credentials");
  const storedA = stored.find((entry) => entry.serviceId === KEY_A);
  const storedB = stored.find((entry) => entry.serviceId === KEY_B);
  assert.ok(storedA !== undefined && storedB !== undefined);
  for (const entry of [storedA, storedB]) {
    assert.equal(entry.keyVersion, 1);
    assert.equal(entry.targetUrl, ORIGIN);
    assert.equal(entry.headerName, "x-api-key");
    assert.equal(entry.callerActorId, "e2e-seed");
  }

  const rows = JSON.stringify([
    providersA,
    providersB,
    credentialsA,
    credentialsB,
    aliasA,
    aliasB,
    profilesA,
    profilesB,
    grantsA,
    grantsB,
  ]);
  assert.doesNotMatch(rows, HEX32, "no credential value is left in the rows");
  const audit = [
    await must(() => payloads(h.pool, h.a)),
    await must(() => payloads(h.pool, h.b)),
  ].join("");
  assert.doesNotMatch(audit, HEX32, "no credential value is left in an audit payload");
});

test("C-8e3b016e Each seeded profile resolves to the pin of the fake model", async () => {
  assert.equal(typeof modelsPart.seed, "function", "the models part has a seed");
  const h = ready();
  for (const name of ["default", "fast", "careful"] as const) {
    const pin = await must(() =>
      resolveProfile(
        { pool: h.pool },
        h.a,
        { kind: "profile_alias", name, alias: "production" },
        null,
      ),
    );
    assert.deepEqual(pin, {
      ref: `${name}@production`,
      profileName: name,
      profileAlias: "production",
      profileVersion: 1,
      modelAlias: ALIAS,
      modelVersion: 1,
      providerId: PROVIDER,
      model: MODEL,
      snapshot: SNAPSHOT,
      region: "eu",
      price: PRICE,
      retireOn: null,
      params: {},
      schemaRetries: 2,
      onJournalMismatch: "fail",
    });
  }
});

test("C-eb9b5292 The seed deploys no policy set and the grant waits for a deploy", async () => {
  assert.equal(typeof modelsPart.seed, "function", "the models part has a seed");
  const h = ready();
  assert.equal(await must(() => currentPolicySet(h.pool, h.a)), null);
  assert.equal(await must(() => currentPolicySet(h.pool, h.b)), null);
  assert.deepEqual(
    await withTenantTx(h.pool, h.a, async (tx) => {
      const result = await tx.query<{ event_type: string }>(
        "SELECT event_type FROM ursitoare.audit_event WHERE tenant_id = $1 AND event_type = 'policy.deployed'",
        [h.a.tenantId],
      );
      return result.rows.map((row) => row.event_type);
    }),
    [],
  );

  const grants = await must(() => listAliasGrants(h.pool, h.a));
  const grant = grants[0];
  assert.ok(grant !== undefined, "tenant A holds the seeded grant");
  assert.equal(aliasGrantDeployed(h.a.tenantId, grant, []), false);
  const compiled = compileAliasGrant(h.a.tenantId, grant);
  assert.ok(compiled !== null);
  assert.equal(compiled.id, grant.id);
  assert.equal(
    compiled.text,
    [
      `@id("${grant.id}")`,
      'permit (principal in Role::"author", action == Action::"invoke_llm", resource is Block)',
      'when { context.args has "model_alias" && context.args["model_alias"] == "haiku-fast" };',
    ].join("\n"),
  );
});

function post(
  base: string,
  requestPath: string,
  headers: Record<string, string>,
  body: string,
): Promise<{ status: number; body: string }> {
  const url = new URL(base);
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: url.hostname, port: url.port, method: "POST", path: requestPath, headers, agent: false },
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

test("C-c95cf367 A call through the fake egress with the seeded credential reaches the fake LLM with x-api-key", async () => {
  assert.equal(typeof modelsPart.seed, "function", "the models part has a seed");
  const h = ready();
  const egress = egressApi(h.handles).fake;
  const issued = await post(
    egress.brokerUrl,
    "/v1/issue",
    {
      "content-type": "application/json",
      "x-mintkey-service-token": egress.brokerServiceToken,
    },
    JSON.stringify({
      agent_id: "ursitoare-engine",
      service_id: KEY_A,
      tenant_id: mintkeyTenantId(h.a.tenantId),
      scope: "call",
      ttl_seconds: 60,
    }),
  );
  assert.equal(issued.status, 200, issued.body);
  const parsed = JSON.parse(issued.body) as { token?: unknown };
  assert.equal(typeof parsed.token, "string");
  const token = parsed.token as string;

  const answer = await post(
    egress.proxyUrl,
    `/${KEY_A}/v1/messages`,
    {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      "anthropic-version": "2023-06-01",
    },
    '{"model":"fake-haiku","max_tokens":8,"messages":[{"role":"user","content":"INVOICE INV-1001"}]}',
  );
  assert.equal(answer.status, 200, answer.body);

  const calls = llmApi(h.handles).llm.calls();
  assert.equal(calls.length, 1);
  const call = calls[0];
  assert.ok(call !== undefined);
  assert.equal(call.shape, "anthropic_messages");
  assert.equal(call.host, "llm.fake.test");
  assert.equal(call.authSeen, "x-api-key");
  assert.equal(call.ruleId, "extract-inv-1001");
  assert.equal(call.status, 200);

  const requests = egress.requests();
  assert.equal(requests.length, 1);
  const request = requests[0];
  assert.ok(request !== undefined);
  assert.equal(request.headers["x-api-key"], "[credential]");
  assert.equal(request.serviceId, KEY_A);

  const visible = (value: unknown[]): string =>
    JSON.stringify(value.map((entry) => {
      const copy = { ...(entry as Record<string, unknown>) };
      delete copy["bodySha256"];
      return copy;
    }));
  assert.doesNotMatch(visible(calls), HEX32, "no credential value is kept in the LLM calls");
  assert.doesNotMatch(visible(requests), HEX32, "no credential value is kept in the egress requests");
});
