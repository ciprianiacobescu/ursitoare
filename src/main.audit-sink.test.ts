import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createConnection } from "node:net";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import { listDefinedRoutes } from "./api/route.ts";
import type { DefinedRoute } from "./api/route.ts";
import { listAuditEvents, verifyChain } from "./audit/index.ts";
import type { AppConfig, DatabaseEndpoint } from "./config/index.ts";
import { Secret } from "./config/index.ts";
import type { EndpointLike } from "./db/index.ts";
import type { DurableRuntime } from "./durable/index.ts";
import { mintkeyTenantId } from "./gateway/index.ts";
import type { MainDeps, RunningServer } from "./main.ts";
import { main } from "./main.ts";
import type { LogDestination } from "./observability/index.ts";
import { bindSinkTokens } from "./tenancy/index.ts";
import { startFakeEgress } from "../test/support/fake-egress/index.ts";
import type { FakeEgress } from "../test/support/fake-egress/index.ts";
import { freePort, withTestDatabase } from "../test/support/pg.ts";
import { seedTwoTenants } from "../test/support/tenants.ts";

assert.equal(typeof main, "function");
assert.equal(typeof listDefinedRoutes, "function");
assert.equal(typeof bindSinkTokens, "function");
assert.equal(typeof startFakeEgress, "function");

const SILENT: LogDestination = { write(): void {} };
const INTERNAL_PATH = "/v1/internal/audit/emit";
const HEADER = "x-mintkey-service-token";
const UA = mintkeyTenantId("tenant_a");
const SERVICE_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SERVICE_ID = "22222222-2222-4222-8222-222222222222";

const EXPECTED_ROUTE = {
  method: "POST",
  url: INTERNAL_PATH,
  auth: { kind: "service_token" },
  action: "emit_audit",
  errors: ["AUTHZ_UNAVAILABLE", "FORBIDDEN", "UNAUTHENTICATED", "VALIDATION_FAILED"],
  listener: "internal",
};

interface KeptServers {
  public: FastifyInstance;
  internal: FastifyInstance;
}

interface RowRun {
  running: RunningServer | null;
  routes: DefinedRoute[];
  exits: number[];
}

function endpointOf(source: EndpointLike): DatabaseEndpoint {
  const revealed = source.password === null ? null : source.password.reveal();
  return { url: source.url, password: revealed === null ? null : new Secret(revealed) };
}

function appConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    role: "api",
    host: "127.0.0.1",
    port: 0,
    logLevel: "silent",
    publicBaseUrl: "http://127.0.0.1",
    webDist: null,
    shutdownDrainMs: 1000,
    engineKey: null,
    database: { app: null, owner: null },
    ...overrides,
  };
}

function connectionRefused(port: number): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const socket = createConnection({ host: "127.0.0.1", port });
    socket.once("connect", () => {
      socket.destroy();
      resolve(false);
    });
    socket.once("error", (error: NodeJS.ErrnoException) => {
      socket.destroy();
      resolve(error.code === "ECONNREFUSED");
    });
  });
}

function fakeDurable(): DurableRuntime {
  return {
    applicationVersion: "ursitoare-test",
    enqueue: async (): Promise<void> => undefined,
    status: async (): Promise<null> => null,
    cancel: async (): Promise<void> => undefined,
    shutdown: async (): Promise<void> => undefined,
  };
}

async function runRow(config: AppConfig): Promise<RowRun> {
  const records: DefinedRoute[][] = [];
  const exits: number[] = [];
  const deps: Partial<MainDeps> = {
    loadConfig: () => config,
    destination: SILENT,
    signals: new EventEmitter(),
    exit: (code: number): void => {
      exits.push(code);
    },
    launchDurable: async (): Promise<DurableRuntime> => fakeDurable(),
    inspectServers: (servers: KeptServers): void => {
      records.push(listDefinedRoutes(servers.internal));
    },
  };
  const running = await main(deps);
  return { running, routes: records[0] ?? [], exits };
}

function routeView(route: DefinedRoute): {
  method: string;
  url: string;
  auth: DefinedRoute["auth"];
  action: DefinedRoute["action"];
  errors: readonly string[];
  listener: DefinedRoute["listener"];
} {
  return {
    method: route.method,
    url: route.url,
    auth: route.auth,
    action: route.action,
    errors: [...route.errors],
    listener: route.listener,
  };
}

