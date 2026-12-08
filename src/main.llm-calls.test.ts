import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import { unregisteredRouteErrors } from "./api/error-codes.ts";
import { listDefinedRoutes } from "./api/route.ts";
import type { DefinedRoute } from "./api/route.ts";
import type { AppConfig } from "./config/index.ts";
import type { MainDeps, RunningServer } from "./main.ts";
import { main } from "./main.ts";
import type { LogDestination } from "./observability/index.ts";
import { OPENAPI_FILE, servedOpenApiText } from "../test/support/openapi-docs.ts";

interface KeptServers {
  public: FastifyInstance;
  internal: FastifyInstance;
}

const SILENT: LogDestination = { write(): void {} };

const LLM_CALL_URL = "/api/v1/runs/:runId/llm-calls";
const LLM_CALL_PATH = "/api/v1/runs/{runId}/llm-calls";
const LLM_CALL_ERRORS: readonly string[] = [
  "AUTHZ_UNAVAILABLE",
  "CURSOR_INVALID",
  "ENGINE_KEY_REQUIRED",
  "FORBIDDEN",
  "NOT_FOUND",
  "RUNS_UNAVAILABLE",
  "UNAUTHENTICATED",
  "VALIDATION_FAILED",
];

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

async function withServers(
  body: (servers: KeptServers) => Promise<void>,
): Promise<void> {
  const kept: KeptServers[] = [];
  let running: RunningServer | null = null;
  try {
    running = await resolveMain({
      loadConfig: () => appConfig(),
      destination: SILENT,
      signals: new EventEmitter(),
      exit: () => undefined,
      inspectServers: (servers) => {
        kept.push(servers);
      },
    });
    assert.ok(running !== null, "main resolves a running server");
    const servers = kept[0];
    assert.ok(servers !== undefined, "inspectServers kept both servers");
    await body(servers);
  } finally {
    await running?.close().catch(() => undefined);
  }
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  assert.ok(
    typeof value === "object" && value !== null && !Array.isArray(value),
    `${label} is an object`,
  );
  return value as Record<string, unknown>;
}

test("C-28f96270 main defines exactly the llm-calls route", async () => {
  await withServers(async (servers) => {
    const publicRoutes = listDefinedRoutes(servers.public);
    const internalRoutes = listDefinedRoutes(servers.internal);

    const calls = publicRoutes.filter((route) => route.url.includes("llm-calls"));
    assert.equal(
      calls.length,
      1,
      `the public server defines exactly one llm-calls route: ${JSON.stringify(
        calls.map((route) => `${route.method} ${route.url}`),
      )}`,
    );

    const route: DefinedRoute | undefined = calls[0];
    assert.ok(route !== undefined, `the public server defines ${LLM_CALL_URL}`);
    assert.equal(route.method, "GET", `${LLM_CALL_URL} is a GET route`);
    assert.equal(route.url, LLM_CALL_URL, "the llm-calls route url");
    assert.deepEqual(route.auth, { kind: "session" }, `${LLM_CALL_URL} is a session route`);
    assert.equal(route.action, "read_run", `${LLM_CALL_URL} declares its action`);
    assert.deepEqual(route.errors, LLM_CALL_ERRORS, `${LLM_CALL_URL} declares its errors`);

    assert.deepEqual(
      unregisteredRouteErrors([...publicRoutes, ...internalRoutes]),
      [],
      "every error code of every defined route is registered",
    );
  });
});

test("C-28f96270 the OpenAPI document lists the llm-calls operation and view", async () => {
  const committed = await readFile(OPENAPI_FILE, "utf8");

  let served = "not run";
  await assert.doesNotReject(async () => {
    served = await servedOpenApiText();
  }, "servedOpenApiText answers the rendered document");
  assert.equal(
    committed,
    served,
    "docs/api/openapi.json differs from the served document; run pnpm run test test/support/openapi-docs.ts",
  );

  const document = JSON.parse(committed) as { paths?: Record<string, unknown> };
  const paths = document.paths ?? {};
  const pathItem = asRecord(paths[LLM_CALL_PATH], `the document lists ${LLM_CALL_PATH}`);
  const operation = asRecord(pathItem["get"], `${LLM_CALL_PATH} carries the get operation`);
  assert.equal(
    operation["operationId"],
    "get_api_v1_runs_runId_llm_calls",
    `${LLM_CALL_PATH} operation id`,
  );
  assert.equal(
    operation["x-ursitoare-action"],
    "read_run",
    `${LLM_CALL_PATH} action`,
  );

  const responses = asRecord(operation["responses"], `${LLM_CALL_PATH} responses`);
  const ok = asRecord(responses["200"], `${LLM_CALL_PATH} 200 response`);
  const content = asRecord(ok["content"], `${LLM_CALL_PATH} 200 content`);
  const json = asRecord(content["application/json"], `${LLM_CALL_PATH} 200 json`);
  const body = asRecord(json["schema"], `${LLM_CALL_PATH} 200 schema`);
  const properties = asRecord(body["properties"], `${LLM_CALL_PATH} 200 properties`);
  const items = asRecord(properties["items"], `${LLM_CALL_PATH} items`);
  const itemProperties = asRecord(items["properties"], `${LLM_CALL_PATH} item properties`);
  assert.equal(
    Object.keys(itemProperties).length,
    25,
    `the llm-call view has 25 members: ${JSON.stringify(Object.keys(itemProperties))}`,
  );

  const attempts = asRecord(itemProperties["attempts"], `${LLM_CALL_PATH} attempts`);
  const attemptItems = asRecord(attempts["items"], `${LLM_CALL_PATH} attempt items`);
  const attemptProperties = asRecord(
    attemptItems["properties"],
    `${LLM_CALL_PATH} attempt properties`,
  );
  assert.equal(
    Object.keys(attemptProperties).length,
    7,
    `an attempt has 7 members: ${JSON.stringify(Object.keys(attemptProperties))}`,
  );
});

test("C-28f96270 main registers the llm-calls route after the decision routes", async () => {
  const source = await readFile(new URL("./main.ts", import.meta.url), "utf8");

  const marker = "registerLlmCallRoutes(server, {";
  const occurrences = source.split(marker).length - 1;
  assert.equal(occurrences, 1, `src/main.ts calls ${marker} exactly once`);

  const after = source.indexOf("registerRunDecisionRoutes(server, {");
  assert.ok(after >= 0, "src/main.ts calls registerRunDecisionRoutes(server, {");
  assert.ok(
    source.indexOf(marker) > after,
    "src/main.ts registers the llm-calls route after the decision routes",
  );
});
