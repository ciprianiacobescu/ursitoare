import assert from "node:assert/strict";
import { join } from "node:path";
import { after, test } from "node:test";

import type pg from "pg";

import { Secret } from "../../config/index.ts";
import { createPool } from "../../db/index.ts";
import { createVaultWriter, mintkeyTenantId } from "../../gateway/index.ts";
import { createLogger } from "../../observability/index.ts";
import { createRunStore } from "../../runs/index.ts";
import { withTenantTx } from "../../tenancy/index.ts";
import type { TenantContext } from "../../tenancy/index.ts";
import { startCrashCluster } from "../../../test/support/crash/cluster.ts";
import { spawnEngine, type EngineProcess } from "../../../test/support/crash/engine.ts";
import { start as llmScenarioStart } from "../../../test/support/crash/llm-scenario.ts";
import { E2E_TENANT_NAME } from "../../../test/support/e2e-stack/database-part.ts";
import { discoverParts } from "../../../test/support/e2e-stack/discover.ts";
import { startFakeEgress } from "../../../test/support/fake-egress/index.ts";
import type { FakeEgress } from "../../../test/support/fake-egress/index.ts";
import { startFakeLlm } from "../../../test/support/fake-llm/index.ts";
import type { FakeLlm } from "../../../test/support/fake-llm/index.ts";
import { waitForRun } from "../../../test/support/run-wait.ts";

assert.equal(typeof startCrashCluster, "function");
assert.equal(typeof spawnEngine, "function");
assert.equal(typeof llmScenarioStart, "function");

const SCENARIO = join(import.meta.dirname, "../../../test/support/crash/llm-scenario.ts");
const DEADLINE_MS = 20_000;
const POLL_MS = 25;
const S1 = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e11";

interface TenantRow {
  tenant_id: string;
  review_profile: string;
}

interface CallRow {
  call_id: string;
  state: string;
  reissue_count: number;
  attempts: { outcome: string; requestDigest: string }[];
}

function delay(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function waitFor(predicate: () => boolean, message: string): Promise<void> {
  const deadline = Date.now() + DEADLINE_MS;
  while (Date.now() < deadline) {
    if (predicate()) {
      return;
    }
    await delay(POLL_MS);
  }
  assert.equal(predicate(), true, message);
}

async function readTenant(ownerPool: pg.Pool): Promise<TenantContext> {
  const { rows } = await ownerPool.query<TenantRow>(
    "SELECT tenant_id, review_profile FROM ursitoare.tenant WHERE name = $1",
    [E2E_TENANT_NAME],
  );
  const row = rows[0];
  assert.ok(row !== undefined, "the cluster seeds the default tenant");
  return {
    tenantId: row.tenant_id,
    reviewProfile: row.review_profile as TenantContext["reviewProfile"],
  };
}

async function callRows(
  ownerPool: pg.Pool,
  tenant: TenantContext,
  runId: string,
): Promise<CallRow[]> {
  return withTenantTx(ownerPool, tenant, async (tx) => {
    const { rows } = await tx.query<CallRow>(
      `SELECT call_id, state, reissue_count, attempts
         FROM ursitoare.llm_call
        WHERE tenant_id = $1 AND run_id = $2
        ORDER BY call_id`,
      [tenant.tenantId, runId],
    );
    return rows;
  });
}

async function allowRows(
  ownerPool: pg.Pool,
  tenant: TenantContext,
  runId: string,
): Promise<number> {
  return withTenantTx(ownerPool, tenant, async (tx) => {
    const { rows } = await tx.query<{ n: string }>(
      `SELECT count(*)::text AS n
         FROM ursitoare.policy_decision
        WHERE tenant_id = $1 AND run_id = $2 AND decision = 'allow'`,
      [tenant.tenantId, runId],
    );
    return Number(rows[0]?.n ?? "-1");
  });
}

const started = await startCrashCluster(await discoverParts());

after(async () => {
  await started.close();
});

interface Services {
  fake: FakeLlm;
  egress: FakeEgress;
}

async function startServices(tenant: TenantContext): Promise<Services> {
  const fake = await startFakeLlm({
    fallback: {
      json: { vendor: "Acme" },
      usage: { input: 11, output: 18 },
      model: "haiku-2026-12-01-b",
    },
  });
  const egress = await startFakeEgress({ now: () => new Date() });
  egress.addUpstream("llm.fake.test", fake.origin);
  const writer = createVaultWriter(
    {
      url: egress.vaultUrl,
      identity: egress.vaultAdmin.identity,
      token: new Secret(egress.vaultAdmin.token),
    },
    { logger: createLogger({ level: "silent", destination: { write(_line: string): void {} } }) },
  );
  await writer.putCredential({
    tenantId: mintkeyTenantId(tenant.tenantId),
    serviceId: S1,
    authScheme: "API_KEY_HEADER",
    value: new TextEncoder().encode("kv-" + "anthropic-" + "7c" + "1d"),
    headerName: "x-api-key",
    callerActorId: "u_carol",
    targetUrl: "https://llm.fake.test",
  });
  return { fake, egress };
}

test("C-f2b383bf killed after the answer the call is reused on restart", async () => {
  const cluster = started.cluster;
  const ownerPool = createPool(cluster.ownerUrl, { max: 1 });
  const appPool = createPool(cluster.appEndpoint, { max: 2 });
  let proc: EngineProcess | undefined;
  let services: Services | undefined;
  try {
    const tenant = await readTenant(ownerPool);
    services = await startServices(tenant);
    const { fake, egress } = services;
    const runId = "r_llm_c1";
    const callId = `${runId}:ex:0:0:1:0`;

    proc = await spawnEngine({
      cluster,
      scenario: SCENARIO,
      faultPoints: ["after:ex:llm:1"],
      args: {
        brokerUrl: egress.brokerUrl,
        proxyUrl: egress.proxyUrl,
        brokerToken: egress.brokerServiceToken,
        tenantId: tenant.tenantId,
        reviewProfile: tenant.reviewProfile,
        runId,
      },
    }).then(
      (engine) => engine,
      (error: unknown) => assert.fail(`the llm scenario starts: ${String(error)}`),
    );
    const engine = proc;

    await waitFor(() => engine.deaths === 1, "the after:ex:llm:1 child dies exactly once");
    assert.equal(fake.calls().length, 1, "the provider saw one call at the death");
    const atDeath = await callRows(ownerPool, tenant, runId);
    assert.deepEqual(
      atDeath.map((row) => [row.call_id, row.state]),
      [[callId, "received"]],
    );

    await engine.restart();
    const run = await waitForRun(
      createRunStore(appPool),
      tenant,
      runId,
      ["completed", "failed"],
      DEADLINE_MS,
    );
    assert.equal(run.state, "completed", `the restarted run completed: ${JSON.stringify(run.error)}`);
    assert.equal(fake.calls().length, 1, "the reuse sent nothing");

    const rows = await callRows(ownerPool, tenant, runId);
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.call_id, callId);
    assert.equal(rows[0]?.state, "received");
    assert.equal(rows[0]?.reissue_count, 0);
    assert.equal(rows[0]?.attempts.length, 1);
    assert.equal(await allowRows(ownerPool, tenant, runId), 2);
  } finally {
    if (proc !== undefined) {
      await proc.stop().catch(() => undefined);
    }
    await services?.egress.close().catch(() => undefined);
    await services?.fake.close().catch(() => undefined);
    await ownerPool.end().catch(() => undefined);
    await appPool.end().catch(() => undefined);
  }
});

