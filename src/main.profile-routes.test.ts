import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import { unregisteredRouteErrors } from "./api/error-codes.ts";
import { listDefinedRoutes } from "./api/route.ts";
import type { DefinedRoute } from "./api/route.ts";
import type { AppConfig } from "./config/index.ts";
import type { LogDestination } from "./observability/index.ts";
import type { MainDeps, RunningServer } from "./main.ts";
import { main } from "./main.ts";
import { OPENAPI_FILE, servedOpenApiText } from "../test/support/openapi-docs.ts";

interface KeptServers {
  public: FastifyInstance;
  internal: FastifyInstance;
}

interface ProfileRouteRow {
  method: DefinedRoute["method"];
  url: string;
  action: "read_registry" | "edit_profile";
}

const PROFILE_ROUTES: readonly ProfileRouteRow[] = [
  { method: "GET", url: "/api/v1/profiles", action: "read_registry" },
  { method: "GET", url: "/api/v1/profiles/:name", action: "read_registry" },
  { method: "POST", url: "/api/v1/profiles/:name/versions", action: "edit_profile" },
  { method: "PUT", url: "/api/v1/profiles/:name/aliases/:alias", action: "edit_profile" },
];

const OPERATION_IDS: Readonly<Record<string, string>> = {
  "GET /api/v1/profiles": "get_api_v1_profiles",
  "GET /api/v1/profiles/{name}": "get_api_v1_profiles_name",
  "POST /api/v1/profiles/{name}/versions": "post_api_v1_profiles_name_versions",
  "PUT /api/v1/profiles/{name}/aliases/{alias}": "put_api_v1_profiles_name_aliases_alias",
};

const MOVE_ERRORS = [
  "IDEMPOTENCY_IN_PROGRESS",
  "IDEMPOTENCY_KEY_REUSED",
  "NOT_FOUND",
  "OPERATION_REFUSED",
  "VALIDATION_FAILED",
] as const;

const FORBIDDEN_PROPERTY_NAMES = ["prompt", "value", "serviceId", "secret", "token"] as const;

interface OperationDocument {
  paths: Record<string, Record<string, Record<string, unknown> | undefined> | undefined>;
}

function appConfig(): AppConfig {
  return {
    role: "all",
    host: "127.0.0.1",
    port: 0,
    logLevel: "silent",
    publicBaseUrl: "http://127.0.0.1",
    webDist: null,
    shutdownDrainMs: 1000,
    engineKey: null,
    database: { app: null, owner: null },
  };
}

async function resolveMain(deps: Partial<MainDeps>): Promise<RunningServer | null> {
  const results: (RunningServer | null)[] = [];
  await assert.doesNotReject(async () => {
    results.push(await main(deps));
  }, "main must resolve");
  const result = results[0];
  assert.ok(result !== undefined, "main resolved a value");
  return result;
}

function openApiPath(url: string): string {
  return url.replace(/:([A-Za-z0-9_]+)/g, "{$1}");
}

function operationOf(
  document: OperationDocument,
  path: string,
  method: string,
): Record<string, unknown> {
  const item = document.paths[path];
  assert.ok(item !== undefined, `the document lists ${path}`);
  const operation = item[method.toLowerCase()];
  assert.ok(operation !== undefined, `${path} carries the ${method} operation`);
  return operation;
}

function propertyNames(value: unknown, found: Set<string>): void {
  if (Array.isArray(value)) {
    for (const item of value) propertyNames(item, found);
    return;
  }
  if (typeof value !== "object" || value === null) return;
  for (const [key, child] of Object.entries(value)) {
    if (key === "properties" && typeof child === "object" && child !== null) {
      for (const name of Object.keys(child)) found.add(name);
    }
    propertyNames(child, found);
  }
}

