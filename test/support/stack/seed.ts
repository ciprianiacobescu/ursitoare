// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { createDefaultRegistry, runCli } from "../../../src/cli/index.ts";
import { createPool } from "../../../src/db/index.ts";
import { setGroupMapping } from "../../../src/identity/index.ts";
import { importCatalogue } from "../../../src/registry/index.ts";
import { findTenantByName, withTenantTx } from "../../../src/tenancy/index.ts";
import { readCatalogueDocument } from "../catalogue/document.ts";
import { readCompose } from "../../deploy/compose.ts";
import { fixtureSurface } from "../tool-surface.ts";
import type { StackControlOptions } from "./control.ts";
import { StackLoginError, signInThroughKeycloak } from "./keycloak-login.ts";
import type { StackSession } from "./keycloak-login.ts";
import { readUsers } from "./project.ts";
import type { OverlayUser } from "./project.ts";
import { resetEngineDatabase, stackResetDeps } from "./reset.ts";
import type { ResetDeps } from "./reset.ts";

export interface StackSeed {
  tenants: readonly { name: string; organization: string; sink: boolean; bootstrapAdmin: boolean }[];
  catalogue: string;
  team: string;
  groupMaps: readonly { group: string; roleId: string | null; teamId: string | null }[];
  tenantMaps: readonly { tenant: string; group: string; roleId: string }[];
  toolServer: { id: "acme"; origin: "https://tools.fake.test" };
  llmToolServers: readonly {
    id: "invoices" | "erp";
    refs: readonly string[];
    untrustedResult: Readonly<Record<string, boolean>>;
  }[];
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
  llmToolServers: [
    { id: "invoices", refs: ["invoices.get@1"], untrustedResult: {} },
    {
      id: "erp",
      refs: ["erp.lookup_vendor@1", "erp.create_payment@1"],
      untrustedResult: { "erp.lookup_vendor@1": false, "erp.create_payment@1": false },
    },
  ],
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
  for (const server of seed.llmToolServers) {
    steps.push({
      kind: "api",
      as: "carol",
      method: "POST",
      path: "/api/v1/tool-servers",
      body: {
        id: server.id,
        adapter: "fixture",
        origin: seed.toolServer.origin,
        local: false,
        surface: fixtureSurface(server.refs, { untrustedResult: server.untrustedResult }),
      },
    });
    steps.push({
      kind: "api",
      as: "carol",
      method: "POST",
      path: "/api/v1/credentials",
      body: {
        toolServerId: server.id,
        authScheme: "API_KEY_HEADER",
        headerName: "x-fake-tools-key",
        value: "stack-seed-key",
      },
    });
  }
  return steps;
}

export class SeedError extends Error {
  readonly step: string;
  readonly reason: string;

  constructor(step: string, reason: string) {
    super(`seed failed at step ${step} (${reason})`);
    this.name = "SeedError";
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

type ApiMethod = "GET" | "POST" | "PUT" | "DELETE";

function codeOf(error: unknown): string | null {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string" && code.length > 0) {
      return code;
    }
  }
  return null;
}

function commandName(argv: readonly SeedArg[]): string {
  const first = typeof argv[0] === "string" ? argv[0] : "seed";
  if (first === "admin") {
    const second = typeof argv[1] === "string" ? argv[1] : "";
    return second === "" ? "admin" : `admin ${second}`;
  }
  return first;
}

function cliReason(stderr: string): string {
  for (const line of stderr.split("\n")) {
    const match = /^([A-Z][A-Z0-9_]+): /.exec(line);
    if (match?.[1] !== undefined) {
      return match[1];
    }
  }
  return "unknown";
}

function tenantNameOf(argv: readonly string[]): string | undefined {
  const index = argv.indexOf("--name");
  return index === -1 ? undefined : argv[index + 1];
}

function tenantIdFrom(output: string, name: string): string | undefined {
  for (const line of output.split("\n")) {
    const match = /^tenant (\S+) "(.*)" (?:created|unchanged)$/.exec(line);
    if (match?.[1] !== undefined && match[2] === name) {
      return match[1];
    }
  }
  return undefined;
}