test("C-87ad9e96 roles configuration and the internal port", async () => {
  const db = await withTestDatabase();
  try {
    const database = {
      app: endpointOf(db.appEndpoint),
      owner: endpointOf(db.ownerEndpoint),
    };

    const r1Port = await freePort();
    const r1 = await runRow(
      appConfig({ role: "api", database, internalPort: r1Port, auditSink: { enabled: true } }),
    );
    const r1Routes = r1.routes;
    try {
      assert.deepEqual(r1.exits, [], "R1: startup did not fail");
      assert.ok(r1.running !== null, "R1: main resolves a running server");
      assert.deepEqual(
        r1.routes.map(routeView),
        [EXPECTED_ROUTE],
        "R1: inspectServers sees the emit route before the listener opens",
      );
      assert.equal(
        await connectionRefused(r1Port),
        false,
        "R1: the internal port accepts a connection",
      );
    } finally {
      await r1.running?.close().catch(() => undefined);
    }
    assert.equal(
      await connectionRefused(r1Port),
      true,
      "R1: the internal port refuses with ECONNREFUSED after close",
    );

    const unboundRows = [
      { label: "R2 sandbox", role: "sandbox" as const, sink: true },
      { label: "R3 worker", role: "worker" as const, sink: true },
      { label: "R4 api without the sink", role: "api" as const, sink: false },
    ];
    for (const row of unboundRows) {
      const port = await freePort();
      const config = appConfig({
        role: row.role,
        database,
        internalPort: port,
        ...(row.sink ? { auditSink: { enabled: true } } : {}),
      });
      const run = await runRow(config);
      try {
        assert.deepEqual(run.exits, [], `${row.label}: startup did not fail`);
        assert.ok(run.running !== null, `${row.label}: main resolves`);
        assert.deepEqual(run.routes, [], `${row.label}: the internal server has no route`);
        assert.equal(
          await connectionRefused(port),
          true,
          `${row.label}: the internal port stays unbound`,
        );
      } finally {
        await run.running?.close().catch(() => undefined);
      }
    }

    const r5Port = await freePort();
    const r5 = await runRow(
      appConfig({
        role: "api",
        database: { app: null, owner: null },
        internalPort: r5Port,
        auditSink: { enabled: true },
      }),
    );
    try {
      assert.deepEqual(r5.exits, [], "R5: startup did not fail");
      assert.ok(r5.running !== null, "R5: main resolves without a database");
      assert.deepEqual(r5.routes, [], "R5: the internal server has no route");
      assert.equal(
        await connectionRefused(r5Port),
        true,
        "R5: the internal port stays unbound",
      );
    } finally {
      await r5.running?.close().catch(() => undefined);
    }

    const r6Port = r1Port;
    const r6 = await runRow(
      appConfig({ role: "api", database, internalPort: r6Port, auditSink: { enabled: true } }),
    );
    try {
      assert.deepEqual(r6.exits, [], "R6: a second main in the process starts");
      assert.ok(r6.running !== null, "R6: main resolves a running server");
      assert.deepEqual(
        r6.routes.map(routeView),
        r1Routes.map(routeView),
        "R6: the second run records the route list of R1",
      );
      assert.equal(
        await connectionRefused(r6Port),
        false,
        "R6: the internal port accepts a connection",
      );
    } finally {
      await r6.running?.close().catch(() => undefined);
    }
    assert.equal(
      await connectionRefused(r6Port),
      true,
      "R6: the internal port refuses with ECONNREFUSED after close",
    );
  } finally {
    await db.close();
  }
});

