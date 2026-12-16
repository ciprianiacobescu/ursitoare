import assert from "node:assert/strict";
import { join } from "node:path";
import { after, before, test } from "node:test";

import type pg from "pg";

import { listAuditEvents } from "../../audit/index.ts";
import type { AuditEventRecord } from "../../audit/index.ts";
import { Secret } from "../../config/index.ts";
import { systemClock, systemIds } from "../../core/index.ts";
import { createPool } from "../../db/index.ts";
import { createVaultWriter, mintkeyTenantId } from "../../gateway/index.ts";
import { createLogger } from "../../observability/index.ts";
import { addContextVersionTx, registerContextSourceTx } from "../../registry/index.ts";
import { createRunStore } from "../../runs/index.ts";
import { withTenantTx } from "../../tenancy/index.ts";
import type { TenantContext } from "../../tenancy/index.ts";
import { startCrashCluster } from "../../../test/support/crash/cluster.ts";
import { spawnEngine, type EngineProcess } from "../../../test/support/crash/engine.ts";
import { start as contextScenarioStart } from "../../../test/support/crash/context-scenario.ts";
import { E2E_TENANT_NAME } from "../../../test/support/e2e-stack/database-part.ts";
import { discoverParts } from "../../../test/support/e2e-stack/discover.ts";
import { startFakeEgress } from "../../../test/support/fake-egress/index.ts";
import type { FakeEgress } from "../../../test/support/fake-egress/index.ts";
import { startFakeLlm } from "../../../test/support/fake-llm/index.ts";
import type { FakeLlm } from "../../../test/support/fake-llm/index.ts";
import { waitForRun } from "../../../test/support/run-wait.ts";

assert.equal(typeof startCrashCluster, "function");
assert.equal(typeof spawnEngine, "function");
assert.equal(typeof contextScenarioStart, "function");

const SCENARIO = join(import.meta.dirname, "../../../test/support/crash/context-scenario.ts");
const DEADLINE_MS = 20_000;
const POLL_MS = 25;
const S1 = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e11";
const URI_LIMITS = "resource://policies/ap-limits";
const URI_REGION = "resource://policies/ap-region";
const CAROL = { kind: "user" as const, id: "u_carol" };

