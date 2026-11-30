// The engine's and the owner job's loaders accept the environment the compose file sets.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { loadAdminDatabase } from "../../src/config/admin.ts";
import { loadConfig } from "../../src/config/index.ts";
import type { AppConfig } from "../../src/config/index.ts";
import { readCompose } from "./compose.ts";

type Obj = Record<string, unknown>;

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: unknown };

const REPO = join(import.meta.dirname, "..", "..");
const COMPOSE_FILE = join(REPO, "deploy", "compose.yaml");

const APP_URL = "postgres://ursitoare_app@postgres:5432/ursitoare?sslmode=disable";
const OWNER_URL = "postgres://ursitoare_owner@postgres:5432/ursitoare?sslmode=disable";
const ADMIN_URL = "postgres://postgres@postgres:5432/ursitoare?sslmode=disable";

const ENGINE_VIEW: Record<string, unknown> = {
  role: "all",
  host: "0.0.0.0",
  port: 8080,
  internalPort: 8090,
  publicBaseUrl: "http://127.0.0.1:8080",
  appUrl: APP_URL,
  issuer: "http://localhost:8180/realms/ursitoare",
  clientId: "ursitoare-engine",
  broker: "http://mintkey-broker:8083",
  proxy: "http://mintkey-proxy:8086",
  vault: "http://mintkey-vault:8084",
  identity: "svcid_ursitoare",
  engineKey: 64,
  auditSink: { enabled: true },
};

const SECRET_CHARS: Record<string, string> = {
  engine_key: "a",
  kek: "b",
  signing_seed: "c",
  mk_issue_token: "d",
  mk_proxy_token: "e",
  mk_broker_token: "f",
  mk_vault_proxy_token: "0",
  mk_vault_writer_token: "1",
  db_superuser_password: "2",
  db_owner_password: "3",
  db_app_password: "4",
  db_keycloak_password: "5",
  oidc_client_secret: "6",
  keycloak_admin_password: "7",
  first_user_password: "8",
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

function environmentOf(doc: unknown, service: string): Record<string, string> {
  const services = asObject(asObject(doc).services);
  const found = services[service];
  assert.ok(found, `the compose file has no service ${service}`);
  const environment = asObject(found).environment;
  assert.equal(Array.isArray(environment), false, `the ${service} environment is a list`);
  const raw = asObject(environment);
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    assert.equal(typeof value, "string", `the ${service} environment value ${key} is not a string`);
    result[key] = value as string;
  }
  return result;
}

function interpolate(value: string, vars: Readonly<Record<string, string>>): string {
  return value.replace(
    /\$\{([A-Za-z_][A-Za-z0-9_]*)(?::([-?])([^}]*))?\}/g,
    (
      _match: string,
      name: string,
      operator: string | undefined,
      argument: string | undefined,
    ): string => {
      const has = Object.prototype.hasOwnProperty.call(vars, name);
      const current = has ? vars[name] : undefined;
      if (operator === "?") {
        if (current === undefined || current === "") {
          throw new Error(`${name}: ${argument ?? ""}`);
        }
        return current;
      }
      if (operator === "-") {
        return current === undefined || current === "" ? (argument ?? "") : current;
      }
      return current ?? "";
    },
  );
}

function interpolated(
  doc: unknown,
  service: string,
  vars: Readonly<Record<string, string>>,
): Record<string, string> {
  const raw = environmentOf(doc, service);
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    result[key] = interpolate(value, vars);
  }
  return result;
}

function readSecret(path: string): string {
  const name = path.startsWith("/run/secrets/") ? path.slice("/run/secrets/".length) : "";
  const character = SECRET_CHARS[name];
  if (character === undefined) {
    throw new Error(`unexpected secret path ${path}`);
  }
  return character.repeat(64) + "\n";
}

function engineView(config: AppConfig): Record<string, unknown> {
  return {
    role: config.role,
    host: config.host,
    port: config.port,
    internalPort: config.internalPort,
    publicBaseUrl: config.publicBaseUrl,
    appUrl: config.database.app?.url ?? null,
    issuer: config.oidc?.issuer ?? null,
    clientId: config.oidc?.clientId ?? null,
    broker: config.egress?.brokerUrl ?? null,
    proxy: config.egress?.proxyUrl ?? null,
    vault: config.egress?.vault?.url ?? null,
    identity: config.egress?.vault?.identity ?? null,
    engineKey: config.engineKey?.reveal().length ?? 0,
    auditSink: config.auditSink ?? null,
  };
}

