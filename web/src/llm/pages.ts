// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { DataTableSpec } from "../kit/data/data-table.ts";

const PROVIDER_ID_PATTERN = /^[a-z][a-z0-9_]{0,31}$/;
const ALIAS_PATTERN = /^[a-z][a-z0-9_-]{0,63}$/;

export const LLM_PAGES: readonly {
  id: string;
  file: string;
  path: string;
  navLabel: string | null;
  capability: string;
}[] = [
  {
    id: "admin-models",
    file: "68-admin-models.tsx",
    path: "/admin/models",
    navLabel: "Models",
    capability: "edit_profile",
  },
];

export const LLM_TITLES: { models: string; profiles: string } = {
  models: "Models · Ursitoare",
  profiles: "Profiles · Ursitoare",
};

export const LLM_TABLES: Readonly<Record<string, DataTableSpec>> = {
  providers: {
    caption: "Provider list",
    columns: [
      { key: "provider", header: "Provider", rowHeader: true },
      { key: "kind", header: "Kind" },
      { key: "origin", header: "Origin" },
      { key: "region", header: "Region" },
      { key: "state", header: "State" },
      { key: "key", header: "Key" },
    ],
    emptyTitle: "No providers",
  },
  aliases: {
    caption: "Model alias list",
    columns: [
      { key: "alias", header: "Alias", rowHeader: true },
      { key: "head", header: "Head version" },
      { key: "provider", header: "Provider" },
      { key: "region", header: "Region" },
      { key: "model", header: "Model" },
      { key: "snapshot", header: "Snapshot" },
      { key: "price", header: "Price" },
      { key: "retires", header: "Retires on" },
    ],
    emptyTitle: "No model aliases",
  },
};

export interface ModelsAccess {
  readProviders: boolean;
  manageProviders: boolean;
  editModels: boolean;
}

export function modelsAccess(capabilities: ReadonlySet<string>): ModelsAccess {
  return {
    readProviders: capabilities.has("read_registry"),
    manageProviders: capabilities.has("manage_credentials"),
    editModels: capabilities.has("edit_profile"),
  };
}

export function providerIdFromSearch(search: string): string | null {
  const first = new URLSearchParams(search).get("provider");
  return first !== null && PROVIDER_ID_PATTERN.test(first) ? first : null;
}

export function aliasFromSearch(search: string): string | null {
  const first = new URLSearchParams(search).get("alias");
  return first !== null && ALIAS_PATTERN.test(first) ? first : null;
}

export interface ProfilesAccess {
  readProfiles: boolean;
  editProfiles: boolean;
  readFlows: boolean;
  confirm: boolean;
}

export function profilesAccess(_capabilities: ReadonlySet<string>): ProfilesAccess {
  throw new Error("not implemented");
}

export function profileFromSearch(_search: string): string | null {
  throw new Error("not implemented");
}

export function flowFromSearch(_search: string): string | null {
  throw new Error("not implemented");
}

export function reviewHref(_profile: string | null, _flowId: string): string {
  throw new Error("not implemented");
}

export function canManageGrants(_capabilities: ReadonlySet<string>): boolean {
  throw new Error("not implemented");
}