interface TenantRow {
  tenant_id: string;
  review_profile: string;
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

async function readContextRows(
  ownerPool: pg.Pool,
  tenant: TenantContext,
  runId: string,
): Promise<number> {
  return withTenantTx(ownerPool, tenant, async (tx) => {
    const { rows } = await tx.query<{ n: string }>(
      `SELECT count(*)::text AS n
         FROM ursitoare.policy_decision
        WHERE tenant_id = $1 AND run_id = $2 AND action = 'read_context'`,
      [tenant.tenantId, runId],
    );
    return Number(rows[0]?.n ?? "-1");
  });
}

async function assembledEvents(
  appPool: pg.Pool,
  tenant: TenantContext,
  runId: string,
): Promise<AuditEventRecord[]> {
  return listAuditEvents(appPool, tenant, {
    filter: { eventType: "context.assembled", targetId: runId },
    order: "asc",
    limit: 50,
  });
}

function versionsOf(event: AuditEventRecord | undefined): number[] {
  const entries = event?.payload["entries"] as { version: number }[] | undefined;
  return (entries ?? []).map((entry) => entry.version);
}

const started = await startCrashCluster(await discoverParts());

let limitsSourceId = "";

before(async () => {
  const ownerPool = createPool(started.cluster.ownerUrl, { max: 1 });
  const appPool = createPool(started.cluster.appEndpoint, { max: 2 });
  try {
    const tenant = await readTenant(ownerPool);
    limitsSourceId = await registerFacts(appPool, tenant);
  } finally {
    await ownerPool.end().catch(() => undefined);
    await appPool.end().catch(() => undefined);
  }
});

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
      json: { limit: "7500" },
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

async function registerFacts(appPool: pg.Pool, tenant: TenantContext): Promise<string> {
  const limits = await withTenantTx(appPool, tenant, (tx) =>
    registerContextSourceTx(
      tx,
      tenant,
      {
        uri: URI_LIMITS,
        title: "AP approval limits",
        ownerTeam: "finance",
        dataClass: "private",
        text: "AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.",
      },
      CAROL,
      { clock: systemClock, ids: systemIds },
    ),
  );
  await withTenantTx(appPool, tenant, (tx) =>
    registerContextSourceTx(
      tx,
      tenant,
      {
        uri: URI_REGION,
        title: "AP regions",
        ownerTeam: "finance",
        dataClass: "private",
        text: "AP-REGION-EU: Invoices from EU vendors are paid in EUR within 30 days.",
      },
      CAROL,
      { clock: systemClock, ids: systemIds },
    ),
  );
  return limits.id;
}

test("C-280f29fc killed inside the context step it runs again with at-least-once records", async () => {
  const cluster = started.cluster;
  const ownerPool = createPool(cluster.ownerUrl, { max: 1 });
  const appPool = createPool(cluster.appEndpoint, { max: 2 });
  let proc: EngineProcess | undefined;
  let services: Services | undefined;
  try {
    const tenant = await readTenant(ownerPool);
    services = await startServices(tenant);
    const { fake, egress } = services;
    const runId = "r_ctx_c2";

    proc = await spawnEngine({
      cluster,
      scenario: SCENARIO,
      faultPoints: ["after:ex:context"],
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
      (error: unknown) => assert.fail(`the context scenario starts: ${String(error)}`),
    );
    const engine = proc;

    await waitFor(() => engine.deaths === 1, "the after:ex:context child dies exactly once");
    assert.equal(fake.calls().length, 0);
    assert.equal(await readContextRows(ownerPool, tenant, runId), 2);
    assert.equal((await assembledEvents(appPool, tenant, runId)).length, 1);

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
    assert.equal(calls.length, 1);
    const system = calls[0]?.system ?? "";
    assert.ok(system.includes("[resource://policies/ap-limits@1]\nAP-LIMIT-7500"));
    assert.ok(system.includes("[resource://policies/ap-region@1]\nAP-REGION-EU"));
    assert.equal(await readContextRows(ownerPool, tenant, runId), 4);
    const events = await assembledEvents(appPool, tenant, runId);
    assert.equal(events.length, 2);
    assert.deepEqual(events[1]?.payload, events[0]?.payload);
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

// A15 must stay last because it moves the head of URI_LIMITS.
test("C-0b195e80 killed after the context step the recorded versions are rendered", async () => {
  const cluster = started.cluster;
  const ownerPool = createPool(cluster.ownerUrl, { max: 1 });
  const appPool = createPool(cluster.appEndpoint, { max: 2 });
  let proc: EngineProcess | undefined;
  let services: Services | undefined;
  try {
    const tenant = await readTenant(ownerPool);
    services = await startServices(tenant);
    const { fake, egress } = services;
    const runId = "r_ctx_c1";

    proc = await spawnEngine({
      cluster,
      scenario: SCENARIO,
      faultPoints: ["before:ex:llm:1"],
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
      (error: unknown) => assert.fail(`the context scenario starts: ${String(error)}`),
    );
    const engine = proc;

    await waitFor(() => engine.deaths === 1, "the before:ex:llm:1 child dies exactly once");
    assert.equal(fake.calls().length, 0, "the provider saw no call at the death");
    assert.equal(await readContextRows(ownerPool, tenant, runId), 2);
    assert.equal((await assembledEvents(appPool, tenant, runId)).length, 1);

    await withTenantTx(appPool, tenant, (tx) =>
      addContextVersionTx(
        tx,
        tenant,
        { sourceId: limitsSourceId, text: "AP-LIMIT-9000: Invoices up to 9000 EUR are auto-approved." },
        CAROL,
        { clock: systemClock },
      ),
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
    assert.equal(calls.length, 1);
    const system = calls[0]?.system ?? "";
    assert.ok(system.includes("[resource://policies/ap-limits@1]\nAP-LIMIT-7500"));
    assert.ok(system.includes("[resource://policies/ap-region@1]\nAP-REGION-EU"));
    assert.ok(!system.includes("AP-LIMIT-9000"));
    assert.equal(await readContextRows(ownerPool, tenant, runId), 2);
    const events = await assembledEvents(appPool, tenant, runId);
    assert.equal(events.length, 1);
    assert.deepEqual(versionsOf(events[0]), [1, 1]);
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
