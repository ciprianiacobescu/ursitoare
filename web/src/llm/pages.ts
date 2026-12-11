// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { DataTableSpec } from "../kit/data/data-table.ts";

const PROVIDER_ID_PATTERN = /^[a-z][a-z0-9_]{0,31}$/;
const ALIAS_PATTERN = /^[a-z][a-z0-9_-]{0,63}$/;
const PROFILE_NAME_PATTERN = /^[a-z][a-z0-9_-]{0,63}$/;
const FLOW_ID_PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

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
  {
    id: "admin-profiles",
    file: "69-admin-profiles.tsx",
    path: "/admin/models/profiles",
    navLabel: null,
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
  grants: {
    caption: "Alias grant list",
    columns: [
      { key: "grant", header: "Grant", rowHeader: true },
      { key: "subject", header: "Subject" },
      { key: "modelAlias", header: "Model alias" },
      { key: "state", header: "State" },
      { key: "action", header: "Action" },
    ],
    emptyTitle: "No alias grants",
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
  profiles: {
    caption: "Profile list",
    columns: [
      { key: "profile", header: "Profile", rowHeader: true },
      { key: "aliases", header: "Aliases" },
      { key: "latest", header: "Latest version" },
    ],
    emptyTitle: "No profiles yet",
  },
  versions: {
    caption: "Profile versions",
    columns: [
      { key: "version", header: "Version", rowHeader: true },
      { key: "modelAlias", header: "Model alias" },
      { key: "params", header: "Parameters" },
      { key: "retries", header: "Schema retries" },
      { key: "mismatch", header: "On journal mismatch" },
      { key: "notes", header: "Notes" },
    ],
    emptyTitle: "No versions",
  },
  confirmations: {
    caption: "Waiting for owner confirmation",
    columns: [
      { key: "change", header: "Change", rowHeader: true },
      { key: "held", header: "Held at" },
      { key: "now", header: "Now" },
      { key: "flags", header: "Flags" },
      { key: "heldBy", header: "Held by" },
      { key: "confirm", header: "Confirm" },
    ],
    emptyTitle: "Nothing waits for this flow",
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

export function profilesAccess(capabilities: ReadonlySet<string>): ProfilesAccess {
  return {
    readProfiles: capabilities.has("read_registry"),
    editProfiles: capabilities.has("edit_profile"),
    readFlows: capabilities.has("read_flow"),
    confirm: capabilities.has("edit_flow"),
  };
}

export function profileFromSearch(search: string): string | null {
  const first = new URLSearchParams(search).get("profile");
  return first !== null && PROFILE_NAME_PATTERN.test(first) ? first : null;
}

export function flowFromSearch(search: string): string | null {
  const first = new URLSearchParams(search).get("flow");
  return first !== null && first.length <= 64 && FLOW_ID_PATTERN.test(first) ? first : null;
}

export function reviewHref(profile: string | null, flowId: string): string {
  const query = new URLSearchParams();
  if (profile !== null) query.set("profile", profile);
  query.set("flow", flowId);
  return `?${query.toString()}`;
}

export function canManageGrants(capabilities: ReadonlySet<string>): boolean {
  return capabilities.has("deploy_policy") && capabilities.has("read_registry");
}
