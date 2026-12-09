import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { listProviderCredentials } from "../../../src/credentials/store.ts";
import { createPool } from "../../../src/db/pool.ts";
import { systemClock } from "../../../src/core/index.ts";
import { provisionTenantIdp } from "../../../src/identity/tenant-idp.ts";
import { listAliasGrants } from "../../../src/llm/alias-grants.ts";
import { getModelAlias } from "../../../src/llm/model-store.ts";
import { listProfiles } from "../../../src/llm/profile-store.ts";
import { listLlmProviders, registerLlmProvider } from "../../../src/llm/providers.ts";
import { ensureDefaultTenant } from "../../../src/tenancy/bootstrap.ts";
import type { TenantContext } from "../../../src/tenancy/context.ts";
import { withTenantTx } from "../../../src/tenancy/tx.ts";
import type { TenantPool } from "../../../src/tenancy/tx.ts";

import { E2E_TENANT_NAME, databaseApi, databasePart } from "./database-part.ts";
import { egressApi, egressPart } from "./egress-part.ts";
import { llmPart } from "./llm-part.ts";
import { modelsPart } from "./models-part.ts";
import { oidcApi, oidcPart } from "./oidc-part.ts";
import type { PartContext, PartHandle } from "./part.ts";
import { toolsPart } from "./tools-part.ts";

const TENANT_A_ID = "ten_00000000-0000-7000-8000-000000000001";
const TENANT_B = "tenant_b";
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

async function must<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    return assert.fail(`expected the call to resolve: ${String(error)}`);
  }
}

const tempRoots: string[] = [];

interface Harness {
  readonly pool: TenantPool;
  readonly handles: ReadonlyMap<string, PartHandle>;
  readonly a: TenantContext;
  readonly b: TenantContext;
  seed(): Promise<void>;
  close(): Promise<void>;
}

