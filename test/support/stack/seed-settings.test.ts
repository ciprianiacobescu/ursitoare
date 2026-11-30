import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { parse } from "yaml";

import { SECRET_FILES } from "../../../src/cli/init-secrets.ts";
import { readCompose } from "../../deploy/compose.ts";
import { readUsers } from "./project.ts";
import type { OverlayUser } from "./project.ts";
import { SeedError, stackControlOptions, stackSeedDeps } from "./seed.ts";
import type { SeedDeps } from "./seed.ts";
import { stackResetDeps } from "./reset.ts";
import type { ResetDeps } from "./reset.ts";

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: unknown };

function attempt<T>(call: () => T): Attempt<T> {
  try {
    return { ok: true, value: call() };
  } catch (error) {
    return { ok: false, thrown: error };
  }
}

function valueOf<T>(result: Attempt<T>): T {
  if (!result.ok) {
    const detail =
      result.thrown instanceof Error
        ? `${result.thrown.name}: ${result.thrown.message}`
        : String(result.thrown);
    assert.fail(`expected the call to resolve, but it threw ${detail}`);
  }
  return result.value;
}

async function thrownOf(call: () => Promise<unknown>): Promise<unknown> {
  try {
    await call();
  } catch (error) {
    return error;
  }
  assert.fail("expected the call to reject");
}

function asRecord(value: unknown): Record<string, unknown> {
  assert.ok(typeof value === "object" && value !== null && !Array.isArray(value));
  return value as Record<string, unknown>;
}

function environmentOf(document: unknown, service: string): Record<string, string> {
  const services = asRecord(asRecord(document).services);
  const entry = asRecord(services[service]);
  const environment = asRecord(entry.environment);
  const result: Record<string, string> = {};
  for (const [name, value] of Object.entries(environment)) {
    if (typeof value === "string") result[name] = value;
  }
  return result;
}

function envValue(environment: Record<string, string>, name: string): string {
  const value = environment[name];
  assert.ok(value !== undefined, `the environment holds ${name}`);
  return value;
}

function resolved(value: string): string {
  return value.replace(/\$\{[A-Za-z_][A-Za-z0-9_]*:-([^}]*)\}/g, (_match, fallback: string) => fallback);
}

const OWNER_ENV_NAMES = [
  "URSITOARE_DATABASE_OWNER_URL",
  "URSITOARE_DATABASE_OWNER_PASSWORD_FILE",
  "URSITOARE_DATABASE_URL",
  "URSITOARE_DATABASE_PASSWORD_FILE",
  "URSITOARE_AUDIT_SINK_BROKER_TOKEN_FILE",
  "URSITOARE_AUDIT_SINK_PROXY_TOKEN_FILE",
] as const;

function expectedOwnerEnv(dir: string): Record<string, string> {
  return {
    URSITOARE_DATABASE_OWNER_URL: "postgres://ursitoare_owner@postgres:5432/ursitoare?sslmode=disable",
    URSITOARE_DATABASE_OWNER_PASSWORD_FILE: join(dir, "secrets", "db_owner_password"),
    URSITOARE_DATABASE_URL: "postgres://ursitoare_app@postgres:5432/ursitoare?sslmode=disable",
    URSITOARE_DATABASE_PASSWORD_FILE: join(dir, "secrets", "db_app_password"),
    URSITOARE_AUDIT_SINK_BROKER_TOKEN_FILE: join(dir, "secrets", "mk_broker_token"),
    URSITOARE_AUDIT_SINK_PROXY_TOKEN_FILE: join(dir, "secrets", "mk_proxy_token"),
  };
}

const OLD_ALICE: OverlayUser = {
  username: "alice",
  password: "pw-alice",
  displayName: "Alice Example",
  tenantName: "E2E tenant",
  organization: "org-a",
  groups: ["ursitoare-authors"],
  capabilities: ["test_flow"],
};

const OLD_CAROL: OverlayUser = {
  username: "carol",
  password: "pw-carol",
  displayName: "Carol Example",
  tenantName: "E2E tenant",
  organization: "org-a",
  groups: ["ursitoare-admins"],
  capabilities: ["manage_users_roles"],
};

function writeUsers(dir: string, users: readonly OverlayUser[]): void {
  const document = Object.fromEntries(users.map((user) => [user.username, user]));
  writeFileSync(join(dir, "users.json"), `${JSON.stringify(document)}\n`);
}