function thrownMessage(call: () => unknown): string {
  try {
    call();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  assert.fail("the call did not throw");
}

test("C-7cc5a8ba the engine environment is the engine view and follows the ports", () => {
  assert.equal(typeof readCompose, "function");

  const parsed = attempt(() => readCompose());
  assert.equal(existsSync(COMPOSE_FILE), true);
  const doc = valueOf(parsed);

  const defaultEnv = interpolated(doc, "ursitoare", {});
  const config = loadConfig(defaultEnv, readSecret);
  assert.deepEqual(engineView(config), ENGINE_VIEW);
  assert.equal(defaultEnv.URSITOARE_OIDC_BACKCHANNEL_URL, "http://keycloak:8080");

  const moved: Record<string, string> = {
    URSITOARE_HTTP_PORT: "18080",
    KEYCLOAK_HTTP_PORT: "18180",
    KC_URSITOARE_ORGANIZATION: "",
    KC_URSITOARE_CLIENT_SECRET: "test-client-secret",
    KC_URSITOARE_FIRST_USER: "owner",
    KC_URSITOARE_FIRST_PASSWORD: "test-first-password",
    KC_DB_PASSWORD: "test-db-password",
    KC_BOOTSTRAP_ADMIN_USERNAME: "admin",
    KC_BOOTSTRAP_ADMIN_PASSWORD: "test-admin-password",
  };
  const movedConfig = loadConfig(interpolated(doc, "ursitoare", moved), readSecret);
  assert.deepEqual(engineView(movedConfig), {
    ...ENGINE_VIEW,
    publicBaseUrl: "http://127.0.0.1:18080",
    issuer: "http://localhost:18180/realms/ursitoare",
  });

  const keycloakEnv = interpolated(doc, "keycloak", moved);
  assert.equal(keycloakEnv.KC_HOSTNAME, "http://localhost:18180");
  assert.equal(
    keycloakEnv.KC_URSITOARE_REDIRECT_URI,
    "http://127.0.0.1:18080/auth/oidc/callback",
  );
  assert.equal(keycloakEnv.KC_URSITOARE_POST_LOGOUT_URI, "http://127.0.0.1:18080/sign-in");
  const ownerJobEnv = interpolated(doc, "owner-job", moved);
  assert.equal(ownerJobEnv.OWNER_JOB_ISSUER, "http://localhost:18180/realms/ursitoare");
});

test("C-8bffa5f9 the owner job environment loads and refuses a bare app URL", () => {
  assert.equal(typeof readCompose, "function");

  const parsed = attempt(() => readCompose());
  assert.equal(existsSync(COMPOSE_FILE), true);
  const doc = valueOf(parsed);

  const env = interpolated(doc, "owner-job", {});
  assert.equal(env.OWNER_JOB_TENANT_NAME, "Home");
  assert.equal(env.OWNER_JOB_ORGANIZATION, "home");

  const config = loadConfig(env, readSecret);
  assert.equal(config.database.app?.url, APP_URL);
  assert.equal(config.database.owner?.url, OWNER_URL);
  assert.equal(config.database.app?.password?.reveal().length, 64);
  assert.equal(config.database.owner?.password?.reveal().length, 64);
  assert.equal(config.oidc, undefined);
  assert.equal(config.egress, undefined);

  const admin = loadAdminDatabase(env, readSecret);
  assert.equal(admin.url, ADMIN_URL);
  assert.equal(admin.password?.reveal().length, 64);

  const withoutUrl = { ...env };
  delete withoutUrl.URSITOARE_DATABASE_URL;
  assert.equal(
    thrownMessage(() => loadConfig(withoutUrl, readSecret)),
    "URSITOARE_DATABASE_PASSWORD_FILE: set only together with URSITOARE_DATABASE_URL",
  );

  const withBareOwnerPassword = { ...env, URSITOARE_DATABASE_OWNER_PASSWORD: "x" };
  assert.equal(
    thrownMessage(() => loadConfig(withBareOwnerPassword, readSecret)),
    "URSITOARE_DATABASE_OWNER_PASSWORD: secrets are read only from files; set URSITOARE_DATABASE_OWNER_PASSWORD_FILE",
  );
});