function readOwnerPassword(ownerEnv: Readonly<Record<string, string>>): string {
  const path = ownerEnv["URSITOARE_DATABASE_OWNER_PASSWORD_FILE"];
  const url = ownerEnv["URSITOARE_DATABASE_OWNER_URL"];
  if (path === undefined || path === "" || url === undefined || url === "") {
    throw new SeedError("owner password", "unreadable");
  }
  let password: string;
  try {
    password = readFileSync(path, "utf8").replace(/\r?\n$/, "");
  } catch {
    throw new SeedError("owner password", "unreadable");
  }
  if (password.trim() === "") {
    throw new SeedError("owner password", "unreadable");
  }
  return password;
}

async function signInCarol(deps: SeedDeps): Promise<StackSession> {
  const carol = deps.users["carol"];
  if (carol === undefined) {
    throw new SeedError("sign-in carol", "no_user");
  }
  let session: StackSession;
  try {
    session = await signInThroughKeycloak({
      engineOrigin: deps.engineOrigin,
      username: carol.username,
      password: carol.password,
      ...(deps.fetch === undefined ? {} : { fetch: deps.fetch }),
    });
  } catch (error) {
    const reason =
      error instanceof StackLoginError ? error.code : (codeOf(error) ?? "STACK_LOGIN_FAILED");
    throw new SeedError("sign-in carol", reason);
  }
  for (const capability of carol.capabilities) {
    if (!session.capabilities.includes(capability)) {
      throw new SeedError("roles carol", `missing_${capability}`);
    }
  }
  return session;
}

export async function seedStack(deps: SeedDeps): Promise<{ steps: number }> {
  const plan = seedPlan(STACK_SEED, deps.issuer);
  const password = readOwnerPassword(deps.ownerEnv);
  const ownerUrl = deps.ownerEnv["URSITOARE_DATABASE_OWNER_URL"] ?? "";
  let pool: ReturnType<typeof createPool>;
  try {
    pool = createPool(
      { url: ownerUrl, password: { reveal: () => password } },
      { max: 2, applicationName: "ursitoare-stack-seed" },
    );
  } catch {
    throw new SeedError("owner password", "unreadable");
  }

  const tenantIds = new Map<string, string>();
  let session: StackSession | null = null;
  try {
    for (const step of plan) {
      if (step.kind === "cli") {
        const name = commandName(step.argv);
        const argv: string[] = [];
        for (const arg of step.argv) {
          if (typeof arg === "string") {
            argv.push(arg);
            continue;
          }
          const id = tenantIds.get(arg.tenantIdOf);
          if (id === undefined) {
            throw new SeedError(name, "unknown");
          }
          argv.push(id);
        }
        const stdout: string[] = [];
        const stderr: string[] = [];
        const code = await runCli(argv, {
          env: deps.ownerEnv,
          stdout: { write: (text: string): void => { stdout.push(text); } },
          stderr: { write: (text: string): void => { stderr.push(text); } },
          registry: createDefaultRegistry(),
        });
        if (code !== 0) {
          throw new SeedError(name, cliReason(stderr.join("")));
        }
        if (name === "tenant-create") {
          const tenantName = tenantNameOf(argv);
          if (tenantName !== undefined) {
            const id = tenantIdFrom(stdout.join(""), tenantName);
            if (id !== undefined) {
              tenantIds.set(tenantName, id);
            }
          }
        }
        continue;
      }

      if (step.kind === "catalogue") {
        try {
          const tenant = await findTenantByName(pool, step.tenant);
          if (tenant === null) {
            throw new SeedError("catalogue", "unknown");
          }
          await importCatalogue(pool, tenant, readCatalogueDocument().blocks, {
            kind: "system",
            id: "stack-seed",
          });
        } catch (error) {
          if (error instanceof SeedError) {
            throw error;
          }
          throw new SeedError("catalogue", codeOf(error) ?? "unknown");
        }
        continue;
      }

      if (step.kind === "groupmap") {
        try {
          const tenant = await findTenantByName(pool, step.tenant);
          if (tenant === null) {
            throw new SeedError("groupmap", "unknown");
          }
          await withTenantTx(pool, tenant, (tx) =>
            setGroupMapping(
              tx,
              tenant,
              { issuer: deps.issuer, group: step.group, roleId: step.roleId },
              { kind: "operator", name: "stack-seed" },
            ),
          );
        } catch (error) {
          if (error instanceof SeedError) {
            throw error;
          }
          throw new SeedError("groupmap", codeOf(error) ?? "unknown");
        }
        continue;
      }

      if (session === null) {
        session = await signInCarol(deps);
      }
      const stepName = `${step.method} ${step.path}`;
      let result: { status: number; body: unknown };
      try {
        result = await session.request(step.method as ApiMethod, step.path, step.body);
      } catch (error) {
        throw new SeedError(stepName, codeOf(error) ?? "unknown");
      }
      if ((result.status >= 200 && result.status < 300) || result.status === 409) {
        continue;
      }
      throw new SeedError(stepName, `http_${result.status}`);
    }
  } finally {
    await pool.end().catch(() => undefined);
  }

  return { steps: plan.length };
}

