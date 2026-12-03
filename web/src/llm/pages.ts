// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { DataTableSpec } from "../kit/data/data-table.ts";

export const LLM_PAGES: readonly {
  id: string;
  file: string;
  path: string;
  navLabel: string | null;
  capability: string;
}[] = [];

export const LLM_TITLES: { models: string; profiles: string } = {
  models: "Models · Ursitoare",
  profiles: "Profiles · Ursitoare",
};

export const LLM_TABLES: Readonly<Record<string, DataTableSpec>> = {};

export interface ModelsAccess {
  readProviders: boolean;
  manageProviders: boolean;
  editModels: boolean;
}

export function modelsAccess(_capabilities: ReadonlySet<string>): ModelsAccess {
  throw new Error("not implemented");
}

export function providerIdFromSearch(_search: string): string | null {
  throw new Error("not implemented");
}

export function aliasFromSearch(_search: string): string | null {
  throw new Error("not implemented");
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
