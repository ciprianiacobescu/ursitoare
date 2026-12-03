// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Catalogue } from "../../src/authoring/index.ts";
import type { Clock } from "../../src/core/index.ts";
import type { TenantContext } from "../../src/tenancy/index.ts";
import type { TestDatabase } from "./pg.ts";

export function editingCatalogue(): Catalogue {
  throw new Error("not implemented");
}

export async function seedEditingWorld(
  _db: TestDatabase,
  _ctx: TenantContext,
  _clock: Clock,
): Promise<Readonly<Record<"carol" | "alice" | "bob" | "walt" | "ada", string>>> {
  throw new Error("not implemented");
}
