import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { listAuditEvents } from "../../../src/audit/index.ts";
import { createPool } from "../../../src/db/index.ts";
import { mintkeyTenantId } from "../../../src/gateway/index.ts";
import { ensureDefaultTenant } from "../../../src/tenancy/index.ts";

import type { FakeEgress } from "../fake-egress/index.ts";
import { E2E_TENANT_NAME, databaseApi, databasePart } from "./database-part.ts";
import { PARTS_DIR, discoverParts } from "./discover.ts";
import { durablePart } from "./durable-part.ts";
import { egressApi, egressPart } from "./egress-part.ts";
import { internalApi, internalPart } from "./internal-part.ts";
import { oidcPart } from "./oidc-part.ts";
import { E2eStackError } from "./part.ts";
import type { E2eStackPart, PartContext, PartHandle } from "./part.ts";
import type { E2eStack } from "./stack.ts";
import { startE2eStack } from "./stack.ts";

const HEADER = "x-mintkey-service-token";
const EMIT_PATH = "/v1/internal/audit/emit";
const SERVICE_ID = "11111111-1111-4111-8111-111111111111";
const RESERVED_PORTS = new Set([39080, 39081]);
const ROUTE_KINDS = ["idp", "mintkey_sink_broker", "mintkey_sink_proxy"];

const tempRoots: string[] = [];

after(() => {
  for (const dir of tempRoots) {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // The stack removes its own directory.
    }
  }
});

function tempRoot(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "e2e-internal-part-"));
  tempRoots.push(dir);
  return dir;
}

async function must<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    assert.fail(`expected the call to resolve: ${String(error)}`);
  }
}

function contextFor(
  name: string,
  dataDir: string,
  handles: ReadonlyMap<string, PartHandle>,
): PartContext {
  return {
    name,
    dataDir,
    engineOrigin: "http://127.0.0.1:39080",
    controlOrigin: "http://127.0.0.1:39081",
    env: {},
    handles,
  };
}

interface Reply {
  status: number;
  body: unknown;
}