async function startHarness(tenantB: boolean): Promise<Harness> {
  const root = mkdtempSync(path.join(os.tmpdir(), "e2e-models-repeat-"));
  tempRoots.push(root);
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
    mkdirSync(path.join(root, "database"), { recursive: true });
    const database = await must(() => databasePart.start(context("database", "database")));
    open.push(database);
    handles.set("database", database);
    await must(() => databasePart.seed?.(context("database", "database")) ?? Promise.resolve());
    const oidc = await must(() => oidcPart.start(context("oidc", "oidc")));
    open.push(oidc);
    handles.set("oidc", oidc);
    await must(() => oidcPart.seed?.(context("oidc", "oidc")) ?? Promise.resolve());

    pool = createPool(databaseApi(handles).ownerUrl, { max: 2, applicationName: "e2e-models-repeat" });
    const b: TenantContext = { tenantId: TENANT_B, reviewProfile: "solo" };
    if (tenantB) {
      await pool.query(
        `INSERT INTO ursitoare.tenant (tenant_id, name, review_profile)
         VALUES ($1, 'Tenant B', 'solo') ON CONFLICT (tenant_id) DO NOTHING`,
        [TENANT_B],
      );
      await must(() =>
        provisionTenantIdp(pool as TenantPool, b, {
          issuer: oidcApi(handles).fake.issuer,
          organization: "org-b",
        }),
      );
    }
    const a = await must(() => ensureDefaultTenant(pool as TenantPool, E2E_TENANT_NAME));
    assert.equal(a.tenantId, TENANT_A_ID);

    for (const [name, part] of [
      ["egress", egressPart],
      ["tools", toolsPart],
      ["llm", llmPart],
      ["models", modelsPart],
    ] as const) {
      const handle = await must(() => part.start(context(name, name)));
      open.push(handle);
      handles.set(name, handle);
    }
    return {
      pool: pool as TenantPool,
      handles,
      a,
      b,
      seed: () => must(() => modelsPart.seed?.(context("models", "models")) ?? Promise.resolve()),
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

after(() => {
  for (const dir of tempRoots) {
    rmSync(dir, { recursive: true, force: true });
  }
});

async function events(pool: TenantPool, ctx: TenantContext): Promise<{ type: string; actor: string }[]> {
  return withTenantTx(pool, ctx, async (tx) => {
    const result = await tx.query<{ event_type: string; actor: { id: string } }>(
      "SELECT event_type, actor FROM ursitoare.audit_event WHERE tenant_id = $1 ORDER BY seq",
      [ctx.tenantId],
    );
    return result.rows.map((row) => ({ type: row.event_type, actor: row.actor.id }));
  });
}

async function snapshot(h: Harness, ctxs: readonly TenantContext[]): Promise<unknown> {
  const rows = [];
  for (const ctx of ctxs) {
    rows.push([
      await listLlmProviders(h.pool, ctx),
      await listProviderCredentials(h.pool, ctx),
      await getModelAlias(h.pool, ctx, "haiku-fast"),
      await listProfiles(h.pool, ctx),
      await listAliasGrants(h.pool, ctx),
      await events(h.pool, ctx),
    ]);
  }
  return rows;
}

function keyVersions(h: Harness): number[] {
  return egressApi(h.handles)
    .fake.credentials()
    .map((entry) => entry.keyVersion)
    .sort();
}

test("C-0b195ba6 A second seed changes nothing", async () => {
  assert.equal(typeof modelsPart.seed, "function", "the models part has a seed");
  const h = await startHarness(true);
  try {
    await h.seed();
    const first = await snapshot(h, [h.a, h.b]);
    assert.deepEqual(await must(() => events(h.pool, h.a)), EVENTS.map((type) => ({ type, actor: "e2e-seed" })));
    assert.deepEqual(await must(() => events(h.pool, h.b)), EVENTS.map((type) => ({ type, actor: "e2e-seed" })));
    assert.deepEqual(keyVersions(h), [1, 1]);

    await h.seed();
    assert.deepEqual(await snapshot(h, [h.a, h.b]), first);
    assert.deepEqual(keyVersions(h), [1, 1]);
  } finally {
    await h.close();
  }
});

test("C-0b195ba6 A seed keeps a provider the tenant registered and writes the absent rows", async () => {
  assert.equal(typeof modelsPart.seed, "function", "the models part has a seed");
  const h = await startHarness(false);
  try {
    await must(() =>
      registerLlmProvider(
        h.pool,
        h.a,
        { id: "fake_llm", kind: "anthropic", origin: "https://llm.fake.test", region: "us" },
        { kind: "user", id: "u_carol" },
        { clock: systemClock },
      ),
    );
    await h.seed();

    const providers = await must(() => listLlmProviders(h.pool, h.a));
    assert.equal(providers.length, 1);
    const provider = providers[0];
    assert.ok(provider !== undefined);
    assert.equal(provider.region, "us");
    assert.equal(provider.registeredBy, "u_carol");
    assert.equal(provider.kind, "anthropic");
    assert.equal(provider.origin, "https://llm.fake.test");

    assert.equal((await must(() => listProviderCredentials(h.pool, h.a))).length, 1);
    const alias = await must(() => getModelAlias(h.pool, h.a, "haiku-fast"));
    assert.equal(alias?.currentVersion, 1);
    const profiles = await must(() => listProfiles(h.pool, h.a));
    assert.equal(profiles.length, 3);
    for (const profile of profiles) {
      assert.equal(profile.versions.length, 1);
      assert.equal(profile.aliases.length, 1);
    }
    assert.equal((await must(() => listAliasGrants(h.pool, h.a))).length, 1);

    assert.deepEqual(await must(() => events(h.pool, h.a)), [
      { type: "llm_provider.registered", actor: "u_carol" },
      ...EVENTS.slice(1).map((type) => ({ type, actor: "e2e-seed" })),
    ]);
    assert.deepEqual(keyVersions(h), [1]);
  } finally {
    await h.close();
  }
});