test("C-2f264e9f the public document lists the four profile paths", async () => {
  assert.ok(
    existsSync(OPENAPI_FILE),
    "docs/api/openapi.json exists; run pnpm run test test/support/openapi-docs.ts",
  );

  let served = "not run";
  await assert.doesNotReject(async () => {
    served = await servedOpenApiText();
  }, "servedOpenApiText answers the rendered document");

  const committed = await readFile(OPENAPI_FILE, "utf8");
  assert.equal(
    committed,
    served,
    "docs/api/openapi.json differs from the served document; run pnpm run test test/support/openapi-docs.ts",
  );

  const document = JSON.parse(served) as OperationDocument;
  const paths = Object.keys(document.paths ?? {});
  for (const row of PROFILE_ROUTES) {
    const path = openApiPath(row.url);
    assert.ok(paths.includes(path), `the document lists ${path}: ${JSON.stringify(paths)}`);
  }

  for (const [key, expected] of Object.entries(OPERATION_IDS)) {
    const [method, path] = key.split(" ");
    assert.ok(method !== undefined && path !== undefined, `${key} splits`);
    const operation = operationOf(document, path, method);
    assert.equal(operation["operationId"], expected, `${key} carries its operation id`);
    const row = PROFILE_ROUTES.find(
      (candidate) => candidate.method === method && openApiPath(candidate.url) === path,
    );
    assert.ok(row !== undefined, `${key} is one of the four routes`);
    assert.equal(
      operation["x-ursitoare-action"],
      row.action,
      `${key} declares the ${row.action} action`,
    );
  }

  const move = operationOf(document, "/api/v1/profiles/{name}/aliases/{alias}", "PUT");
  const errors = move["x-ursitoare-errors"];
  assert.ok(Array.isArray(errors), "the alias move lists its errors");
  for (const code of MOVE_ERRORS) {
    assert.ok((errors as string[]).includes(code), `the alias move lists ${code}`);
  }

  const names = new Set<string>();
  for (const [key] of Object.entries(OPERATION_IDS)) {
    const [method, path] = key.split(" ");
    assert.ok(method !== undefined && path !== undefined, `${key} splits`);
    propertyNames(operationOf(document, path, method), names);
  }
  for (const forbidden of FORBIDDEN_PROPERTY_NAMES) {
    assert.equal(names.has(forbidden), false, `no profile schema property is named ${forbidden}`);
  }
});

test("C-2f264e9f the four profile routes are defined without a database", async () => {
  const destination: LogDestination = { write(): void {} };
  const exits: number[] = [];
  const kept: KeptServers[] = [];
  let running: RunningServer | null = null;

  try {
    running = await resolveMain({
      loadConfig: () => appConfig(),
      destination,
      signals: new EventEmitter(),
      exit: (code) => {
        exits.push(code);
      },
      inspectServers: (servers) => {
        kept.push(servers);
      },
    });

    assert.ok(running !== null, "main resolves a running server");
    assert.deepEqual(exits, [], "startup did not fail");

    const servers = kept[0];
    assert.ok(servers !== undefined, "inspectServers kept both servers");

    const publicRoutes = listDefinedRoutes(servers.public);
    const profilePaths = new Set(PROFILE_ROUTES.map((row) => openApiPath(row.url)));
    const defined = publicRoutes
      .filter((route) => profilePaths.has(openApiPath(route.url)))
      .map((route) => `${route.method} ${openApiPath(route.url)}`)
      .sort();
    assert.deepEqual(
      defined,
      PROFILE_ROUTES.map((row) => `${row.method} ${openApiPath(row.url)}`).sort(),
      "the four profile method and path pairs are defined",
    );

    const byKey = new Map<string, DefinedRoute>();
    for (const route of publicRoutes) {
      byKey.set(`${route.method} ${route.url}`, route);
    }
    for (const row of PROFILE_ROUTES) {
      const route = byKey.get(`${row.method} ${row.url}`);
      assert.ok(route !== undefined, `the public server defines ${row.method} ${row.url}`);
      assert.equal(route.action, row.action, `${row.method} ${row.url} declares its action`);
      assert.equal(route.auth.kind, "session", `${row.method} ${row.url} is a session route`);
    }

    assert.deepEqual(
      unregisteredRouteErrors([...publicRoutes, ...listDefinedRoutes(servers.internal)]),
      [],
      "every error code of every defined route is registered",
    );

    const documented = JSON.parse(await readFile(OPENAPI_FILE, "utf8")) as OperationDocument;
    for (const row of PROFILE_ROUTES) {
      const path = openApiPath(row.url);
      assert.ok(documented.paths[path] !== undefined, `the committed document lists ${path}`);
    }
  } finally {
    await running?.close().catch(() => undefined);
  }
});
