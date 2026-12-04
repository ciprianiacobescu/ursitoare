import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { listAuditEvents } from "../audit/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import { createLogger } from "../observability/index.ts";
import { importCatalogue } from "../registry/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { createPolicyRuntime } from "./policy-runtime.ts";
import type { PolicyRuntime } from "./policy-runtime.ts";
import { PolicyDeployError, deployPolicySet, validatePolicySet } from "./policy-sets.ts";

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
const RS = (id: string): string => `@id("${id}")\npermit (principal, action == Action::"read_self", resource);\n`;

type Source = { id: string; text: string };
type Deps = Parameters<typeof createPolicyRuntime>[0];

const tempDirs: string[] = [];

after(async () => {
  for (const dir of tempDirs) {
    await rm(dir, { recursive: true, force: true });
  }
});

interface Fixture {
  db: TestDatabase;
  a: TenantContext;
  srcDir: string;
}

async function withFixture(run: (f: Fixture) => Promise<void>): Promise<void> {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const srcDir = await mkdtemp(join(tmpdir(), "policy-extra-"));
    tempDirs.push(srcDir);
    await importCatalogue(db.appPool, a, QUOTE as never, CAROL, { clock: CLOCK });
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
    await run({ db, a, srcDir });
  } finally {
    await db.close();
  }
}

