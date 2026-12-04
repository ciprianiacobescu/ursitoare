import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { fixedClock, sequentialIds } from "../core/index.ts";
import { createLogger } from "../observability/index.ts";
import { PLATFORM_SOURCE, defaultSrcDir, loadPolicyFragments } from "../pdp/index.ts";
import { importCatalogue } from "../registry/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantPool } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { usesWholeArgs } from "./args.ts";
import { createPolicyRuntime } from "./policy-runtime.ts";
import type { PolicyRuntime } from "./policy-runtime.ts";
import { deployPolicySet } from "./policy-sets.ts";

const T = "tenant_a";
const CLOCK = fixedClock("2026-11-06T09:00:00.000Z");
const CAROL = { kind: "user", id: "carol" } as const;

const QUOTE = {
  "acme.quote@1": {
    effect: "read",
    input: {
      type: "object",
      properties: {
        price: { type: "number" },
        amount: { type: "number" },
        limit: { type: "integer" },
        memo: { type: "string" },
      },
    },
    output: { type: "object" },
  },
};

const SRC_R = `@id("t-read-all")\npermit (principal, action == Action::"invoke_tool", resource is Block) when { context.tool.effect == "read" };\n`;
const SRC_AMT =
  SRC_R +
  `\n@id("t-amount-cap")\nforbid (principal, action == Action::"invoke_tool", resource)\nwhen { context.tool == Tool::"tenant_a/acme.quote@1" && context.args has "amount" && context.args["amount"].greaterThan(decimal("1000.0000")) };\n`;
const SRC_WHOLE =
  SRC_R +
  `\n@id("t-whole")\nforbid (principal, action == Action::"invoke_tool", resource)\nwhen { [context.args].contains(context.args) };\n`;
const SRC_ESC =
  SRC_R +
  `\n@id("t-esc")\nforbid (principal, action == Action::"invoke_tool", resource)\nwhen { context.args has "pr\\u{69}ce" };\n`;

const ALL = { amount: "decimal", limit: "Long", memo: "String", price: "decimal" };
const NO_PRICE = { amount: "decimal", limit: "Long", memo: "String" };

const tempDirs: string[] = [];

after(async () => {
  for (const dir of tempDirs) {
    await rm(dir, { recursive: true, force: true });
  }
});

test("C-76e24d18 toolArgs leaves out a decimal no policy names", async () => {
  assert.equal(typeof usesWholeArgs, "function");
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const srcDir = await mkdtemp(join(tmpdir(), "policy-narrow-"));
    tempDirs.push(srcDir);
    await importCatalogue(db.appPool, a, QUOTE as never, CAROL, { clock: CLOCK });
    const logger = createLogger({ level: "silent", destination: { write(_line: string): void {} } });
    const make = (pool: TenantPool | null, dir: string): Promise<PolicyRuntime> =>
      createPolicyRuntime({ pool, srcDir: dir, clock: CLOCK, ids: sequentialIds(1000), logger });
    const rt = await make(db.appPool, srcDir);
    const deploy = async (runtime: PolicyRuntime, source: string): Promise<void> => {
      await assert.doesNotReject(async () => {
        await deployPolicySet(runtime, db.appPool, a, source, CAROL, { clock: CLOCK });
      }, "deployPolicySet resolves");
    };

    // A1
    await deploy(rt, SRC_AMT);
    assert.deepEqual(await rt.toolArgs(T), NO_PRICE, "A1");
    const stored = await withTenantTx(db.appPool, a, (tx) =>
      tx.query<{ tool_args: unknown }>(
        "SELECT tool_args FROM ursitoare.policy_set WHERE tenant_id = 'tenant_a' AND current",
      ),
    );
    assert.deepEqual(stored.rows[0]?.tool_args, ALL, "A1 stored row keeps every entry");

    // A2
    await deploy(rt, SRC_R);
    assert.deepEqual(await rt.toolArgs(T), { limit: "Long", memo: "String" }, "A2");

    // A3
    await deploy(rt, SRC_WHOLE);
    assert.deepEqual(await rt.toolArgs(T), ALL, "A3");

    // A4
    await deploy(rt, SRC_ESC);
    assert.deepEqual(await rt.toolArgs(T), ALL, "A4");

    // A5
    const second = await make(db.appPool, srcDir);
    assert.deepEqual(await second.toolArgs(T), ALL, "A5");

    // A6
    const rt2 = await make(db.appPool, defaultSrcDir());
    await deploy(rt2, SRC_AMT);
    assert.deepEqual(await rt2.toolArgs(T), NO_PRICE, "A6");

    // A7
    const texts = [PLATFORM_SOURCE.text, ...(await loadPolicyFragments(defaultSrcDir())).map((f) => f.text)];
    let whole: boolean | undefined;
    assert.doesNotThrow(() => {
      whole = usesWholeArgs(texts);
    });
    assert.equal(whole, false, "A7");

    // A8
    assert.deepEqual(await rt.toolArgs("tenant_b"), {}, "A8 no set");
    const nullRuntime = await make(null, srcDir);
    assert.deepEqual(await nullRuntime.toolArgs(T), {}, "A8 null pool");
  } finally {
    await db.close();
  }
});
