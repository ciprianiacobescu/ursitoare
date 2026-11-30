// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { StackControlOptions } from "./control.ts";
import type { OverlayUser } from "./project.ts";
import type { ResetDeps } from "./reset.ts";
import { fixtureSurface } from "../tool-surface.ts";

export interface StackSeed {
  tenants: readonly { name: string; organization: string; sink: boolean; bootstrapAdmin: boolean }[];
  catalogue: string;
  team: string;
  groupMaps: readonly { group: string; roleId: string | null; teamId: string | null }[];
  tenantMaps: readonly { tenant: string; group: string; roleId: string }[];
  toolServer: { id: "acme"; origin: "https://tools.fake.test" };
}

export const STACK_SEED: StackSeed = {
  tenants: [
    { name: "E2E tenant", organization: "org-a", sink: true, bootstrapAdmin: true },
    { name: "Tenant B", organization: "org-b", sink: false, bootstrapAdmin: false },
  ],
  catalogue: "E2E tenant",
  team: "finance",
  groupMaps: [
    { group: "ursitoare-authors", roleId: "author", teamId: null },
    { group: "ursitoare-approvers", roleId: "approver", teamId: null },
    { group: "team-finance", roleId: null, teamId: "finance" },
  ],
  tenantMaps: [{ tenant: "Tenant B", group: "ursitoare-authors", roleId: "author" }],
  toolServer: { id: "acme", origin: "https://tools.fake.test" },
};

export const STACK_ISSUER: string = "http://localhost:8180/realms/ursitoare";

export type SeedArg = string | { tenantIdOf: string };

export type SeedStep =
  | { kind: "cli"; argv: readonly SeedArg[] }
  | { kind: "catalogue"; tenant: string }
  | { kind: "groupmap"; tenant: string; group: string; roleId: string }
  | { kind: "api"; as: "carol"; method: string; path: string; body: unknown };


export function seedPlan(seed: StackSeed, issuer: string): SeedStep[] {
  const steps: SeedStep[] = [];
  for (const tenant of seed.tenants) {
    steps.push({ kind: "cli", argv: ["tenant-create", "--name", tenant.name] });
    steps.push({
      kind: "cli",
      argv: ["tenant-idp", "--tenant-name", tenant.name, "--issuer", issuer, "--organization", tenant.organization],
    });
  }
  for (const tenant of seed.tenants) {
    if (tenant.sink) {
      steps.push({ kind: "cli", argv: ["tenant-sink", "--tenant-name", tenant.name] });
    }
  }
  for (const tenant of seed.tenants) {
    if (tenant.bootstrapAdmin) {
      steps.push({
        kind: "cli",
        argv: ["admin", "bootstrap-admin", "--tenant", { tenantIdOf: tenant.name }, "--issuer", issuer, "--operator", "stack-seed"],
      });
    }
  }
  if (seed.catalogue !== "") {
    steps.push({ kind: "catalogue", tenant: seed.catalogue });
  }
  for (const map of seed.tenantMaps) {
    steps.push({ kind: "groupmap", tenant: map.tenant, group: map.group, roleId: map.roleId });
  }
  steps.push({ kind: "api", as: "carol", method: "POST", path: "/api/v1/teams", body: { teamId: seed.team } });
  for (const map of seed.groupMaps) {
    const body: Record<string, unknown> = { issuer, group: map.group };
    if (map.roleId !== null) body.roleId = map.roleId;
    if (map.teamId !== null) body.teamId = map.teamId;
    steps.push({ kind: "api", as: "carol", method: "PUT", path: "/api/v1/idp-group-map", body });
  }
  const surface = fixtureSurface(["erp.lookup_vendor@1", "erp.create_payment@1"], {
    untrustedResult: { "erp.lookup_vendor@1": false, "erp.create_payment@1": false },
  });
  steps.push({
    kind: "api",
    as: "carol",
    method: "POST",
    path: "/api/v1/tool-servers",
    body: {
      id: seed.toolServer.id,
      adapter: "fixture",
      origin: seed.toolServer.origin,
      local: false,
      surface,
    },
  });
  steps.push({
    kind: "api",
    as: "carol",
    method: "POST",
    path: "/api/v1/credentials",
    body: {
      toolServerId: seed.toolServer.id,
      authScheme: "API_KEY_HEADER",
      headerName: "x-fake-tools-key",
      value: "stack-seed-key",
    },
  });
  return steps;
}

export class SeedError extends Error {
  readonly step: string;
  readonly reason: string;

  constructor(step: string, reason: string) {
    super("");
    this.step = step;
    this.reason = reason;
  }
}

export interface SeedDeps {
  ownerEnv: Readonly<Record<string, string>>;
  engineOrigin: string;
  issuer: string;
  users: Readonly<Record<string, OverlayUser>>;
  fetch?: typeof fetch;
}

export async function seedStack(_deps: SeedDeps): Promise<{ steps: number }> {
  throw new Error("not implemented");
}

export function stackSeedDeps(_dir: string): SeedDeps {
  throw new Error("not implemented");
}

export function stackControlOptions(
  _dir: string,
  _hooks?: {
    reset?: (deps: ResetDeps) => Promise<unknown>;
    seed?: (deps: SeedDeps) => Promise<unknown>;
  },
): StackControlOptions {
  throw new Error("not implemented");
}
