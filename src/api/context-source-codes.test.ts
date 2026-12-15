import assert from "node:assert/strict";
import { test } from "node:test";

import { fixedClock, sequentialIds } from "../core/index.ts";
import { createLogger, noopTracer } from "../observability/index.ts";
import type { LogDestination } from "../observability/index.ts";
import { registerContextSourceRoutes } from "./context-source-routes.ts";
import { ERROR_CODES, isRegisteredCode, unregisteredRouteErrors } from "./error-codes.ts";
import { listDefinedRoutes } from "./route.ts";
import { buildServer } from "./server.ts";

const silentDestination: LogDestination = { write(): void {} };

test("C-d41222e5 the context source code is registered and its routes list registered codes", async () => {
  assert.deepEqual(ERROR_CODES.CONTEXT_SOURCE_RETIRED, {
    status: 409,
    message: "The context source is retired",
  });
  assert.equal(
    isRegisteredCode("CONTEXT_SOURCE_RETIRED"),
    true,
    "isRegisteredCode(CONTEXT_SOURCE_RETIRED)",
  );

  const server = await buildServer({
    version: "0.0.0",
    ids: sequentialIds(100),
    logger: createLogger({ level: "silent", destination: silentDestination }),
    tracer: noopTracer,
  });
  try {
    assert.doesNotThrow(() => {
      registerContextSourceRoutes(server, {
        pool: null,
        clock: fixedClock("2026-12-10T09:00:00Z"),
        ids: sequentialIds(0),
        engineKey: null,
      });
    }, "registerContextSourceRoutes");
    const routes = listDefinedRoutes(server);
    assert.equal(routes.length, 6, "the health route and the five context-source routes are defined");
    assert.deepEqual(unregisteredRouteErrors(routes), [], "every declared code is registered");
  } finally {
    await server.close();
  }
});
