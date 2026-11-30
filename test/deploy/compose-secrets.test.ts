// The engine holds no owner credential and no sink token; every secret is a SECRET_FILES name (rows S1 to S7 and the readers document).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { ENV_KEYS, SECRET_FILES } from "../../src/cli/init-secrets.ts";
import { composeProblems, readCompose } from "./compose.ts";
import { readRealmTemplate, realmPlaceholders } from "./realm.ts";

type Obj = Record<string, unknown>;

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: unknown };

type Row = { name: string; edit: (doc: Obj) => void; problems: string[] };

const REPO = join(import.meta.dirname, "..", "..");
const COMPOSE_FILE = join(REPO, "deploy", "compose.yaml");

const OPTS = {
  realmPlaceholders: realmPlaceholders(readRealmTemplate()),
  secretFiles: SECRET_FILES.map((file) => file.name),
};

function attempt<T>(call: () => T): Attempt<T> {
  try {
    return { ok: true, value: call() };
  } catch (error) {
    return { ok: false, thrown: error };
  }
}

function valueOf<T>(result: Attempt<T>): T {
  if (!result.ok) {
    assert.fail(`the call threw: ${String(result.thrown)}`);
  }
  return result.value;
}

function asObject(value: unknown): Obj {
  assert.equal(typeof value, "object", `expected an object, got ${typeof value}`);
  assert.notEqual(value, null);
  return value as Obj;
}

function servicesOf(doc: unknown): Record<string, Obj> {
  return asObject(asObject(doc).services) as Record<string, Obj>;
}

function serviceOf(doc: unknown, name: string): Obj {
  const service = servicesOf(doc)[name];
  assert.ok(service, `the compose file has no service ${name}`);
  return service;
}

function environmentOf(doc: unknown, name: string): Obj {
  return asObject(serviceOf(doc, name).environment);
}

function clone(base: Obj): Obj {
  return structuredClone(base);
}

const ROWS: Row[] = [
  {
    name: "S1",
    edit: (doc) => {
      environmentOf(doc, "ursitoare").URSITOARE_DATABASE_OWNER_URL = "postgres://o@postgres/x";
    },
    problems: ["ursitoare: holds the owner variable URSITOARE_DATABASE_OWNER_URL"],
  },
  {
    name: "S2",
    edit: (doc) => {
      environmentOf(doc, "ursitoare").URSITOARE_DATABASE_ADMIN_PASSWORD_FILE =
        "/run/secrets/db_superuser_password";
    },
    problems: [
      "ursitoare: holds the owner variable URSITOARE_DATABASE_ADMIN_PASSWORD_FILE",
      "ursitoare: URSITOARE_DATABASE_ADMIN_PASSWORD_FILE reads /run/secrets/db_superuser_password, which the service does not mount",
    ],
  },
  {
    name: "S3",
    edit: (doc) => {
      environmentOf(doc, "ursitoare").URSITOARE_AUDIT_SINK_BROKER_TOKEN_FILE = "/run/secrets/mk_broker_token";
      const secrets = serviceOf(doc, "ursitoare").secrets as unknown[];
      secrets.push("mk_broker_token");
    },
    problems: [
      "ursitoare: holds the owner variable URSITOARE_AUDIT_SINK_BROKER_TOKEN_FILE",
      "ursitoare: mounts the unexpected secret mk_broker_token",
    ],
  },
  {
    name: "S4",
    edit: (doc) => {
      const secrets = serviceOf(doc, "ursitoare").secrets as unknown[];
      secrets.push("db_superuser_password");
    },
    problems: ["ursitoare: mounts the unexpected secret db_superuser_password"],
  },
  {
    name: "S5",
    edit: (doc) => {
      delete environmentOf(doc, "owner-job").URSITOARE_DATABASE_URL;
    },
    problems: [
      "owner-job: environment lacks URSITOARE_DATABASE_URL",
      "owner-job: URSITOARE_DATABASE_PASSWORD_FILE has no URSITOARE_DATABASE_URL",
    ],
  },
  {
    name: "S6",
    edit: (doc) => {
      const secrets = serviceOf(doc, "postgres").secrets as unknown[];
      secrets.push("kek");
    },
    problems: ["postgres: mounts the unexpected secret kek"],
  },
  {
    name: "S7",
    edit: (doc) => {
      serviceOf(doc, "owner-job").ports = ["9000:9000"];
    },
    problems: ["owner-job: publishes 9000:9000"],
  },
];

