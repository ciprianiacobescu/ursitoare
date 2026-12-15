import assert from "node:assert/strict";
import { test } from "node:test";

import type { Catalogue, ContextSourceDef } from "../authoring/format/catalogue.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import type { TenantContext, TenantTx } from "../tenancy/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { CatalogueExtras, CatalogueExtension } from "./catalogue.ts";
import {
  composeCatalogueExtensions,
  loadRegistryCatalogue,
  registryCatalogue,
} from "./catalogue.ts";
import { contextCatalogueExtension } from "./context-catalogue.ts";
import { registerContextSourceTx, retireContextSourceTx } from "./context-store.ts";
import type { ContextActor, ContextSourceDetail } from "./context-store.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";

assert.equal(typeof registryCatalogue, "function");
assert.equal(typeof loadRegistryCatalogue, "function");
assert.equal(typeof composeCatalogueExtensions, "function");
assert.equal(typeof contextCatalogueExtension, "function");

const CLOCK = fixedClock("2026-12-10T09:00:00Z");
const CAROL: ContextActor = { kind: "user", id: "u_carol" };
const URI = "resource://policies/ap-limits";
const D1: ContextSourceDef = { uri: URI, tier: "approved", dataClass: "private" };
const D2: ContextSourceDef = {
  uri: "resource://p/public",
  tier: "approved",
  dataClass: "public",
};
const ASKED: readonly unknown[] = [
  "resource://other",
  "",
  "__proto__",
  "constructor",
  "toString",
  42,
];

type ContextExtras = CatalogueExtras & {
  readonly contextSources?: readonly ContextSourceDef[];
};

type ContextCatalogue = Catalogue & {
  contextSource?(uri: string): ContextSourceDef | undefined;
};

function extrasOf(extras: ContextExtras): CatalogueExtras {
  return extras;
}

function contextSourceOf(
  catalogue: Catalogue,
): ((uri: string) => ContextSourceDef | undefined) | undefined {
  return (catalogue as ContextCatalogue).contextSource;
}

function contextSourcesOf(extras: CatalogueExtras): readonly ContextSourceDef[] | undefined {
  return (extras as ContextExtras).contextSources;
}

async function load(
  db: TestDatabase,
  ctx: TenantContext,
  extension?: CatalogueExtension,
): Promise<Catalogue> {
  let result: Catalogue | undefined;
  await assert.doesNotReject(async () => {
    result = await loadRegistryCatalogue(db.appPool, ctx, extension);
  });
  assert.ok(result !== undefined, "loadRegistryCatalogue returned a catalogue");
  return result;
}

async function register(
  db: TestDatabase,
  ctx: TenantContext,
  input: Parameters<typeof registerContextSourceTx>[2],
  ids: ReturnType<typeof sequentialIds>,
): Promise<ContextSourceDetail> {
  return withTenantTx(db.appPool, ctx, (tx) =>
    registerContextSourceTx(tx, ctx, input, CAROL, { clock: CLOCK, ids }),
  );
}

async function retire(
  db: TestDatabase,
  ctx: TenantContext,
  sourceId: string,
): Promise<void> {
  await withTenantTx(db.appPool, ctx, (tx) =>
    retireContextSourceTx(tx, ctx, { sourceId }, CAROL, { clock: CLOCK }),
  );
}

test("C-34d3d7c9 fed context sources answer contextSource", () => {
  const catalogue = registryCatalogue(
    [],
    [],
    extrasOf({ profileRefs: [], contextSources: [D1, D2] }),
  );
  const contextSource = contextSourceOf(catalogue);
  assert.equal(typeof contextSource, "function", "the catalogue answers context sources");
  assert.deepEqual(contextSource?.(URI), D1, "the private source answers");
  assert.deepEqual(contextSource?.(D2.uri), D2, "the public source answers");

  const changed = contextSource?.(URI);
  assert.ok(changed !== undefined, "the private source answered a definition");
  changed.dataClass = "public";
  assert.deepEqual(contextSource?.(URI), D1, "a changed copy does not change the next answer");

  for (const value of ASKED) {
    assert.equal(contextSource?.(value as string), undefined, String(value));
  }
});

test("C-34d3d7c9 a catalogue with no fed sources answers undefined", () => {
  const builds: readonly Catalogue[] = [
    registryCatalogue([], []),
    registryCatalogue([], [], extrasOf({ profileRefs: [] })),
    registryCatalogue([], [], extrasOf({ profileRefs: [], contextSources: [] })),
  ];
  for (const catalogue of builds) {
    const contextSource = contextSourceOf(catalogue);
    assert.equal(typeof contextSource, "function", "the catalogue answers context sources");
    assert.equal(contextSource?.(URI), undefined, "an unfed uri answers undefined");
    for (const value of ASKED) {
      assert.equal(contextSource?.(value as string), undefined, String(value));
    }
  }
});

test("C-34d3d7c9 the first definition of a duplicated uri wins", () => {
  const catalogue = registryCatalogue(
    [],
    [],
    extrasOf({
      profileRefs: [],
      contextSources: [{ ...D1, dataClass: "public" }, D1],
    }),
  );
  const contextSource = contextSourceOf(catalogue);
  assert.equal(typeof contextSource, "function", "the catalogue answers context sources");
  assert.deepEqual(contextSource?.(URI), { ...D1, dataClass: "public" });
});

