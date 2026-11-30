import { createPool } from "../../../src/db/index.ts";
import { bindSinkTokens, ensureDefaultTenant } from "../../../src/tenancy/index.ts";
import { freePort } from "../pg.ts";
import { E2E_TENANT_NAME, databaseApi } from "./database-part.ts";
import { egressApi } from "./egress-part.ts";
import { E2eStackError } from "./part.ts";
import type { E2eStackPart, PartContext, PartHandle } from "./part.ts";

function missing(): E2eStackError {
  return new E2eStackError("STACK_PART_MISSING", "the internal part has not started", {
    part: "internal",
  });
}

function portOf(origin: string): number | undefined {
  try {
    const port = Number(new URL(origin).port);
    return Number.isInteger(port) && port > 0 ? port : undefined;
  } catch {
    return undefined;
  }
}

async function pickPort(context: PartContext): Promise<number> {
  const reserved = new Set<number>();
  for (const origin of [context.engineOrigin, context.controlOrigin]) {
    const port = portOf(origin);
    if (port !== undefined) {
      reserved.add(port);
    }
  }
  for (;;) {
    const port = await freePort();
    if (!reserved.has(port)) {
      return port;
    }
  }
}

async function start(context: PartContext): Promise<PartHandle> {
  const port = await pickPort(context);
  return {
    env: {
      URSITOARE_INTERNAL_PORT: String(port),
      URSITOARE_AUDIT_SINK: "enabled",
    },
    api: { origin: `http://127.0.0.1:${port}` },
    close: async (): Promise<void> => undefined,
  };
}

async function seed(context: PartContext): Promise<void> {
  const { fake } = egressApi(context.handles);
  const pool = createPool(databaseApi(context.handles).ownerUrl, { max: 1 });
  try {
    const tenant = await ensureDefaultTenant(pool, E2E_TENANT_NAME);
    await bindSinkTokens(pool, tenant, {
      broker: fake.brokerServiceToken,
      proxy: fake.proxyServiceToken,
    });
  } finally {
    await pool.end();
  }
}

export const internalPart: E2eStackPart = {
  name: "internal",
  start,
  seed,
};

export function internalApi(handles: ReadonlyMap<string, PartHandle>): { origin: string } {
  const handle = handles.get("internal");
  const port = handle?.env["URSITOARE_INTERNAL_PORT"];
  if (port === undefined) {
    throw missing();
  }
  return { origin: `http://127.0.0.1:${port}` };
}
