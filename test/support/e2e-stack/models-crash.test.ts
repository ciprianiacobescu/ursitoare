import assert from "node:assert/strict";
import { test } from "node:test";

import { createPool } from "../../../src/db/pool.ts";
import { listProviderCredentials } from "../../../src/credentials/store.ts";
import { getModelAlias } from "../../../src/llm/model-store.ts";
import { listProfiles } from "../../../src/llm/profile-store.ts";
import { getLlmProvider } from "../../../src/llm/providers.ts";
import { listAliasGrants } from "../../../src/llm/alias-grants.ts";
import { ensureDefaultTenant } from "../../../src/tenancy/bootstrap.ts";

import { withDedicatedCluster } from "../crash/cluster.ts";
import { E2E_TENANT_NAME } from "./database-part.ts";
import { modelsPart } from "./models-part.ts";

const KEY_A = "ac48eded-13ac-8beb-ba80-03bb2a146c4d";
const TENANT_A_ID = "ten_00000000-0000-7000-8000-000000000001";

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

test("C-03bfa7a5 The crash cluster seeds the part", async () => {
  assert.equal(typeof modelsPart.seed, "function", "the models part has a seed");
  await must(() =>
    withDedicatedCluster(async (cluster) => {
      const pool = createPool(cluster.ownerUrl, { max: 1, applicationName: "e2e-models-crash" });
      try {
        const a = await must(() => ensureDefaultTenant(pool, E2E_TENANT_NAME));
        assert.equal(a.tenantId, TENANT_A_ID);

        const provider = await must(() => getLlmProvider(pool, a, "fake_llm"));
        assert.ok(provider !== null, "the crash cluster seeds fake_llm");
        assert.equal(provider.id, "fake_llm");
        assert.equal(provider.region, "eu");

        const credentials = await must(() => listProviderCredentials(pool, a));
        assert.equal(credentials.length, 1);
        const credential = credentials[0];
        assert.ok(credential !== undefined);
        assert.equal(credential.serviceId, KEY_A);
        assert.equal(credential.keyVersion, 1);
        assert.equal(credential.provisionedBy, "e2e-seed");

        const alias = await must(() => getModelAlias(pool, a, "haiku-fast"));
        assert.ok(alias !== null, "the crash cluster seeds haiku-fast");
        assert.equal(alias.currentVersion, 1);

        const profiles = await must(() => listProfiles(pool, a));
        assert.deepEqual(
          profiles.map((profile) => profile.name),
          ["careful", "default", "fast"],
        );

        const grants = await must(() => listAliasGrants(pool, a));
        assert.equal(grants.length, 1);
        const grant = grants[0];
        assert.ok(grant !== undefined);
        assert.equal(grant.state, "active");
        assert.equal(grant.modelAlias, "haiku-fast");
      } finally {
        await pool.end().catch(() => undefined);
      }
    }),
  );
});