const OWNER_ENV_NAMES = [
  "URSITOARE_DATABASE_OWNER_URL",
  "URSITOARE_DATABASE_OWNER_PASSWORD_FILE",
  "URSITOARE_DATABASE_URL",
  "URSITOARE_DATABASE_PASSWORD_FILE",
  "URSITOARE_AUDIT_SINK_BROKER_TOKEN_FILE",
  "URSITOARE_AUDIT_SINK_PROXY_TOKEN_FILE",
] as const;

function ownerEnvFromCompose(dir: string): Record<string, string> {
  const document = readCompose();
  const services =
    typeof document === "object" && document !== null
      ? (document as { services?: unknown }).services
      : undefined;
  const owner =
    typeof services === "object" && services !== null
      ? (services as Record<string, unknown>)["owner-job"]
      : undefined;
  const environment =
    typeof owner === "object" && owner !== null
      ? (owner as { environment?: unknown }).environment
      : undefined;
  if (typeof environment !== "object" || environment === null || Array.isArray(environment)) {
    throw new SeedError("settings", "unreadable");
  }
  const entries = environment as Record<string, unknown>;
  const ownerEnv: Record<string, string> = {};
  for (const name of OWNER_ENV_NAMES) {
    const value = entries[name];
    if (typeof value !== "string") {
      throw new SeedError("settings", "unreadable");
    }
    ownerEnv[name] = value.replaceAll("/run/secrets/", `${join(dir, "secrets")}/`);
  }
  return ownerEnv;
}

export function stackSeedDeps(dir: string): SeedDeps {
  let ownerEnv: Record<string, string>;
  try {
    ownerEnv = ownerEnvFromCompose(dir);
  } catch (error) {
    if (error instanceof SeedError) {
      throw error;
    }
    throw new SeedError("settings", "unreadable");
  }
  return {
    ownerEnv,
    engineOrigin: "http://127.0.0.1:8080",
    issuer: STACK_ISSUER,
    users: readUsers(dir),
  };
}

export function stackControlOptions(
  dir: string,
  hooks?: {
    reset?: (deps: ResetDeps) => Promise<unknown>;
    seed?: (deps: SeedDeps) => Promise<unknown>;
  },
): StackControlOptions {
  const resetHook = hooks?.reset ?? resetEngineDatabase;
  const seedHook = hooks?.seed ?? seedStack;
  return {
    async reset(): Promise<void> {
      let resetDeps: ResetDeps;
      let seedDeps: SeedDeps;
      try {
        resetDeps = stackResetDeps(dir);
        seedDeps = stackSeedDeps(dir);
      } catch {
        throw new SeedError("settings", "unreadable");
      }
      await resetHook(resetDeps);
      await seedHook(seedDeps);
    },
    users(): Readonly<Record<string, OverlayUser>> {
      return readUsers(dir);
    },
  };
}