test("C-34d3d7c9 composeCatalogueExtensions runs in order and rejects with the first error", async () => {
  const tx = {} as TenantTx;
  const ctx = {} as unknown as TenantContext;
  const calls: { label: string; tx: TenantTx; ctx: TenantContext }[] = [];
  const first: CatalogueExtension = async (seenTx, seenCtx) => {
    calls.push({ label: "first", tx: seenTx, ctx: seenCtx });
    return extrasOf({ profileRefs: ["x@y", "a@b"] });
  };
  const second: CatalogueExtension = async (seenTx, seenCtx) => {
    calls.push({ label: "second", tx: seenTx, ctx: seenCtx });
    return extrasOf({ profileRefs: ["x@y"], contextSources: [D1] });
  };

  let composed: CatalogueExtension | undefined;
  assert.doesNotThrow(() => {
    composed = composeCatalogueExtensions(first, second);
  });
  assert.ok(composed !== undefined, "composeCatalogueExtensions returned an extension");
  const result = await composed(tx, ctx);
  assert.deepEqual(
    calls.map((call) => call.label),
    ["first", "second"],
    "the extensions run in call order",
  );
  assert.deepEqual(calls.map((call) => call.tx), [tx, tx], "both extensions see the same tx");
  assert.deepEqual(calls.map((call) => call.ctx), [ctx, ctx], "both extensions see the same ctx");
  assert.deepEqual(result.profileRefs, ["x@y", "a@b"], "profile references are de-duplicated in order");
  assert.deepEqual(contextSourcesOf(result), [D1], "context sources are concatenated");

  let firstCalled = false;
  let secondCalled = false;
  const boom = new Error("boom");
  const rejecting: CatalogueExtension = async () => {
    firstCalled = true;
    throw boom;
  };
  const after: CatalogueExtension = async () => {
    secondCalled = true;
    return extrasOf({ profileRefs: [] });
  };
  let rejected: CatalogueExtension | undefined;
  assert.doesNotThrow(() => {
    rejected = composeCatalogueExtensions(rejecting, after);
  });
  assert.ok(rejected !== undefined, "composeCatalogueExtensions returned an extension");
  await assert.rejects(rejected(tx, ctx), (error: unknown) => error === boom);
  assert.equal(firstCalled, true, "the rejecting extension was called");
  assert.equal(secondCalled, false, "the second extension is never called");
});

test("C-50e3194e a load feeds the unretired sources of its own tenant", async () => {
  const db = await withTestDatabase();
  try {
    const { a, b } = await seedTwoTenants(db);
    const ids = sequentialIds(0);
    const privateSource = await register(
      db,
      a,
      { uri: URI, title: "t", ownerTeam: "finance", dataClass: "private", text: "x" },
      ids,
    );
    await register(
      db,
      a,
      { uri: D2.uri, title: "t", ownerTeam: "finance", dataClass: "public", text: "x" },
      ids,
    );
    const retiredSource = await register(
      db,
      a,
      {
        uri: "resource://p/retired",
        title: "t",
        ownerTeam: "finance",
        dataClass: "private",
        text: "x",
      },
      ids,
    );
    await register(
      db,
      b,
      {
        uri: "resource://b/only",
        title: "t",
        ownerTeam: "finance",
        dataClass: "public",
        text: "x",
      },
      ids,
    );
    await retire(db, a, retiredSource.id);

    const profileExt: CatalogueExtension = async () =>
      extrasOf({ profileRefs: ["default@production"] });
    let composed: CatalogueExtension | undefined;
    assert.doesNotThrow(() => {
      composed = composeCatalogueExtensions(profileExt, contextCatalogueExtension);
    });
    assert.ok(composed !== undefined, "composeCatalogueExtensions returned an extension");

    const catalogueA = await load(db, a, composed);
    const sourceA = contextSourceOf(catalogueA);
    assert.equal(typeof sourceA, "function", "tenant A answers context sources");
    assert.deepEqual(sourceA?.(URI), {
      uri: URI,
      tier: "approved",
      dataClass: "private",
    });
    assert.deepEqual(sourceA?.(D2.uri), {
      uri: D2.uri,
      tier: "approved",
      dataClass: "public",
    });
    assert.equal(sourceA?.("resource://p/retired"), undefined, "a retired source is unknown");
    assert.equal(sourceA?.("resource://b/only"), undefined, "another tenant's source is unknown");

    const catalogueB = await load(db, b, composed);
    const sourceB = contextSourceOf(catalogueB);
    assert.equal(typeof sourceB, "function", "tenant B answers context sources");
    assert.deepEqual(sourceB?.("resource://b/only"), {
      uri: "resource://b/only",
      tier: "approved",
      dataClass: "public",
    });
    assert.equal(sourceB?.(URI), undefined, "tenant B does not answer tenant A's source");

    await retire(db, a, privateSource.id);
    const catalogueAAfter = await load(db, a, composed);
    const sourceAAfter = contextSourceOf(catalogueAAfter);
    assert.equal(typeof sourceAAfter, "function", "tenant A answers context sources");
    assert.equal(sourceAAfter?.(URI), undefined, "the retired source is unknown at the next load");
    assert.deepEqual(
      sourceA?.(URI),
      { uri: URI, tier: "approved", dataClass: "private" },
      "the first catalogue still answers the source",
    );

    const plain = await load(db, a);
    const sourcePlain = contextSourceOf(plain);
    assert.equal(typeof sourcePlain, "function", "a load without an extension answers undefined");
    for (const uri of [URI, D2.uri, "resource://p/retired", "resource://b/only", ...ASKED]) {
      assert.equal(sourcePlain?.(uri as string), undefined, String(uri));
    }

    const down = new Error("down");
    const rejecting: CatalogueExtension = async () => {
      throw down;
    };
    await assert.rejects(
      loadRegistryCatalogue(db.appPool, a, rejecting),
      (error: unknown) => error instanceof Error && error.message === "down",
    );
  } finally {
    await db.close();
  }
});