test("C-d91866cf the seed settings match", async (t) => {
  assert.equal(typeof stackSeedDeps, "function");
  assert.equal(typeof stackControlOptions, "function");
  assert.equal(typeof SeedError, "function");

  const dir = mkdtempSync(join(tmpdir(), "seed-settings-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeUsers(dir, [OLD_ALICE, OLD_CAROL]);

  // No secrets/ exists yet: the settings only name the files, they do not read them.
  const deps = valueOf(attempt(() => stackSeedDeps(dir)));
  assert.deepEqual(deps.ownerEnv, expectedOwnerEnv(dir));

  const composeOwnerEnv = environmentOf(readCompose(), "owner-job");
  const fromCompose: Record<string, string> = {};
  for (const name of OWNER_ENV_NAMES) {
    const value = envValue(composeOwnerEnv, name);
    fromCompose[name] = value.replaceAll("/run/secrets/", `${join(dir, "secrets")}/`);
  }
  assert.deepEqual(deps.ownerEnv, fromCompose);

  const secretNames = new Set(SECRET_FILES.map((spec) => spec.name));
  const secretPrefix = `${join(dir, "secrets")}/`;
  for (const name of OWNER_ENV_NAMES) {
    const value = envValue(deps.ownerEnv, name);
    if (value.startsWith(secretPrefix)) {
      assert.equal(
        secretNames.has(value.slice(secretPrefix.length)),
        true,
        `${name} names a SECRET_FILES secret`,
      );
    }
  }

  const engineEnv = environmentOf(readCompose(), "ursitoare");
  const overlay = parse(readFileSync("deploy/compose.e2e.yaml", "utf8")) as unknown;
  const runnerEnv = environmentOf(overlay, "runner");

  assert.equal(deps.engineOrigin, "http://127.0.0.1:8080");
  assert.equal(deps.engineOrigin, resolved(envValue(engineEnv, "URSITOARE_PUBLIC_BASE_URL")));
  assert.equal(deps.engineOrigin, resolved(envValue(runnerEnv, "E2E_BASE_URL")));
  assert.equal(deps.issuer, "http://localhost:8180/realms/ursitoare");
  assert.equal(deps.issuer, resolved(envValue(engineEnv, "URSITOARE_OIDC_ISSUER")));
  const controlUrl = new URL(envValue(runnerEnv, "E2E_STACK_CONTROL_URL"));
  assert.equal(controlUrl.protocol, "http:");
  assert.equal(controlUrl.hostname, "127.0.0.1");
  assert.equal(controlUrl.port, "39181");
  assert.deepEqual(deps.users, readUsers(dir));

  mkdirSync(join(dir, "secrets"), { recursive: true });
  writeFileSync(join(dir, "secrets", "db_superuser_password"), "SUPER-fixture\n");
  writeFileSync(join(dir, "secrets", "db_owner_password"), "OWNER-fixture\n");

  const order: string[] = [];
  let resetArg: ResetDeps | undefined;
  let seedArg: SeedDeps | undefined;
  const opts = valueOf(
    attempt(() =>
      stackControlOptions(dir, {
        reset: async (reset: ResetDeps) => {
          order.push("reset");
          resetArg = reset;
        },
        seed: async (seed: SeedDeps) => {
          order.push("seed");
          seedArg = seed;
        },
      }),
    ),
  );

  await assert.doesNotReject(() => opts.reset());
  assert.deepEqual(order, ["reset", "seed"]);
  assert.deepEqual(resetArg, stackResetDeps(dir));
  assert.deepEqual(seedArg, stackSeedDeps(dir));

  assert.deepEqual(opts.users(), readUsers(dir));
  const newAlice: OverlayUser = { ...OLD_ALICE, password: "pw-alice-new" };
  writeUsers(dir, [newAlice, OLD_CAROL]);
  assert.deepEqual(opts.users(), readUsers(dir));
  assert.notDeepEqual(opts.users(), deps.users);

  const failure = { step: "create" };
  let seedRan = false;
  const failing = valueOf(
    attempt(() =>
      stackControlOptions(dir, {
        reset: async () => {
          throw failure;
        },
        seed: async () => {
          seedRan = true;
        },
      }),
    ),
  );
  const rejected = await thrownOf(() => failing.reset());
  assert.deepEqual(rejected, failure);
  assert.equal(seedRan, false);

  const emptyDir = mkdtempSync(join(tmpdir(), "seed-settings-empty-"));
  t.after(() => rmSync(emptyDir, { recursive: true, force: true }));
  writeUsers(emptyDir, [OLD_ALICE, OLD_CAROL]);
  const missingOrder: string[] = [];
  const missing = valueOf(
    attempt(() =>
      stackControlOptions(emptyDir, {
        reset: async () => {
          missingOrder.push("reset");
        },
        seed: async () => {
          missingOrder.push("seed");
        },
      }),
    ),
  );
  const missingThrown = await thrownOf(() => missing.reset());
  assert.ok(missingThrown instanceof SeedError, "the missing secrets reject SeedError");
  assert.equal(missingThrown.step, "settings");
  assert.equal(missingThrown.reason, "unreadable");
  assert.equal(missingThrown.message, "seed failed at step settings (unreadable)");
  assert.deepEqual(missingOrder, []);

  for (const message of [missingThrown.message, String(rejected)]) {
    assert.equal(message.includes("SUPER-fixture"), false, "no message holds the superuser password");
    assert.equal(message.includes("OWNER-fixture"), false, "no message holds the owner password");
  }
});