test("C-876e5004 the engine holds no owner credential and no sink token", () => {
  assert.equal(typeof readCompose, "function");
  assert.equal(typeof composeProblems, "function");

  const parsed = attempt(() => readCompose());
  assert.equal(existsSync(COMPOSE_FILE), true);
  const doc = valueOf(parsed);

  const engineEnv = environmentOf(doc, "ursitoare");
  const engineOwnerish = Object.keys(engineEnv).filter((name) =>
    name.includes("OWNER") || name.includes("ADMIN") || name.includes("SINK_"),
  );
  assert.deepEqual(engineOwnerish, []);
  assert.equal(engineEnv.URSITOARE_AUDIT_SINK, "enabled");

  const engineSecrets = [...(serviceOf(doc, "ursitoare").secrets as string[])].sort();
  const ownerSecrets = [...(serviceOf(doc, "owner-job").secrets as string[])].sort();
  const postgresSecrets = [...(serviceOf(doc, "postgres").secrets as string[])].sort();
  assert.deepEqual(engineSecrets, [
    "db_app_password",
    "engine_key",
    "mk_issue_token",
    "mk_vault_writer_token",
    "oidc_client_secret",
  ]);
  assert.deepEqual(ownerSecrets, [
    "db_app_password",
    "db_owner_password",
    "db_superuser_password",
    "mk_broker_token",
    "mk_proxy_token",
  ]);
  assert.deepEqual(postgresSecrets, ["db_keycloak_password", "db_superuser_password"]);

  assert.deepEqual(serviceOf(doc, "owner-job").networks, ["app"]);

  const ownerEnv = environmentOf(doc, "owner-job");
  const ownerMatched = Object.keys(ownerEnv)
    .filter((name) => name.includes("OWNER_URL") || name.includes("ADMIN_URL") || name.includes("SINK_"))
    .sort();
  assert.deepEqual(ownerMatched, [
    "URSITOARE_AUDIT_SINK_BROKER_TOKEN_FILE",
    "URSITOARE_AUDIT_SINK_PROXY_TOKEN_FILE",
    "URSITOARE_DATABASE_ADMIN_URL",
    "URSITOARE_DATABASE_OWNER_URL",
  ]);

  for (const row of ROWS) {
    const copy = clone(asObject(valueOf(attempt(() => readCompose()))));
    row.edit(copy);
    const reported = attempt(() => composeProblems(copy, OPTS));
    const problems = valueOf(reported);
    assert.deepEqual(problems, row.problems, `${row.name}: ${JSON.stringify(problems)}`);
  }
});

test("C-d74009de readers match the secret table", () => {
  assert.equal(typeof readCompose, "function");
  assert.equal(typeof composeProblems, "function");

  const parsed = attempt(() => readCompose());
  assert.equal(existsSync(COMPOSE_FILE), true);
  const doc = valueOf(parsed);

  const services = servicesOf(doc);
  for (const [serviceName, service] of Object.entries(services)) {
    if (!isRecord(service)) continue;
    const svc = asObject(service);
    const env = isRecord(svc.environment) ? svc.environment : {};
    const mounts = Array.isArray(svc.secrets) ? svc.secrets.map((s) => String(s)) : [];
    for (const [variable, value] of Object.entries(env)) {
      if (typeof value !== "string") continue;
      const match = /^\/run\/secrets\/(.+)$/.exec(value);
      if (!match) continue;
      const secretName = match[1] as string;
      assert.ok(variable.endsWith("_FILE"), `${serviceName}: ${variable} is not a _FILE variable`);
      const spec = SECRET_FILES.find((file) => file.name === secretName);
      assert.ok(spec, `${serviceName}: ${secretName} is not a SECRET_FILES name`);
      assert.ok(
        spec.readers.includes(variable),
        `${serviceName}: ${variable} is not a reader of ${secretName}`,
      );
      assert.ok(
        mounts.includes(secretName),
        `${serviceName}: ${variable} reads /run/secrets/${secretName}, which the service does not mount`,
      );
    }
  }

  const allEnvKeys = new Set<string>();
  for (const service of Object.values(services)) {
    if (!isRecord(service) || !isRecord(service.environment)) continue;
    for (const key of Object.keys(service.environment)) allEnvKeys.add(key);
  }
  const unsetReaders: string[] = [];
  for (const spec of SECRET_FILES) {
    for (const reader of spec.readers) {
      if (!allEnvKeys.has(reader)) unsetReaders.push(reader);
    }
  }
  assert.deepEqual(unsetReaders, []);

  const noReaderNames = SECRET_FILES.filter((file) => file.readers.length === 0).map((file) => file.name);
  assert.deepEqual(noReaderNames, ["db_keycloak_password", "keycloak_admin_password", "first_user_password"]);

  const allMounts = new Set<string>();
  for (const service of Object.values(services)) {
    if (!isRecord(service) || !Array.isArray(service.secrets)) continue;
    for (const secret of service.secrets) allMounts.add(String(secret));
  }
  assert.equal(allMounts.has("keycloak_admin_password"), false);
  assert.equal(allMounts.has("first_user_password"), false);

  const keycloakEnv = environmentOf(doc, "keycloak");
  for (const key of ENV_KEYS) {
    const value = keycloakEnv[key];
    if (
      key === "KC_URSITOARE_CLIENT_SECRET" ||
      key === "KC_URSITOARE_FIRST_USER" ||
      key === "KC_URSITOARE_FIRST_PASSWORD"
    ) {
      assert.match(String(value), new RegExp(`^\\$\\{${key}:\\?`));
    } else {
      assert.equal(value, `\${${key}}`);
    }
  }

  const declaredNames = Object.keys(asObject((doc as Obj).secrets));
  assert.deepEqual(declaredNames, SECRET_FILES.map((file) => file.name));

  const base = asObject(valueOf(attempt(() => readCompose())));
  const mutated = clone(base);
  environmentOf(mutated, "ursitoare").URSITOARE_ENGINE_KEY_FILE = "/run/secrets/kek";
  const secrets = asObject(mutated.secrets);
  secrets.extra_secret = { file: "./secrets/extra_secret" };
  secrets.kek = { file: "./secrets/other" };
  delete secrets.engine_key;

  const problems = valueOf(attempt(() => composeProblems(mutated, OPTS)));
  assert.deepEqual(problems, [
    "secrets: engine_key is not declared",
    "secrets: kek is not file ./secrets/kek",
    "secrets: extra_secret is not a SECRET_FILES name",
    "ursitoare: mounts the undeclared secret engine_key",
    "ursitoare: URSITOARE_ENGINE_KEY_FILE reads /run/secrets/kek, which the service does not mount",
  ]);
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
