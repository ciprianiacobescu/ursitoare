// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { DataTableSpec } from "../kit/data/data-table.ts";

export const CONTEXT_PAGES: readonly {
  id: string;
  file: string;
  path: string;
  navLabel: string | null;
  capability: string;
}[] = [
  {
    id: "admin-context-sources",
    file: "72-admin-context-sources.tsx",
    path: "/admin/context-sources",
    navLabel: "Context sources",
    capability: "register_context_source",
  },
];

export const CONTEXT_TITLES: { page: string } = { page: "Context sources · Ursitoare" };

export const CONTEXT_TABLES: Readonly<{ sources: DataTableSpec; versions: DataTableSpec }> = {
  sources: {
    caption: "Source list",
    columns: [
      { key: "source", header: "Source", rowHeader: true },
      { key: "title", header: "Title" },
      { key: "team", header: "Team" },
      { key: "dataClass", header: "Data class" },
      { key: "version", header: "Version" },
      { key: "state", header: "State" },
    ],
    emptyTitle: "No context sources",
  },
  versions: {
    caption: "Version list",
    columns: [
      { key: "version", header: "Version", rowHeader: true },
      { key: "saved", header: "Saved" },
      { key: "savedBy", header: "Saved by" },
      { key: "tokens", header: "Tokens" },
      { key: "state", header: "State" },
    ],
    emptyTitle: "No versions",
  },
};

export const SOURCE_ID_PATTERN: RegExp =
  /^ctx_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function sourceIdFromSearch(search: string): string | null {
  const value = new URLSearchParams(search).get("source");
  return value !== null && SOURCE_ID_PATTERN.test(value) ? value : null;
}