async function emit(origin: string, token: string | null, body: unknown): Promise<Reply> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token !== null) {
    headers[HEADER] = token;
  }
  const response = await fetch(`${origin}${EMIT_PATH}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const text = await response.text();
  let parsed: unknown = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    // A non-JSON answer stays text so the assertion shows it.
  }
  return { status: response.status, body: parsed };
}

async function issue(fake: FakeEgress, tenantId: string): Promise<number> {
  const response = await fetch(`${fake.brokerUrl}/v1/issue`, {
    method: "POST",
    headers: { "content-type": "application/json", [HEADER]: fake.brokerServiceToken },
    body: JSON.stringify({
      agent_id: "ursitoare-engine",
      service_id: SERVICE_ID,
      tenant_id: tenantId,
      scope: "call",
    }),
  });
  await response.arrayBuffer();
  return response.status;
}

type OwnerPool = ReturnType<typeof createPool>;

interface RouteRow {
  kind: string;
  key_hash: string;
  tenant_id: string;
}

async function routes(pool: OwnerPool): Promise<RouteRow[]> {
  const result = await pool.query<RouteRow>(
    `SELECT kind, encode(key_hash, 'hex') AS key_hash, tenant_id
       FROM ursitoare.tenant_route
      WHERE kind = ANY ($1::text[])
      ORDER BY kind, tenant_id`,
    [ROUTE_KINDS],
  );
  return result.rows;
}

function seedOf(): (ctx: PartContext) => Promise<void> {
  const seed = internalPart.seed;
  assert.ok(seed !== undefined, "the internal part has a seed");
  return seed;
}

test("C-cf9e4239 the internal part binds the fake's tokens and turns nothing on", async () => {
  const partFile = path.join(PARTS_DIR, "70-internal.ts");
  assert.ok(existsSync(partFile), "the shipped internal part file exists");
  assert.equal(
    readFileSync(partFile, "utf8").trim(),
    'export { internalPart as part } from "../internal-part.ts";',
    "the part file re-exports the internal part",
  );

  const names = (await must(() => discoverParts())).map((part) => part.name);
  assert.ok(names.includes("internal"), "the internal part is discovered");
  assert.ok(
    names.indexOf("egress") < names.indexOf("internal"),
    "the internal part is discovered after egress",
  );

  const seed = seedOf();
  const parts: E2eStackPart[] = [databasePart, oidcPart, durablePart, egressPart, internalPart];

  for (let run = 0; run < 2; run += 1) {
    const root = tempRoot();
    let stack: E2eStack | undefined;
    let ownerPool: OwnerPool | undefined;
    try {
      stack = await must(() =>
        startE2eStack({ port: 0, controlPort: 0, dataDir: root, parts }),
      );
      const handles = stack.handles;
      const internalHandle = handles.get("internal");
      assert.ok(internalHandle !== undefined, "the stack holds the internal handle");
      const internal = internalApi(handles);
      const port = Number(internalHandle.env["URSITOARE_INTERNAL_PORT"]);
      assert.ok(Number.isInteger(port), "the internal port is an integer");
      assert.equal(RESERVED_PORTS.has(port), false, "the internal port is not a stack default");
      assert.equal(
        internalHandle.env["URSITOARE_AUDIT_SINK"],
        "enabled",
        "the part enables the audit sink",
      );
      assert.deepEqual(
        internalHandle.env,
        { URSITOARE_INTERNAL_PORT: String(port), URSITOARE_AUDIT_SINK: "enabled" },
        "the part exports exactly its two variables",
      );
      assert.equal(
        internal.origin,
        `http://127.0.0.1:${port}`,
        "internalApi names the part's origin",
      );

      const pool = createPool(databaseApi(handles).ownerUrl, { max: 2 });
      ownerPool = pool;
      const tenant = await must(() => ensureDefaultTenant(pool, E2E_TENANT_NAME));
      const wireTenantId = mintkeyTenantId(tenant.tenantId);
      const fake = egressApi(handles).fake;
      const good = {
        event_type: "token.issued",
        tenant_id: wireTenantId,
        actor_type: "agent",
        actor_id: "agent-1",
        target_type: "service",
        target_id: "svc-1",
        payload: { jti: "jti_1", scope: "call", exp_ts: 1 },
      };

      const accepted = await must(() => emit(internal.origin, fake.brokerServiceToken, good));
      assert.equal(accepted.status, 202, "the direct event is accepted");
      assert.deepEqual(accepted.body, { accepted: true }, "the answer says accepted");

      const afterEmit = await must(() =>
        listAuditEvents(pool, tenant, { order: "asc", limit: 100 }),
      );
      assert.equal(afterEmit.length, 1, "the direct event is one audit row");
      assert.equal(afterEmit[0]?.eventType, "token.issued", "the row keeps the wire event type");
      assert.equal(afterEmit[0]?.origin, "mintkey", "the row keeps the mintkey origin");

      assert.equal(await must(() => issue(fake, wireTenantId)), 200, "the fake broker issues a token");
      assert.equal(fake.events().length, 1, "the fake records its issue event");
      assert.equal(fake.events()[0]?.event_type, "token.issued", "the fake event is the token issue");

      const afterIssue = await must(() =>
        listAuditEvents(pool, tenant, { order: "asc", limit: 100 }),
      );
      assert.equal(afterIssue.length, 1, "the fake's unset sink adds no audit row");

      const unbound = await must(() => emit(internal.origin, "nope", good));
      assert.equal(unbound.status, 401, "an unbound token is refused");
      assert.deepEqual(
        unbound.body,
        { error: { code: "UNAUTHENTICATED", message: "Authentication required" } },
        "the unbound token answers UNAUTHENTICATED",
      );

      const beforeSeed = await must(() => routes(pool));
      assert.deepEqual(
        beforeSeed.map((row) => row.kind),
        ROUTE_KINDS,
        "the stack holds the idp and sink routes",
      );
      await must(() => seed.call(internalPart, contextFor("internal", root, handles)));
      assert.deepEqual(
        await must(() => routes(pool)),
        beforeSeed,
        "a second seed leaves the routes as they were",
      );

      const withoutEgress = new Map(handles);
      withoutEgress.delete("egress");
      await assert.rejects(
        async () => {
          await seed.call(internalPart, contextFor("internal", root, withoutEgress));
        },
        (error: unknown) => error instanceof E2eStackError && error.code === "STACK_PART_MISSING",
        "the seed without the egress part is refused",
      );
      assert.deepEqual(
        await must(() => routes(pool)),
        beforeSeed,
        "the refused seed adds no route",
      );
    } finally {
      await ownerPool?.end().catch(() => undefined);
      await stack?.close().catch(() => undefined);
    }
  }
});
