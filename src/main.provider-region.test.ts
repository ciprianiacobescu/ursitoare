import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import { unregisteredRouteErrors } from "./api/index.ts";
import { listDefinedRoutes } from "./api/route.ts";
import type { AppConfig } from "./config/index.ts";
import type { MainDeps, RunningServer } from "./main.ts";
import { main } from "./main.ts";
import type { LogDestination } from "./observability/index.ts";
import { OPENAPI_FILE, servedOpenApiText } from "../test/support/openapi-docs.ts";

interface Schema {
  type?: unknown;
  properties?: Record<string, unknown>;
  required?: unknown[];
  items?: Schema;
}

interface Operation {
  operationId?: string;
  "x-ursitoare-action"?: string;
  "x-ursitoare-errors"?: string[];
  requestBody?: { content?: { "application/json"?: { schema?: Schema } } };
  responses?: Record<string, { content?: { "application/json"?: { schema?: Schema } } }>;
}

const SILENT: LogDestination = { write(): void {} };
const PROVIDERS = "/api/v1/llm-providers";
const REGION_PATH = `${PROVIDERS}/{id}/region`;

function appConfig(): AppConfig {
  return {
    role: "api",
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

function schemaOf(operation: Operation | undefined, status: string): Schema | undefined {
  return operation?.responses?.[status]?.content?.["application/json"]?.schema;
}

async function documentOf(): Promise<{
  committed: string;
  served: string;
  paths: Record<string, Record<string, Operation>>;
}> {
  let served = "not run";
  await assert.doesNotReject(async () => {
    served = await servedOpenApiText();
  }, "servedOpenApiText answers the rendered document");
  const committed = await readFile(OPENAPI_FILE, "utf8");
  return {
    committed,
    served,
    paths: (JSON.parse(served) as { paths?: Record<string, Record<string, Operation>> }).paths ?? {},
  };
}

test("C-5b13f374 A1 main registers the region route with the provider routes", async () => {
  const kept: FastifyInstance[] = [];
  let running: RunningServer | null = null;
  try {
    running = await resolveMain({
      loadConfig: () => appConfig(),
      destination: SILENT,
      signals: new EventEmitter(),
      exit: (): void => undefined,
      inspectServers: (servers: { public: FastifyInstance }) => {
        kept.push(servers.public);
      },
    } as Partial<MainDeps>);
    assert.ok(running !== null, "main resolves a running server");
    const server = kept[0];
    assert.ok(server !== undefined, "inspectServers kept the public server");
    const routes = listDefinedRoutes(server).filter((route) => route.url.startsWith(PROVIDERS));
    const region = routes.find(
      (route) => route.method === "PUT" && route.url === `${PROVIDERS}/:id/region`,
    );
    assert.ok(region !== undefined, `main defines PUT ${PROVIDERS}/:id/region`);
    assert.equal(region.action, "manage_credentials");
    assert.deepEqual(unregisteredRouteErrors(routes), []);
  } finally {
    await running?.close().catch(() => undefined);
  }
});

test("C-5b13f374 A2 A3 A4 the document lists the region path and the provider members and equals the served text", async () => {
  const { committed, served, paths } = await documentOf();
  assert.equal(committed, served, "the committed document equals the served text");

  const item = paths[REGION_PATH];
  assert.ok(item !== undefined, `the document lists ${REGION_PATH}`);
  assert.deepEqual(Object.keys(item).sort(), ["put"], "the region path has only put");
  const put = item["put"];
  assert.ok(put !== undefined, "the region path carries put");
  assert.equal(put.operationId, "put_api_v1_llm_providers_id_region");
  assert.equal(put["x-ursitoare-action"], "manage_credentials");
  for (const code of [
    "NOT_FOUND",
    "VALIDATION_FAILED",
    "IDEMPOTENCY_IN_PROGRESS",
    "IDEMPOTENCY_KEY_REUSED",
  ]) {
    assert.ok(put["x-ursitoare-errors"]?.includes(code), `the region operation lists ${code}`);
  }
  const answer = schemaOf(put, "200");
  assert.ok(answer !== undefined, "the region operation has a 200 answer");
  assert.deepEqual(Object.keys(answer.properties ?? {}).sort(), [
    "affectedFlows",
    "authorityChange",
    "from",
    "providerId",
    "to",
  ]);
  const affected = (answer.properties ?? {})["affectedFlows"] as Schema | undefined;
  assert.deepEqual(Object.keys(affected?.items?.properties ?? {}).sort(), [
    "diffHash",
    "flags",
    "flowId",
  ]);

  const view = (schemaOf(paths[PROVIDERS]?.["get"], "200")?.properties ?? {})["items"] as
    | Schema
    | undefined;
  assert.deepEqual(Object.keys(view?.items?.properties ?? {}).sort(), [
    "basePath",
    "credential",
    "id",
    "kind",
    "local",
    "noKeyNeeded",
    "origin",
    "region",
    "registeredAt",
    "registeredBy",
    "state",
  ]);
  assert.ok(!(view?.items?.required ?? []).includes("basePath"), "basePath is optional in the view");
  const registerBody = paths[PROVIDERS]?.["post"]?.requestBody?.content?.["application/json"]?.schema;
  assert.deepEqual(registerBody?.properties?.["basePath"], {
    type: "string",
    minLength: 1,
    maxLength: 128,
  });
});
