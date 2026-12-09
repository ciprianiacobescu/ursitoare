import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { listProviderCredentials } from "../../../src/credentials/store.ts";
import { createPool } from "../../../src/db/pool.ts";
import { provisionTenantIdp } from "../../../src/identity/tenant-idp.ts";
import { listAliasGrants } from "../../../src/llm/alias-grants.ts";
import { getModelAlias } from "../../../src/llm/model-store.ts";
import { listProfiles } from "../../../src/llm/profile-store.ts";
import { listLlmProviders } from "../../../src/llm/providers.ts";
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

const KEY_A = "ac48eded-13ac-8beb-ba80-03bb2a146c4d";
const TENANT_B = "tenant_b";
const TENANT_C = "tenant_c";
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

after(() => {
  for (const dir of tempRoots) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function tempRoot(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "e2e-models-reset-"));
  tempRoots.push(dir);
  return dir;
}

interface Harness {
  readonly pool: ReturnType<typeof createPool>;
  readonly handles: ReadonlyMap<string, PartHandle>;
  readonly a: TenantContext;
  context(name: string, leaf: string): PartContext;
  seed(): Promise<Outcome<void>>;
  close(): Promise<void>;
}

async function startHarness(tenantB: boolean): Promise<Harness> {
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
      applicationName: "e2e-models-reset",
    });
    if (tenantB) {
      await pool.query(
        `INSERT INTO ursitoare.tenant (tenant_id, name, review_profile)
         VALUES ($1, 'Tenant B', 'solo'), ($2, 'Tenant C', 'solo')
         ON CONFLICT (tenant_id) DO NOTHING`,
        [TENANT_B, TENANT_C],
      );
      await must(() =>
        provisionTenantIdp(pool as TenantPool, { tenantId: TENANT_B, reviewProfile: "solo" }, {
          issuer: oidcApi(handles).fake.issuer,
          organization: "org-b",
        }),
      );
    }
    const a = await must(() => ensureDefaultTenant(pool as TenantPool, E2E_TENANT_NAME));
    assert.equal(a.tenantId, "ten_00000000-0000-7000-8000-000000000001");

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

    const close = async (): Promise<void> => {
      for (const handle of [...open].reverse()) {
        await handle.close().catch(() => undefined);
      }
      await pool?.end().catch(() => undefined);
    };
    return {
      pool,
      handles,
      a,
      context,
      seed: () => settle(() => modelsPart.seed?.(context("models", "models")) ?? Promise.resolve()),
      close,
    };
  } catch (error) {
    for (const handle of [...open].reverse()) {
      await handle.close().catch(() => undefined);
    }
    await pool?.end().catch(() => undefined);
    throw error;
  }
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

test("C-d3e3d205 A seed after a database reset keeps the service id and takes the next key version", async () => {
  assert.equal(typeof modelsPart.seed, "function", "the models part has a seed");
  const h = await must(() => startHarness(true));
  try {
    seeded(await h.seed());
    const firstGrants = await must(() => listAliasGrants(h.pool, h.a));
    const firstGrant = firstGrants[0];
    assert.ok(firstGrant !== undefined, "the first seed stores a grant");
    const firstGrantId = firstGrant.id;

    await must(
      () => databasePart.seed?.(h.context("database", "database")) ?? Promise.resolve(),
    );
    await must(() => oidcPart.seed?.(h.context("oidc", "oidc")) ?? Promise.resolve());
    seeded(await h.seed());

    const credentials = await must(() => listProviderCredentials(h.pool, h.a));
    assert.equal(credentials.length, 1);
    const credential = credentials[0];
    assert.ok(credential !== undefined);
    assert.equal(credential.serviceId, KEY_A);
    assert.equal(credential.keyVersion, 2);

    const stored = egressApi(h.handles).fake.credentials().find((entry) => entry.serviceId === KEY_A);
    assert.ok(stored !== undefined, "the vault holds the service after the reset");
    assert.equal(stored.keyVersion, 2);

    const grants = await must(() => listAliasGrants(h.pool, h.a));
    assert.equal(grants.length, 1);
    const grant = grants[0];
    assert.ok(grant !== undefined);
    assert.match(grant.id, /^alias_grant_[0-9a-f]{12}$/);
    assert.notEqual(grant.id, firstGrantId, "the new grant has a new id");

    const bProviders = await must(() =>
      listLlmProviders(h.pool, { tenantId: TENANT_B, reviewProfile: "solo" }),
    );
    assert.deepEqual(bProviders, [], "tenant B is no longer routed after the reset");
  } finally {
    await h.close();
  }
});

test("C-f62581d2 A failure at the last write leaves the tenant with no row and no event and a retry seeds it", async () => {
  assert.equal(typeof modelsPart.seed, "function", "the models part has a seed");
  const h = await must(() => startHarness(false));
  try {
    await must(() =>
      h.pool.query(
        `CREATE FUNCTION ursitoare.seed_probe_fail() RETURNS trigger LANGUAGE plpgsql AS $$
         BEGIN RAISE EXCEPTION 'seed probe'; END $$`,
      ),
    );
    await must(() =>
      h.pool.query(
        `CREATE TRIGGER seed_probe BEFORE INSERT ON ursitoare.llm_alias_grant
         FOR EACH ROW EXECUTE FUNCTION ursitoare.seed_probe_fail()`,
      ),
    );

    await assert.rejects(
      modelsPart.seed?.(h.context("models", "models")) ?? Promise.resolve(),
      (error: unknown) => {
        assert.ok(error instanceof Error, `an Error is thrown, got ${String(error)}`);
        assert.match(error.message, /seed probe/);
        return true;
      },
    );

    assert.deepEqual(await must(() => listLlmProviders(h.pool, h.a)), []);
    assert.deepEqual(await must(() => listProviderCredentials(h.pool, h.a)), []);
    assert.equal(await must(() => getModelAlias(h.pool, h.a, "haiku-fast")), null);
    assert.deepEqual(await must(() => listProfiles(h.pool, h.a)), []);
    assert.deepEqual(await must(() => listAliasGrants(h.pool, h.a)), []);
    assert.deepEqual(await must(() => eventTypes(h.pool, h.a)), []);
    const failedStored = egressApi(h.handles)
      .fake.credentials()
      .find((entry) => entry.serviceId === KEY_A);
    assert.ok(failedStored !== undefined, "the vault keeps the put from the failed attempt");
    assert.equal(failedStored.keyVersion, 1);

    await must(() => h.pool.query("DROP TRIGGER seed_probe ON ursitoare.llm_alias_grant"));
    seeded(await h.seed());

    assert.equal((await must(() => listLlmProviders(h.pool, h.a))).length, 1);
    const credentials = await must(() => listProviderCredentials(h.pool, h.a));
    assert.equal(credentials.length, 1);
    assert.equal(credentials[0]?.serviceId, KEY_A);
    assert.equal(credentials[0]?.keyVersion, 2);
    assert.equal((await must(() => getModelAlias(h.pool, h.a, "haiku-fast")))?.currentVersion, 1);
    assert.deepEqual(
      (await must(() => listProfiles(h.pool, h.a))).map((profile) => profile.name),
      ["careful", "default", "fast"],
    );
    assert.equal((await must(() => listAliasGrants(h.pool, h.a))).length, 1);
    assert.deepEqual(await must(() => eventTypes(h.pool, h.a)), [...EVENTS]);
    const stored = egressApi(h.handles).fake.credentials().find((entry) => entry.serviceId === KEY_A);
    assert.ok(stored !== undefined);
    assert.equal(stored.keyVersion, 2);
  } finally {
    await h.close();
  }
});