test("C-91804536 killed after the send the call is issued again with both attempts kept", async () => {
  const cluster = started.cluster;
  const ownerPool = createPool(cluster.ownerUrl, { max: 1 });
  const appPool = createPool(cluster.appEndpoint, { max: 2 });
  let proc: EngineProcess | undefined;
  let services: Services | undefined;
  try {
    const tenant = await readTenant(ownerPool);
    services = await startServices(tenant);
    const { fake, egress } = services;
    const runId = "r_llm_c2";
    const callId = `${runId}:ex:0:0:1:0`;

    proc = await spawnEngine({
      cluster,
      scenario: SCENARIO,
      faultPoints: ["after:llm.send"],
      args: {
        brokerUrl: egress.brokerUrl,
        proxyUrl: egress.proxyUrl,
        brokerToken: egress.brokerServiceToken,
        tenantId: tenant.tenantId,
        reviewProfile: tenant.reviewProfile,
        runId,
      },
    }).then(
      (engine) => engine,
      (error: unknown) => assert.fail(`the llm scenario starts: ${String(error)}`),
    );
    const engine = proc;

    await waitFor(() => engine.deaths === 1, "the after:llm.send child dies exactly once");
    assert.equal(fake.calls().length, 1, "the provider saw one call at the death");
    const atDeath = await callRows(ownerPool, tenant, runId);
    assert.equal(atDeath.length, 1);
    assert.equal(atDeath[0]?.call_id, callId);
    assert.equal(atDeath[0]?.state, "sent");
    assert.deepEqual(
      atDeath[0]?.attempts.map((attempt) => attempt.outcome),
      ["pending"],
    );

    await engine.restart();
    const run = await waitForRun(
      createRunStore(appPool),
      tenant,
      runId,
      ["completed", "failed"],
      DEADLINE_MS,
    );
    assert.equal(run.state, "completed", `the restarted run completed: ${JSON.stringify(run.error)}`);

    const calls = fake.calls();
    assert.equal(calls.length, 2, "the provider saw the request twice");
    assert.deepEqual(
      calls.map((call) => call.callHeader),
      [callId, callId],
    );
    const digest = calls[0]?.bodySha256;
    assert.equal(calls[1]?.bodySha256, digest, "both requests carry equal bytes");

    const rows = await callRows(ownerPool, tenant, runId);
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.state, "received");
    assert.equal(rows[0]?.reissue_count, 1);
    assert.deepEqual(
      rows[0]?.attempts.map((attempt) => [attempt.outcome, attempt.requestDigest]),
      [
        ["pending", digest],
        ["received", digest],
      ],
    );
    assert.equal(await allowRows(ownerPool, tenant, runId), 2);
  } finally {
    if (proc !== undefined) {
      await proc.stop().catch(() => undefined);
    }
    await services?.egress.close().catch(() => undefined);
    await services?.fake.close().catch(() => undefined);
    await ownerPool.end().catch(() => undefined);
    await appPool.end().catch(() => undefined);
  }
});