test("C-e5f9dd64 events from the fake reach the engine before it answers", async () => {
  const db = await withTestDatabase();
  let fake: FakeEgress | null = null;
  let running: RunningServer | null = null;
  try {
    const { a } = await seedTwoTenants(db);
    const database = {
      app: endpointOf(db.appEndpoint),
      owner: endpointOf(db.ownerEndpoint),
    };
    const internalPort = await freePort();
    fake = await startFakeEgress({ auditSink: `http://127.0.0.1:${internalPort}` });
    await bindSinkTokens(db.ownerPool, a, {
      broker: fake.brokerServiceToken,
      proxy: fake.proxyServiceToken,
    });

    const run = await runRow(
      appConfig({ role: "api", database, internalPort, auditSink: { enabled: true } }),
    );
    running = run.running;
    assert.deepEqual(run.exits, [], "startup did not fail");
    assert.ok(running !== null, "main resolves a running server");

    const issued = await fetch(`${fake.brokerUrl}/v1/issue`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        [HEADER]: fake.brokerServiceToken,
      },
      body: JSON.stringify({
        agent_id: "ursitoare-engine",
        service_id: SERVICE_ID,
        tenant_id: UA,
        scope: "call",
      }),
    });
    assert.equal(issued.status, 200, "the fake broker issues the token");
    const issuedBody = (await issued.json()) as { token?: unknown };
    const token = issuedBody.token;
    assert.equal(typeof token, "string", "the issue answer carries a token");

    const afterIssue = await listAuditEvents(db.appPool, a, { order: "asc", limit: 100 });
    assert.equal(afterIssue.length, 1, "the issue is in the chain before it answers");
    const issuedRow = afterIssue[0];
    assert.ok(issuedRow !== undefined, "the chain holds the token.issued row");
    assert.equal(issuedRow.eventType, "token.issued", "the event type is the wire type");
    assert.equal(issuedRow.origin, "mintkey", "the row keeps the mintkey origin");
    assert.deepEqual(
      issuedRow.actor,
      { kind: "service", id: "ursitoare-engine" },
      "the broker event carries the wire actor",
    );
    assert.deepEqual(
      Object.keys(issuedRow.payload).sort(),
      ["agent_id", "emitter", "exp_ts", "jti", "mintkey_actor_type", "scope"],
      "the token.issued payload carries the wire keys and the emitter",
    );
    assert.equal(issuedRow.payload["agent_id"], "ursitoare-engine", "the agent id is kept");
    assert.equal(issuedRow.payload["emitter"], "broker", "the broker emitter wins");
    assert.equal(issuedRow.payload["mintkey_actor_type"], "agent", "the wire actor type is kept");
    assert.equal(
      issuedRow.mk?.jti,
      issuedRow.payload["jti"],
      "mk.jti is the payload jti",
    );

    const proxied = await fetch(`${fake.proxyUrl}/${OTHER_SERVICE_ID}/x`, {
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(proxied.status, 403, "the proxy refuses the wrong audience");
    assert.deepEqual(await proxied.json(), { error: "scope mismatch" }, "the proxy refusal body");

    const rows = await listAuditEvents(db.appPool, a, { order: "asc", limit: 100 });
    assert.equal(rows.length, 2, "the proxy event is appended beside the issue");
    const mismatch = rows[1];
    assert.ok(mismatch !== undefined, "the chain holds the proxy event");
    assert.equal(
      mismatch.eventType,
      "proxy.aud_mismatch_rejected",
      "the proxy event type is the wire type",
    );
    assert.equal(mismatch.origin, "mintkey", "the proxy row keeps the mintkey origin");
    assert.deepEqual(
      Object.keys(mismatch.payload).sort(),
      ["aud", "emitter", "jti", "mintkey_actor_type", "mode", "url_service_id"],
      "the proxy payload carries the wire keys and the emitter",
    );
    assert.equal(mismatch.payload["aud"], SERVICE_ID, "the payload keeps the token audience");
    assert.equal(mismatch.payload["emitter"], "proxy", "the proxy emitter wins");
    assert.equal(mismatch.payload["mintkey_actor_type"], "agent", "the wire actor type is kept");
    assert.equal(mismatch.payload["mode"], "strict", "the payload keeps the mode");
    assert.equal(
      mismatch.payload["url_service_id"],
      OTHER_SERVICE_ID,
      "the payload keeps the addressed service",
    );
    assert.equal(mismatch.mk?.jti, mismatch.payload["jti"], "mk.jti is the payload jti");

    const report = await verifyChain(db.appPool, a);
    assert.deepEqual(report, { ok: true, checked: 2 }, "the two rows form a chain");

    assert.deepEqual(
      fake.events().map((event) => [event.emitter, event.event_type]),
      [
        ["broker", "token.issued"],
        ["proxy", "proxy.aud_mismatch_rejected"],
      ],
      "the fake records the two events it delivered",
    );
  } finally {
    await running?.close().catch(() => undefined);
    await fake?.close().catch(() => undefined);
    await db.close();
  }
});
