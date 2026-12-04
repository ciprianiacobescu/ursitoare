import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { fixedClock, sequentialIds } from "../core/index.ts";
import { createLogger } from "../observability/index.ts";
import { importCatalogue } from "../registry/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { createPolicyRuntime } from "./policy-runtime.ts";
import type { ExtraPolicySources, PolicyRuntime } from "./policy-runtime.ts";
import { currentExtraSources, deployPolicySet, pendingGrantCount } from "./policy-sets.ts";

const T = "tenant_a";
const CLOCK = fixedClock("2026-11-06T09:00:00.000Z");
const CAROL = { kind: "user", id: "carol" } as const;
const G0 = "grant_00000000-0000-7000-8000-000000000000";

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
const AG = (id: string): string =>
  `@id("alias_grant_${id}")\npermit (principal, action == Action::"invoke_tool", resource is Block)\nwhen { context.tool.effect == "read" && context.args has "price" };\n`;

type Source = { id: string; text: string };
type Deps = Parameters<typeof createPolicyRuntime>[0];
type PendingWithExtra = (
  pool: TenantPool,
  ctx: TenantContext,
  extra?: ExtraPolicySources,
) => Promise<number>;
const pendingWithExtra: PendingWithExtra = pendingGrantCount;

const tempDirs: string[] = [];

after(async () => {
  for (const dir of tempDirs) {
    await rm(dir, { recursive: true, force: true });
  }
});

interface Fixture {
  db: TestDatabase;
  a: TenantContext;
  b: TenantContext;
  srcDir: string;
}

async function withFixture(grant: boolean, run: (f: Fixture) => Promise<void>): Promise<void> {
  const db = await withTestDatabase();
  try {
    const { a, b } = await seedTwoTenants(db);
    const srcDir = await mkdtemp(join(tmpdir(), "policy-pending-"));
    tempDirs.push(srcDir);
    await importCatalogue(db.appPool, a, QUOTE as never, CAROL, { clock: CLOCK });
    if (grant) {
      await withTenantTx(db.appPool, a, async (tx) => {
        await tx.query(
          `INSERT INTO ursitoare."grant"
             (tenant_id, grant_id, subject_kind, subject_id, tool, scope_kind, flow_id, node_id,
              args, fingerprints, state, created_by, created_at)
           VALUES ($1, $2, 'role', 'author', 'acme.quote@1', 'any_step', NULL, NULL,
                   '[]'::jsonb, '{}'::text[], 'active', 'carol', '2026-11-06T09:00:00Z')`,
          [T, G0],
        );
      });
    }
    await run({ db, a, b, srcDir });
  } finally {
    await db.close();
  }
}

function makeRuntime(f: Fixture, extraSources?: ExtraPolicySources): Promise<PolicyRuntime> {
  const deps = {
    pool: f.db.appPool,
    srcDir: f.srcDir,
    clock: CLOCK,
    ids: sequentialIds(1000),
    logger: createLogger({ level: "silent", destination: { write(_line: string): void {} } }),
    ...(extraSources === undefined ? {} : { extraSources }),
  } as Deps;
  return createPolicyRuntime(deps);
}

async function pending(f: Fixture, extra?: ExtraPolicySources): Promise<number> {
  return pendingWithExtra(f.db.appPool, f.a, extra);
}

async function extras(f: Fixture, ctx: TenantContext): Promise<readonly Source[]> {
  let result!: readonly Source[];
  await assert.doesNotReject(async () => {
    result = await currentExtraSources(f.db.appPool, ctx);
  }, "currentExtraSources resolves");
  return result;
}

test("C-c10bb497 The pending count includes the extra sources", async () => {
  assert.equal(typeof pendingGrantCount, "function");
  await withFixture(false, async (f) => {
    const provider: Source[] = [];
    const rt = await makeRuntime(f, () => Promise.resolve(provider));
    const fromProvider: ExtraPolicySources = () => Promise.resolve(provider);

    assert.equal(await pending(f, fromProvider), 0, "P0");

    provider.push({ id: "x1", text: AG("x1") });
    assert.equal(await pending(f, fromProvider), 1, "P1");

    await deployPolicySet(rt, f.db.appPool, f.a, "", CAROL, { clock: CLOCK });
    assert.equal(await pending(f, fromProvider), 0, "P2");

    provider.length = 0;
    assert.equal(await pending(f, fromProvider), 1, "P3");

    provider.push({ id: "x1", text: AG("x1") + " " });
    assert.equal(await pending(f, fromProvider), 1, "P4");

    provider.length = 0;
    provider.push({ id: "x1", text: AG("x1") });
    provider.push({ id: "x2", text: AG("x2") });
    assert.equal(await pending(f, fromProvider), 1, "P5");

    assert.equal(await pendingGrantCount(f.db.appPool, f.a), 0, "P6");

    await assert.rejects(
      pendingWithExtra(f.db.appPool, f.a, () => Promise.reject(new Error("alias store down"))),
      { message: "alias store down" },
      "a rejecting provider rejects the pending count",
    );
  });

  await withFixture(true, async (f) => {
    const provider: Source[] = [{ id: "x1", text: AG("x1") }];
    assert.equal(await pending(f, () => Promise.resolve(provider)), 2, "P7");
  });
});

test("C-e141164f The extra sources of the current set", async () => {
  assert.equal(typeof currentExtraSources, "function");
  await withFixture(true, async (f) => {
    assert.deepEqual(await extras(f, f.a), [], "before any deploy");

    const withProvider = await makeRuntime(f, () =>
      Promise.resolve([
        { id: "x2", text: AG("x2") },
        { id: "x1", text: AG("x1") },
      ]),
    );
    await deployPolicySet(withProvider, f.db.appPool, f.a, SRC_R, CAROL, { clock: CLOCK });
    assert.deepEqual(
      await extras(f, f.a),
      [
        { id: "x1", text: AG("x1") },
        { id: "x2", text: AG("x2") },
      ],
      "after E1",
    );
    assert.deepEqual(await extras(f, f.b), [], "tenant B after E1");

    const bare = await makeRuntime(f);
    await deployPolicySet(bare, f.db.appPool, f.a, SRC_R, CAROL, { clock: CLOCK });
    assert.deepEqual(await extras(f, f.a), [], "after E11");
  });
});
