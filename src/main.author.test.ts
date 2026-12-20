import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import { listDefinedRoutes } from "./api/route.ts";
import type { AppConfig } from "./config/index.ts";
import type { MainDeps, RunningServer } from "./main.ts";
import { main } from "./main.ts";
import { OPENAPI_FILE } from "../test/support/openapi-docs.ts";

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

async function resolveMain(deps: Partial<MainDeps>): Promise<RunningServer> {
  const results: (RunningServer | null)[] = [];
  await assert.doesNotReject(async () => {
    results.push(await main(deps));
  }, "main must resolve without a database");
  const result = results[0];
  assert.ok(result !== undefined, "main resolved a value");
  assert.ok(result !== null, "main resolved a running server");
  return result;
}

test("C-69375455 main defines both author routes as session author_flow routes that need authorization", async () => {
  const kept: { public: FastifyInstance; internal: FastifyInstance }[] = [];
  const exits: number[] = [];
  const running = await resolveMain({
    loadConfig: () => appConfig(),
    destination: { write(): void {} },
    signals: new EventEmitter(),
    exit: (code) => {
      exits.push(code);
    },
    inspectServers: (servers) => {
      kept.push(servers);
    },
  });

  try {
    assert.deepEqual(exits, [], "startup did not fail");
    const servers = kept[0];
    assert.ok(servers !== undefined, "inspectServers kept both servers");

    const routes = listDefinedRoutes(servers.public);
    const underAuthor = routes.filter((route) => route.url.startsWith("/api/v1/author-requests"));
    assert.equal(underAuthor.length, 2, "exactly two routes are defined under /api/v1/author-requests");
    const byKey = new Map(routes.map((route) => [`${route.method} ${route.url}`, route]));
    for (const key of [
      "POST /api/v1/author-requests",
      "POST /api/v1/author-requests/:id/rounds",
    ]) {
      const route = byKey.get(key);
      assert.ok(
        route !== undefined,
        `${key} is a defined route: ${JSON.stringify(routes.map((r) => `${r.method} ${r.url}`))}`,
      );
      assert.deepEqual(route.auth, { kind: "session" }, `${key} uses session authentication`);
      assert.equal(route.action, "author_flow", `${key} checks author_flow`);
    }

    for (const [url, body] of [
      ["/api/v1/author-requests", { flowId: "ap-limit-check", description: "check an amount" }],
      ["/api/v1/author-requests/author_00000000-0000-7000-8000-000000000000/rounds", {}],
    ] as const) {
      const response = await fetch(`${running.url}${url}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      assert.equal(response.status, 503, `POST ${url} answers 503 without a database`);
      const payload = (await response.json()) as { error?: { code?: string } };
      assert.equal(payload.error?.code, "AUTHZ_UNAVAILABLE", `POST ${url} answers AUTHZ_UNAVAILABLE`);
    }
  } finally {
    await running.close().catch(() => undefined);
  }
});

test("C-69375455 the committed OpenAPI document lists both author operations and 79 paths", async () => {
  const text = await readFile(OPENAPI_FILE, "utf8");
  const document = JSON.parse(text) as {
    paths: Record<string, Record<string, { operationId?: string } | undefined>>;
  };
  const paths = Object.keys(document.paths);
  assert.equal(paths.length, 79, `the document lists 79 paths: ${JSON.stringify(paths)}`);

  const first = document.paths["/api/v1/author-requests"]?.["post"];
  assert.equal(first?.operationId, "post_api_v1_author_requests", "the document holds post_api_v1_author_requests");
  const rounds = document.paths["/api/v1/author-requests/{id}/rounds"]?.["post"];
  assert.equal(
    rounds?.operationId,
    "post_api_v1_author_requests_id_rounds",
    "the document holds post_api_v1_author_requests_id_rounds",
  );
});
