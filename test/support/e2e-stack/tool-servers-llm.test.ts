import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { listCredentials } from "../../../src/credentials/index.ts";
import { createPool } from "../../../src/db/index.ts";
import { provisionTenantIdp } from "../../../src/identity/index.ts";
import { ensureDefaultTenant } from "../../../src/tenancy/index.ts";
import type { TenantContext, TenantPool } from "../../../src/tenancy/index.ts";
import { getToolServer, surfaceRefs } from "../../../src/tools/index.ts";

import { fixtureSurface } from "../tool-surface.ts";

import { databaseApi, databasePart, E2E_TENANT_NAME } from "./database-part.ts";
import { egressApi, egressPart } from "./egress-part.ts";
import { oidcApi, oidcPart } from "./oidc-part.ts";
import type { PartContext, PartHandle } from "./part.ts";
import { SEED_LLM_TOOL_SERVERS, toolServersPart } from "./tool-servers-part.ts";
import { toolsPart } from "./tools-part.ts";

const ORIGIN = "https://tools.fake.test";
const TENANT_B_ID = "tenant_b";
const TENANT_C_ID = "tenant_c";
const SERVICES = {
  a: { invoices: "8e9fbfe9-9c73-8885-964c-09d5ee0f3b77", erp: "95283989-e61b-83b3-aafc-74f20f696a86" },
  b: { invoices: "63bcc82a-c151-8729-a6b7-2dc0d5e75ced", erp: "9537d4d0-fe79-8b06-960b-a865f2b91687" },
} as const;

const tempRoots: string[] = [];

after(() => {
  for (const dir of tempRoots) {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // The parts may already have removed their own directories.
    }
  }
});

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
    handles: new Map(handles),
  };
}

test("C-2d6cf2d6 PT7 SEED_LLM_TOOL_SERVERS holds the invoices and erp entries", () => {
  assert.deepEqual(SEED_LLM_TOOL_SERVERS, [
    { id: "invoices", origin: ORIGIN, refs: ["invoices.get@1"], untrustedResult: {} },
    {
      id: "erp",
      origin: ORIGIN,
      refs: ["erp.lookup_vendor@1", "erp.create_payment@1"],
      untrustedResult: { "erp.lookup_vendor@1": false, "erp.create_payment@1": false },
    },
  ]);
});

test("C-2d6cf2d6 PT8 the surfaces built from the entries publish the refs of rf-1-core", () => {
  assert.equal(SEED_LLM_TOOL_SERVERS.length, 2, "two entries");
  const published: Record<string, Record<string, string>> = {};
  for (const entry of SEED_LLM_TOOL_SERVERS) {
    const surface = fixtureSurface(entry.refs, { untrustedResult: entry.untrustedResult });
    published[entry.id] = surfaceRefs(entry.id, surface, new Map());
    for (const tool of surface.tools) {
      if (entry.id === "invoices") {
        assert.equal(Object.hasOwn(tool, "untrusted_result"), false);
      } else {
        assert.equal(tool.untrusted_result, false);
      }
    }
  }
  assert.deepEqual(published, {
    invoices: { get: "invoices.get@1" },
    erp: { lookup_vendor: "erp.lookup_vendor@1", create_payment: "erp.create_payment@1" },
  });
});

test("C-2d6cf2d6 PT9 a seed registers invoices and erp with their credentials", async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "e2e-tool-servers-llm-"));
  tempRoots.push(root);
  const databaseDir = path.join(root, "database");
  mkdirSync(databaseDir, { recursive: true });

  const handles = new Map<string, PartHandle>();
  const open: PartHandle[] = [];
  let ownerPool: ReturnType<typeof createPool> | undefined;

  try {
    const database = await must(() =>
      databasePart.start(contextFor("database", databaseDir, handles)),
    );
    open.push(database);
    handles.set("database", database);
    await must(
      () => databasePart.seed?.(contextFor("database", databaseDir, handles)) ?? Promise.resolve(),
    );

    const oidcDir = path.join(root, "oidc");
    const oidc = await must(() => oidcPart.start(contextFor("oidc", oidcDir, handles)));
    open.push(oidc);
    handles.set("oidc", oidc);
    await must(() => oidcPart.seed?.(contextFor("oidc", oidcDir, handles)) ?? Promise.resolve());

    ownerPool = createPool(databaseApi(handles).ownerUrl, {
      max: 2,
      applicationName: "e2e-tool-servers-llm",
    });
    await ownerPool.query(
      `INSERT INTO ursitoare.tenant (tenant_id, name)
       VALUES ($1, 'Tenant B'), ($2, 'Tenant C')
       ON CONFLICT DO NOTHING`,
      [TENANT_B_ID, TENANT_C_ID],
    );
    const tenantB: TenantContext = { tenantId: TENANT_B_ID, reviewProfile: "solo" };
    const tenantC: TenantContext = { tenantId: TENANT_C_ID, reviewProfile: "solo" };
    await must(() =>
      provisionTenantIdp(ownerPool as TenantPool, tenantB, {
        issuer: oidcApi(handles).fake.issuer,
        organization: "org-b",
      }),
    );
    const tenantA = await must(() => ensureDefaultTenant(ownerPool as TenantPool, E2E_TENANT_NAME));

    const egress = await must(() =>
      egressPart.start(contextFor("egress", path.join(root, "egress"), handles)),
    );
    open.push(egress);
    handles.set("egress", egress);
    assert.ok(egressApi(handles).fake !== undefined);
    const tools = await must(() =>
      toolsPart.start(contextFor("tools", path.join(root, "tools"), handles)),
    );
    open.push(tools);
    handles.set("tools", tools);

    const partDir = path.join(root, "tool-servers");
    const part = await must(() =>
      toolServersPart.start(contextFor("tool-servers", partDir, handles)),
    );
    open.push(part);
    handles.set("tool-servers", part);
    await must(
      () =>
        toolServersPart.seed?.call(toolServersPart, contextFor("tool-servers", partDir, handles)) ??
        Promise.resolve(),
    );

    const tenants = [
      { ctx: tenantA, services: SERVICES.a },
      { ctx: tenantB, services: SERVICES.b },
    ];
    assert.equal(tenantA.tenantId, "ten_00000000-0000-7000-8000-000000000001");
    for (const { ctx, services } of tenants) {
      const credentials = await must(() => listCredentials(ownerPool as TenantPool, ctx));
      for (const id of ["invoices", "erp"] as const) {
        const server = await must(() => getToolServer(ownerPool as TenantPool, ctx, id));
        assert.ok(server !== null, `${ctx.tenantId} registers ${id}`);
        assert.equal(server.state, "pending");
        assert.equal(server.origin, ORIGIN);
        const credential = credentials.find((entry) => entry.toolServerId === id);
        assert.ok(credential !== undefined, `${ctx.tenantId} provisions ${id}`);
        assert.equal(credential.authScheme, "API_KEY_HEADER");
        assert.equal(credential.headerName, "x-fake-tools-key");
        assert.equal(credential.targetOrigin, ORIGIN);
        assert.equal(credential.keyVersion, 1);
        assert.equal(credential.provisionedBy, "e2e-seed");
        assert.equal(credential.serviceId, services[id]);
      }
    }
    assert.equal(await must(() => getToolServer(ownerPool as TenantPool, tenantC, "invoices")), null);
    assert.deepEqual(await must(() => listCredentials(ownerPool as TenantPool, tenantC)), []);
  } finally {
    await ownerPool?.end().catch(() => undefined);
    for (const handle of open.reverse()) {
      await handle.close().catch(() => undefined);
    }
  }
});
