import assert from "node:assert/strict";
import { test } from "node:test";

import type { Catalogue, ModelProfileDef } from "../authoring/index.ts";
import { loadRegistryCatalogue, registryCatalogue } from "./index.ts";
import type {
  BlockVersion,
  CatalogueExtras,
  CatalogueExtension,
  RegistryCatalogue,
} from "./index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";

type BuildCatalogue = (
  blocks: readonly BlockVersion[],
  roles: readonly string[],
  extras?: CatalogueExtras,
) => RegistryCatalogue;

type LoadCatalogue = (
  pool: TenantPool,
  ctx: TenantContext,
  extension?: CatalogueExtension,
) => Promise<Catalogue>;

const build = registryCatalogue as unknown as BuildCatalogue;
const load = loadRegistryCatalogue as unknown as LoadCatalogue;

const ASKED: readonly unknown[] = [
  "invoice-extract@production",
  "invoice-extract",
  "fast@candidate",
  "fast",
  "other",
  "invoice-extract@candidate",
  "",
  "a@b@c",
  "__proto__",
  "constructor",
  42,
];

const UNDEFINED_ELEVEN: readonly undefined[] = [
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
];

function answers(
  catalogue: Catalogue,
  expected: readonly (ModelProfileDef | undefined)[],
): void {
  ASKED.forEach((ref, index) => {
    assert.deepEqual(catalogue.modelProfile(ref as string), expected[index], String(ref));
  });
}

test("C-13d6546d K1 K2 fed profile refs answer and absent extras answer undefined", () => {
  const k1 = build([], [], {
    profileRefs: ["invoice-extract@production", "fast@candidate"],
  });
  answers(k1, [
    { ref: "invoice-extract@production" },
    { ref: "invoice-extract" },
    { ref: "fast@candidate" },
    ...UNDEFINED_ELEVEN.slice(3),
  ]);

  const k2NoExtras = build([], []);
  answers(k2NoExtras, UNDEFINED_ELEVEN);

  const k2EmptyRefs = build([], [], { profileRefs: [] });
  answers(k2EmptyRefs, UNDEFINED_ELEVEN);
});

test("C-13d6546d K3 a catalogue keeps its refs after the caller empties the array", () => {
  const profileRefs = ["invoice-extract@production"];
  const catalogue = build([], [], { profileRefs });
  profileRefs.length = 0;

  assert.deepEqual(catalogue.modelProfile("invoice-extract"), { ref: "invoice-extract" });
  assert.equal(catalogue.delegateTarget("n8n", "sync-crm"), undefined);
  assert.equal(catalogue.flow("notify-customer", 1), undefined);
});

test("C-13d6546d K4 the extension runs in each tenant transaction", async () => {
  const db = await withTestDatabase();
  try {
    const { a, b } = await seedTwoTenants(db);
    const seen: [string, string][] = [];
    const extension: CatalogueExtension = async (tx, ctx) => {
      const { rows } = await tx.query<{ tenant: string }>(
        "SELECT current_setting('app.tenant_id', true) AS tenant",
      );
      seen.push([ctx.tenantId, rows[0]?.tenant ?? ""]);
      return {
        profileRefs: ctx.tenantId === "tenant_a" ? ["fast@production"] : ["fast@candidate"],
      };
    };

    const catA = await load(db.appPool, a, extension);
    const catB = await load(db.appPool, b, extension);

    assert.deepEqual(seen, [
      ["tenant_a", "tenant_a"],
      ["tenant_b", "tenant_b"],
    ]);
    assert.deepEqual(catA.modelProfile("fast"), { ref: "fast" });
    assert.equal(catB.modelProfile("fast"), undefined);
    assert.deepEqual(catB.modelProfile("fast@candidate"), { ref: "fast@candidate" });
    assert.deepEqual(catA.role("author"), { name: "author" });

    const plain = await load(db.appPool, a);
    assert.equal(plain.modelProfile("fast"), undefined);
  } finally {
    await db.close();
  }
});

test("C-13d6546d K5 a failing extension rejects the load", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const extension: CatalogueExtension = async () => {
      throw new Error("extension down");
    };

    await assert.rejects(load(db.appPool, a, extension), /extension down/);
  } finally {
    await db.close();
  }
});
