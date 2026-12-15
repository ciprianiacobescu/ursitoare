import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import { listDefinedRoutes } from "./api/route.ts";
import type { AppConfig } from "./config/index.ts";
import type { LogDestination } from "./observability/index.ts";
import type { MainDeps, RunningServer } from "./main.ts";
import { main } from "./main.ts";
import { OPENAPI_FILE, servedOpenApiText } from "../test/support/openapi-docs.ts";

interface KeptServers {
  public: FastifyInstance;
  internal: FastifyInstance;
}

interface Operation {
  "x-ursitoare-action"?: unknown;
}

interface Document {
  paths?: Record<string, Record<string, Operation | undefined> | undefined>;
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

const OPERATIONS: readonly { method: string; url: string; action: string }[] = [
  { method: "GET", url: "/api/v1/context-sources", action: "read_context" },
  { method: "POST", url: "/api/v1/context-sources", action: "register_context_source" },
  {
    method: "GET",
    url: "/api/v1/context-sources/:id",
    action: "register_context_source",
  },
  {
    method: "POST",
    url: "/api/v1/context-sources/:id/versions",
    action: "register_context_source",
  },
  {
    method: "POST",
    url: "/api/v1/context-sources/:id/retire",
    action: "register_context_source",
  },
];

test("C-e49ae606 main registers the five context source operations with their actions", async () => {
  const exits: number[] = [];
  const kept: KeptServers[] = [];
  let running: RunningServer | null = null;

  try {
    running = await resolveMain({
      loadConfig: () => appConfig(),
      destination: { write(): void {} } satisfies LogDestination,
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
    const routes = [
      ...listDefinedRoutes(servers.public),
      ...listDefinedRoutes(servers.internal),
    ];

    for (const wanted of OPERATIONS) {
      const route = routes.find(
        (candidate) => candidate.method === wanted.method && candidate.url === wanted.url,
      );
      assert.ok(route !== undefined, `the engine defines ${wanted.method} ${wanted.url}`);
      assert.equal(
        route.action,
        wanted.action,
        `${wanted.method} ${wanted.url} declares ${wanted.action}`,
      );
    }
  } finally {
    await running?.close().catch(() => undefined);
  }
});

test("C-e49ae606 the committed document equals the served text and lists the context source paths", async () => {
  assert.ok(
    existsSync(OPENAPI_FILE),
    "docs/api/openapi.json exists; run node test/support/openapi-docs.ts",
  );

  let served = "not run";
  await assert.doesNotReject(async () => {
    served = await servedOpenApiText();
  }, "servedOpenApiText answers the rendered document");

  const committed = await readFile(OPENAPI_FILE, "utf8");
  assert.equal(
    committed,
    served,
    "docs/api/openapi.json differs from the served document; run node test/support/openapi-docs.ts",
  );

  const document = JSON.parse(served) as Document;
  const paths = document.paths;
  assert.ok(paths !== undefined, "the served document holds paths");

  const list = paths["/api/v1/context-sources"];
  assert.ok(list !== undefined, "the document lists /api/v1/context-sources");
  assert.equal(list["get"]?.["x-ursitoare-action"], "read_context", "the list reads");
  assert.equal(
    list["post"]?.["x-ursitoare-action"],
    "register_context_source",
    "the create registers",
  );

  const detail = paths["/api/v1/context-sources/{id}"];
  assert.ok(detail !== undefined, "the document lists /api/v1/context-sources/{id}");
  assert.equal(
    detail["get"]?.["x-ursitoare-action"],
    "register_context_source",
    "the detail registers",
  );

  const versions = paths["/api/v1/context-sources/{id}/versions"];
  assert.ok(versions !== undefined, "the document lists /api/v1/context-sources/{id}/versions");
  assert.equal(
    versions["post"]?.["x-ursitoare-action"],
    "register_context_source",
    "the version post registers",
  );

  const retire = paths["/api/v1/context-sources/{id}/retire"];
  assert.ok(retire !== undefined, "the document lists /api/v1/context-sources/{id}/retire");
  assert.equal(
    retire["post"]?.["x-ursitoare-action"],
    "register_context_source",
    "the retire post registers",
  );
});