function makeRuntime(f: Fixture, extraSources?: () => Promise<readonly Source[]>): Promise<PolicyRuntime> {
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

async function rows(f: Fixture): Promise<number> {
  const r = await withTenantTx(f.db.appPool, f.a, (tx) =>
    tx.query<{ n: number }>("SELECT count(*)::int AS n FROM ursitoare.policy_set WHERE tenant_id = 'tenant_a'"),
  );
  return r.rows[0]?.n ?? -1;
}

async function events(f: Fixture): Promise<readonly { payload: unknown }[]> {
  return listAuditEvents(f.db.appPool, f.a, {
    filter: { eventType: "policy.deployed" },
    order: "asc",
    limit: 50,
  });
}

async function currentSourceIds(f: Fixture): Promise<{ id: string; text: string }[] | undefined> {
  const r = await withTenantTx(f.db.appPool, f.a, (tx) =>
    tx.query<{ tenant_sources: { id: string; text: string }[] }>(
      "SELECT tenant_sources FROM ursitoare.policy_set WHERE tenant_id = 'tenant_a' AND current",
    ),
  );
  return r.rows[0]?.tenant_sources;
}

async function deploy(f: Fixture, rt: PolicyRuntime, source: string): Promise<void> {
  await assert.doesNotReject(async () => {
    await deployPolicySet(rt, f.db.appPool, f.a, source, CAROL, { clock: CLOCK });
  }, "deployPolicySet resolves");
}

async function version(f: Fixture, rt: PolicyRuntime, source: string): Promise<string | null> {
  const v = await validatePolicySet(rt, f.db.appPool, f.a, source);
  return v.policySetVersion;
}

const many = (n: number): Source[] => Array.from({ length: n }, (_, i) => ({ id: `e${i}`, text: AG(`e${i}`) }));

test("C-66dcef25 extra sources are stored, loaded and reserved", async () => {
  assert.equal(typeof validatePolicySet, "function");
  await withFixture(async (f) => {
    const provider: Source[] = [
      { id: "x2", text: AG("x2") },
      { id: "x1", text: AG("x1") },
    ];
    const rt = await makeRuntime(f, () => Promise.resolve(provider));
    await deploy(f, rt, SRC_R);
    const stored = await currentSourceIds(f);
    assert.deepEqual(
      stored?.map((s) => s.id),
      [`grants/${G0}`, "extra/x1", "extra/x2", "tenant/source"],
    );
    assert.deepEqual(
      stored?.filter((s) => s.id.startsWith("extra/")).map((s) => s.text),
      [AG("x1"), AG("x2")],
    );
    const list = await events(f);
    assert.deepEqual((list[0]?.payload as { grantIds?: string[] } | undefined)?.grantIds, [G0]);
    assert.deepEqual(await rt.toolArgs(T), { limit: "Long", memo: "String", price: "decimal" });

    const one = await validatePolicySet(rt, f.db.appPool, f.a, RS("alias_grant_x1"));
    assert.deepEqual(one.problems, [{ stage: "reserved", ids: ["alias_grant_x1"], message: "" }]);
    const two = await validatePolicySet(rt, f.db.appPool, f.a, RS("alias_grant_zz"));
    assert.deepEqual(two.problems, [{ stage: "reserved", ids: ["alias_grant_zz"], message: "" }]);
  });
});

test("C-9493b344 too many, bad, duplicate and unparsable extra sources are refused", async () => {
  assert.equal(typeof deployPolicySet, "function");
  await withFixture(async (f) => {
    let provider: Source[] = [];
    const rt = await makeRuntime(f, () => Promise.resolve(provider));
    await deploy(f, rt, SRC_R);
    const rowsBefore = await rows(f);
    const eventsBefore = (await events(f)).length;

    const refused = async (source: string, problems: unknown, label: string): Promise<void> => {
      const v = await validatePolicySet(rt, f.db.appPool, f.a, source);
      assert.deepEqual(v.problems, problems, `${label} validate`);
      await assert.rejects(
        deployPolicySet(rt, f.db.appPool, f.a, source, CAROL, { clock: CLOCK }),
        (error: unknown) => {
          assert.ok(error instanceof PolicyDeployError, `${label} deploy error type`);
          assert.deepEqual(error.problems, problems, `${label} deploy problems`);
          return true;
        },
      );
      assert.equal(await rows(f), rowsBefore, `${label} rows`);
      assert.equal((await events(f)).length, eventsBefore, `${label} events`);
    };

    provider = many(257);
    await refused("", [{ stage: "limit", ids: ["extra"], message: "" }], "E3");
    await refused("x".repeat(65537), [{ stage: "limit", ids: ["tenant/source", "extra"], message: "" }], "E4");

    provider = many(256);
    const ok = await validatePolicySet(rt, f.db.appPool, f.a, "");
    assert.equal(ok.ok, true, "E5 ok");
    assert.deepEqual(ok.problems, [], "E5 problems");

    provider = [
      { id: "Bad Id", text: AG("q") },
      { id: "dup", text: AG("d1") },
      { id: "dup", text: AG("d2") },
    ];
    await refused("", [{ stage: "extra", ids: ["Bad Id", "dup"], message: "" }], "E6");

    provider = [{ id: "bad", text: "permit (" }];
    await refused("", [{ stage: "parse", ids: ["extra/bad"], message: "unexpected end of input" }], "E7");
  });
});

test("C-6cd4d580 a failing provider stores nothing", async () => {
  assert.equal(typeof deployPolicySet, "function");
  await withFixture(async (f) => {
    let fail = false;
    const rt = await makeRuntime(f, () =>
      fail ? Promise.reject(new Error("alias store down")) : Promise.resolve([{ id: "x1", text: AG("x1") }]),
    );
    await deploy(f, rt, SRC_R);
    assert.equal(await rows(f), 1);
    assert.equal((await events(f)).length, 1);
    fail = true;
    await assert.rejects(validatePolicySet(rt, f.db.appPool, f.a, SRC_R), { message: "alias store down" });
    await assert.rejects(deployPolicySet(rt, f.db.appPool, f.a, SRC_R, CAROL, { clock: CLOCK }), {
      message: "alias store down",
    });
    assert.equal(await rows(f), 1, "rows");
    assert.equal((await events(f)).length, 1, "events");
  });
});

test("C-16a1929f without a provider nothing changes", async () => {
  assert.equal(typeof deployPolicySet, "function");
  await withFixture(async (f) => {
    const withProvider = await makeRuntime(f, () =>
      Promise.resolve([
        { id: "x2", text: AG("x2") },
        { id: "x1", text: AG("x1") },
      ]),
    );
    const empty = await makeRuntime(f, () => Promise.resolve([]));
    await deploy(f, withProvider, SRC_R);
    await deploy(f, empty, SRC_R);
    await deploy(f, withProvider, SRC_R);
    assert.deepEqual(
      (await currentSourceIds(f))?.map((s) => s.id),
      [`grants/${G0}`, "extra/x1", "extra/x2", "tenant/source"],
      "E10",
    );
    assert.equal(await rows(f), 3, "E10 rows");

    const bare = await makeRuntime(f);
    assert.equal(Object.hasOwn(bare, "extraSources"), false);
    const v2 = await version(f, bare, SRC_R);
    await deploy(f, bare, SRC_R);
    assert.deepEqual(
      (await currentSourceIds(f))?.map((s) => s.id),
      [`grants/${G0}`, "tenant/source"],
      "E11 ids",
    );
    assert.equal(await rows(f), 4, "E11 rows");
    const list = await events(f);
    assert.deepEqual(list[3]?.payload, { version: v2, grantIds: [G0] });
    assert.equal(Object.hasOwn((list[3]?.payload ?? {}) as object, "extraIds"), false);
    assert.equal(Object.hasOwn(withProvider, "extraSources"), true, "a runtime given a provider carries it");
  });
});

test("C-651b4b97 the audit payload names the extra sources only when there are some", async () => {
  assert.equal(typeof deployPolicySet, "function");
  await withFixture(async (f) => {
    const first = await makeRuntime(f, () =>
      Promise.resolve([
        { id: "x2", text: AG("x2") },
        { id: "x1", text: AG("x1") },
      ]),
    );
    const v1 = await version(f, first, SRC_R);
    await deploy(f, first, SRC_R);
    const second = await makeRuntime(f, () => Promise.resolve([]));
    const v2 = await version(f, second, SRC_R);
    await deploy(f, second, SRC_R);
    const list = await events(f);
    assert.equal(list.length, 2);
    assert.deepEqual(list[0]?.payload, { version: v1, grantIds: [G0], extraIds: ["x1", "x2"] });
    assert.deepEqual(list[1]?.payload, { version: v2, grantIds: [G0] });
    assert.equal(Object.hasOwn((list[1]?.payload ?? {}) as object, "extraIds"), false);
  });
});
