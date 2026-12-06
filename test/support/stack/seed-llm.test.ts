import assert from "node:assert/strict";
import { test } from "node:test";

import { fixtureSurface } from "../tool-surface.ts";
import { STACK_SEED, seedPlan } from "./seed.ts";
import type { SeedStep, StackSeed } from "./seed.ts";

const ISS = "http://localhost:8180/realms/ursitoare";
const ORIGIN = "https://tools.fake.test";

interface LlmToolServerSeed {
  id: "invoices" | "erp";
  refs: readonly string[];
  untrustedResult: Readonly<Record<string, boolean>>;
}

function stepAt(steps: readonly SeedStep[], index: number): SeedStep {
  const step = steps[index];
  assert.ok(step !== undefined, `expected a step at index ${index}`);
  return step;
}

function invoicesSurface(): unknown {
  return fixtureSurface(["invoices.get@1"], { untrustedResult: {} });
}

function erpSurface(): unknown {
  return fixtureSurface(["erp.lookup_vendor@1", "erp.create_payment@1"], {
    untrustedResult: { "erp.lookup_vendor@1": false, "erp.create_payment@1": false },
  });
}

test("C-5ced3221 the plan ends with the register and credential steps of invoices and erp", () => {
  const plan = seedPlan(STACK_SEED, ISS);
  assert.equal(plan.length, 18, "the plan holds eighteen steps");

  const seedWithLlm = STACK_SEED as unknown as StackSeed & {
    llmToolServers: readonly LlmToolServerSeed[];
  };
  assert.deepEqual(seedWithLlm.llmToolServers, [
    { id: "invoices", refs: ["invoices.get@1"], untrustedResult: {} },
    {
      id: "erp",
      refs: ["erp.lookup_vendor@1", "erp.create_payment@1"],
      untrustedResult: { "erp.lookup_vendor@1": false, "erp.create_payment@1": false },
    },
  ]);

  const baseSeed = { ...STACK_SEED, llmToolServers: [] } as unknown as StackSeed;
  assert.deepEqual(plan.slice(0, 14), seedPlan(baseSeed, ISS), "the first fourteen steps are the base plan");

  const expectedTail: SeedStep[] = [
    {
      kind: "api",
      as: "carol",
      method: "POST",
      path: "/api/v1/tool-servers",
      body: {
        id: "invoices",
        adapter: "fixture",
        origin: ORIGIN,
        local: false,
        surface: invoicesSurface(),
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
        origin: ORIGIN,
        local: false,
        surface: erpSurface(),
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
  assert.deepEqual(plan.slice(14), expectedTail);

  const invoicesStep = stepAt(plan, 14);
  assert.ok(invoicesStep.kind === "api");
  const invoicesBody = invoicesStep.body as {
    surface: { tools: Array<{ name: string; effect: string; http: unknown }> };
  };
  assert.equal(invoicesBody.surface.tools.length, 1, "invoices publishes one tool");
  assert.equal(invoicesBody.surface.tools[0]?.name, "get");
  assert.equal(invoicesBody.surface.tools[0]?.effect, "read");
  assert.deepEqual(invoicesBody.surface.tools[0]?.http, {
    method: "POST",
    path: "/blocks/invoices.get@1",
  });

  for (const step of plan) {
    if (step.kind === "api") {
      const body = step.body as { value?: unknown };
      if (Object.hasOwn(body, "value")) {
        assert.equal(body.value, "stack-seed-key");
      }
    }
  }
});
