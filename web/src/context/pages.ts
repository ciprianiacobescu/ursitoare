// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { DataTableSpec } from "../kit/data/data-table.ts";

export const CONTEXT_PAGES: readonly {
  id: string;
  file: string;
  path: string;
  navLabel: string | null;
  capability: string;
}[] = [];

export const CONTEXT_TITLES: { page: string } = { page: "Context sources · Ursitoare" };

export const CONTEXT_TABLES: Readonly<{ sources: DataTableSpec; versions: DataTableSpec }> = {
  sources: { caption: "", columns: [] },
  versions: { caption: "", columns: [] },
};

export const SOURCE_ID_PATTERN: RegExp =
  /^ctx_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function sourceIdFromSearch(_search: string): string | null {
  throw new Error("not implemented");
}
