import assert from "node:assert/strict";
import { test } from "node:test";

import { fixtureSurface } from "../tool-surface.ts";
import { STACK_SEED, seedPlan } from "./seed.ts";
import type { SeedArg, SeedStep } from "./seed.ts";

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: unknown };

function attempt<T>(call: () => T): Attempt<T> {
  try {
    return { ok: true, value: call() };
  } catch (error) {
    return { ok: false, thrown: error };
  }
}

function valueOf<T>(result: Attempt<T>): T {
  if (!result.ok) {
    assert.fail(`the call threw: ${String(result.thrown)}`);
  }
  return result.value;
}

function stepAt(steps: readonly SeedStep[], index: number): SeedStep {
  const step = steps[index];
  assert.ok(step !== undefined, `expected a step at index ${index}`);
  return step;
}

function holdsTenantIdOf(arg: SeedArg): boolean {
  return typeof arg !== "string" && Object.hasOwn(arg, "tenantIdOf");
}

const ISS = "http://localhost:8180/realms/ursitoare";

function expectedSurface(): unknown {
  return fixtureSurface(["erp.lookup_vendor@1", "erp.create_payment@1"], {
    untrustedResult: { "erp.lookup_vendor@1": false, "erp.create_payment@1": false },
  });
}

function expectedInvoicesSurface(): unknown {
  return fixtureSurface(["invoices.get@1"], { untrustedResult: {} });
}

function expectedFullPlan(): SeedStep[] {
  return [
    { kind: "cli", argv: ["tenant-create", "--name", "E2E tenant"] },
    {
      kind: "cli",
      argv: ["tenant-idp", "--tenant-name", "E2E tenant", "--issuer", ISS, "--organization", "org-a"],
    },
    { kind: "cli", argv: ["tenant-create", "--name", "Tenant B"] },
    {
      kind: "cli",
      argv: ["tenant-idp", "--tenant-name", "Tenant B", "--issuer", ISS, "--organization", "org-b"],
    },
    { kind: "cli", argv: ["tenant-sink", "--tenant-name", "E2E tenant"] },
    {
      kind: "cli",
      argv: [
        "admin",
        "bootstrap-admin",
        "--tenant",
        { tenantIdOf: "E2E tenant" },
        "--issuer",
        ISS,
        "--operator",
        "stack-seed",
      ],
    },
    { kind: "catalogue", tenant: "E2E tenant" },
    { kind: "groupmap", tenant: "Tenant B", group: "ursitoare-authors", roleId: "author" },
    { kind: "api", as: "carol", method: "POST", path: "/api/v1/teams", body: { teamId: "finance" } },
    {
      kind: "api",
      as: "carol",
      method: "PUT",
      path: "/api/v1/idp-group-map",
      body: { issuer: ISS, group: "ursitoare-authors", roleId: "author" },
    },
    {
      kind: "api",
      as: "carol",
      method: "PUT",
      path: "/api/v1/idp-group-map",
      body: { issuer: ISS, group: "ursitoare-approvers", roleId: "approver" },
    },
    {
      kind: "api",
      as: "carol",
      method: "PUT",
      path: "/api/v1/idp-group-map",
      body: { issuer: ISS, group: "team-finance", teamId: "finance" },
    },
    {
      kind: "api",
      as: "carol",
      method: "POST",
      path: "/api/v1/tool-servers",
      body: {
        id: "acme",
        adapter: "fixture",
        origin: "https://tools.fake.test",
        local: false,
        surface: expectedSurface(),
      },
    },
    {
      kind: "api",
      as: "carol",
      method: "POST",
      path: "/api/v1/credentials",
      body: {
        toolServerId: "acme",
        authScheme: "API_KEY_HEADER",
        headerName: "x-fake-tools-key",
        value: "stack-seed-key",
      },
    },
    {
      kind: "api",
      as: "carol",
      method: "POST",
      path: "/api/v1/tool-servers",
      body: {
        id: "invoices",
        adapter: "fixture",
        origin: "https://tools.fake.test",
        local: false,
        surface: expectedInvoicesSurface(),
      },
    },
    {
      kind: "api",
      as: "carol",
      method: "POST",
      path: "/api/v1/credentials",
      body: {
        toolServerId: "invoices",
        authScheme: "API_KEY_HEADER",
        headerName: "x-fake-tools-key",
        value: "stack-seed-key",
      },
    },
    {
      kind: "api",
      as: "carol",
      method: "POST",
      path: "/api/v1/tool-servers",
      body: {
        id: "erp",
        adapter: "fixture",
        origin: "https://tools.fake.test",
        local: false,
        surface: expectedSurface(),
      },
    },
    {
      kind: "api",
      as: "carol",
      method: "POST",
      path: "/api/v1/credentials",
      body: {
        toolServerId: "erp",
        authScheme: "API_KEY_HEADER",
        headerName: "x-fake-tools-key",
        value: "stack-seed-key",
      },
    },
  ];
}

test("C-b5c2cb89: seedPlan lists fourteen steps", () => {
  assert.equal(typeof seedPlan, "function");

  const expected = expectedFullPlan();
  const first = valueOf(attempt(() => seedPlan(STACK_SEED, ISS)));
  const second = valueOf(attempt(() => seedPlan(STACK_SEED, ISS)));

  assert.deepEqual(first, expected);
  assert.deepEqual(second, expected);
  assert.equal(first.length, 18);

  const tenantIdOfSteps = first
    .map((step, index) => ({ step, index }))
    .filter(
      ({ step }) => step.kind === "cli" && step.argv.some((arg) => holdsTenantIdOf(arg)),
    )
    .map(({ index }) => index + 1);
  assert.deepEqual(tenantIdOfSteps, [6]);

  const toolStep = stepAt(first, 12);
  assert.ok(toolStep.kind === "api");
  assert.deepEqual((toolStep.body as { surface: unknown }).surface, expectedSurface());

  const lastStep = stepAt(first, 13);
  assert.ok(lastStep.kind === "api");
  assert.deepEqual(lastStep.body, {
    toolServerId: "acme",
    authScheme: "API_KEY_HEADER",
    headerName: "x-fake-tools-key",
    value: "stack-seed-key",
  });

  const reduced = valueOf(attempt(() => seedPlan({ ...STACK_SEED, tenants: [], tenantMaps: [] }, "i")));
  assert.equal(reduced.length, 11);
  assert.equal(reduced[0]?.kind, "catalogue");
  assert.equal(reduced.filter((step) => step.kind === "api").length, 10);
  assert.equal(reduced.filter((step) => step.kind === "cli").length, 0);
});
