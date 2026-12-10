import assert from "node:assert/strict";
import { test } from "node:test";

import { fixedClock } from "../core/index.ts";
import { listAuditEvents } from "../audit/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import {
  getLlmProvider,
  isValidBasePath,
  listLlmProviders,
  registerLlmProvider,
} from "./providers.ts";
import type { LlmProviderInput, LlmProviderRecord } from "./providers.ts";

const CAROL = { kind: "user", id: "u_carol" } as const;
const CLOCK = fixedClock("2026-12-01T10:00:00Z");
const AT = "2026-12-01T10:00:00.000000Z";

const OK_PATHS: readonly string[] = [
  "/api",
  "/openai",
  "/zen",
  "/a.b/c_d~e-f",
  "/...",
  "/.hidden",
  "/a",
  "/" + "a".repeat(127),
];

const BAD_PATHS: readonly string[] = [
  "",
  "/",
  "api",
  "/api/",
  "/api//v1",
  "/a/../b",
  "/..",
  "/.",
  "/a/./b",
  "/../a",
  "/a b",
  "/a?x=1",
  "/a#b",
  "/a%2e%2e/b",
  "/a\\b",
  "/é",
  "/" + "a".repeat(128),
  "/a\n",
];

type PathInput = LlmProviderInput & { basePath?: unknown };
type PathRecord = LlmProviderRecord & { basePath?: unknown };

const OR: PathInput = {
  id: "or",
  kind: "openai_chat",
  origin: "https://openrouter.ai",
  region: "us",
  basePath: "/api",
};

const GQ: PathInput = {
  id: "gq",
  kind: "openai_chat",
  origin: "https://api.groq.com",
  region: "us",
  basePath: "/openai",
};

const CL: PathInput = {
  id: "claude",
  kind: "anthropic",
  origin: "https://api.anthropic.com",
  region: "us",
};

function input(over: Partial<PathInput> = {}): PathInput {
  return { ...CL, ...over };
}

function failure(code: string, details: Record<string, string>): unknown {
  return { name: "LlmError", code, details };
}

function accepts(value: unknown): boolean {
  assert.equal(typeof isValidBasePath, "function");
  let answer: boolean | undefined;
  assert.doesNotThrow(() => {
    answer = isValidBasePath(value);
  });
  assert.ok(answer !== undefined, "isValidBasePath returned");
  return answer as boolean;
}

async function assertLedger(db: TestDatabase): Promise<void> {
  const ledger = await db.ownerPool.query<{ version: number; name: string }>(
    "SELECT version, name FROM ursitoare.schema_migration WHERE version = 645",
  );
  const entry = ledger.rows[0];
  assert.ok(entry !== undefined, "the ledger holds version 645");
  assert.equal(entry.name, "llm_provider_settings");
}

async function register(
  pool: TenantPool,
  ctx: TenantContext,
  value: PathInput,
): Promise<PathRecord> {
  assert.equal(typeof registerLlmProvider, "function");
  let record: LlmProviderRecord | undefined;
  await assert.doesNotReject(async () => {
    record = await registerLlmProvider(pool, ctx, value, CAROL, { clock: CLOCK });
  });
  assert.ok(record !== undefined, "registerLlmProvider returned a record");
  return record as PathRecord;
}

async function attempt(
  pool: TenantPool,
  ctx: TenantContext,
  value: PathInput,
): Promise<unknown> {
  try {
    await registerLlmProvider(pool, ctx, value, CAROL, { clock: CLOCK });
  } catch (error) {
    const e = error as { name?: unknown; code?: unknown; details?: unknown };
    return { name: e.name, code: e.code, details: e.details };
  }
  return {};
}

async function counts(
  pool: TenantPool,
  ctx: TenantContext,
): Promise<{ providers: number; events: number }> {
  return withTenantTx(pool, ctx, async (tx) => {
    const providers = await tx.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM ursitoare.llm_provider",
    );
    const events = await tx.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM ursitoare.audit_event WHERE event_type = 'llm_provider.registered'",
    );
    return { providers: providers.rows[0]?.n ?? -1, events: events.rows[0]?.n ?? -1 };
  });
}

async function registeredEvents(
  pool: TenantPool,
  ctx: TenantContext,
): Promise<{ eventType: string; actor: unknown; target: unknown; payload: unknown }[]> {
  const events = await listAuditEvents(pool, ctx, {
    filter: { eventType: "llm_provider.registered" },
    order: "asc",
    limit: 10,
  });
  return events.map((event) => ({
    eventType: event.eventType,
    actor: event.actor,
    target: event.target,
    payload: event.payload,
  }));
}

test("C-b3d2d14d V1 to V3 the rule accepts the valid paths and refuses every bad value", () => {
  assert.equal(typeof isValidBasePath, "function");
  for (const path of OK_PATHS) {
    assert.equal(accepts(path), true, `the valid path ${JSON.stringify(path)} is accepted`);
  }
  for (const path of BAD_PATHS) {
    assert.equal(accepts(path), false, `the bad path ${JSON.stringify(path)} is refused`);
  }
  for (const value of [7, null, undefined, {}, ["/a"]]) {
    assert.equal(accepts(value), false, `the non-string ${JSON.stringify(value)} is refused`);
  }
});

test("C-b3d2d14d B1 to B5 a base path is registered with its record and event", async () => {
  const db = await withTestDatabase();
  try {
    await assertLedger(db);
    const { a, b } = await seedTwoTenants(db);

    const or = await register(db.appPool, a, OR);
    assert.deepEqual(or, {
      id: "or",
      kind: "openai_chat",
      origin: "https://openrouter.ai",
      local: false,
      region: "us",
      basePath: "/api",
      state: "active",
      noKeyNeeded: false,
      registeredBy: "u_carol",
      registeredAt: AT,
    });

    const claude = await register(db.appPool, a, CL);
    assert.deepEqual(claude, {
      id: "claude",
      kind: "anthropic",
      origin: "https://api.anthropic.com",
      local: false,
      region: "us",
      state: "active",
      noKeyNeeded: false,
      registeredBy: "u_carol",
      registeredAt: AT,
    });
    assert.equal(Object.hasOwn(claude, "basePath"), false);

    const gq = await register(db.appPool, a, GQ);
    assert.deepEqual(gq, {
      id: "gq",
      kind: "openai_chat",
      origin: "https://api.groq.com",
      local: false,
      region: "us",
      basePath: "/openai",
      state: "active",
      noKeyNeeded: false,
      registeredBy: "u_carol",
      registeredAt: AT,
    });

    assert.deepEqual(await registeredEvents(db.appPool, a), [
      {
        eventType: "llm_provider.registered",
        actor: { kind: "user", id: "u_carol" },
        target: { kind: "llm_provider", id: "or" },
        payload: {
          kind: "openai_chat",
          origin: "https://openrouter.ai",
          region: "us",
          local: false,
          basePath: "/api",
        },
      },
      {
        eventType: "llm_provider.registered",
        actor: { kind: "user", id: "u_carol" },
        target: { kind: "llm_provider", id: "claude" },
        payload: {
          kind: "anthropic",
          origin: "https://api.anthropic.com",
          region: "us",
          local: false,
        },
      },
      {
        eventType: "llm_provider.registered",
        actor: { kind: "user", id: "u_carol" },
        target: { kind: "llm_provider", id: "gq" },
        payload: {
          kind: "openai_chat",
          origin: "https://api.groq.com",
          region: "us",
          local: false,
          basePath: "/openai",
        },
      },
    ]);

    assert.equal(typeof listLlmProviders, "function");
    assert.equal(typeof getLlmProvider, "function");
    const listed = (await listLlmProviders(db.appPool, a)) as PathRecord[];
    assert.deepEqual(
      listed.map((provider) => [provider.id, provider.basePath]),
      [
        ["claude", undefined],
        ["gq", "/openai"],
        ["or", "/api"],
      ],
    );
    assert.equal(Object.hasOwn(listed[0] as PathRecord, "basePath"), false);
    assert.deepEqual(await listLlmProviders(db.appPool, b), []);

    assert.deepEqual((await getLlmProvider(db.appPool, a, "or")) as PathRecord, or);
    assert.equal(await getLlmProvider(db.appPool, b, "or"), null);
  } finally {
    await db.close();
  }
});

test("C-b3d2d14d B6 to B8 a bad base path is refused after the existing checks", async () => {
  const db = await withTestDatabase();
  try {
    await assertLedger(db);
    const { a } = await seedTwoTenants(db);

    await register(db.appPool, a, OR);
    await register(db.appPool, a, CL);
    await register(db.appPool, a, GQ);
    assert.deepEqual(await counts(db.ownerPool, a), { providers: 3, events: 3 });

    const expected = failure("LLM_REQUEST_INVALID", { field: "basePath", reason: "bad_value" });
    const cases: PathInput[] = BAD_PATHS.map((path, index) => input({ id: `x${index + 1}`, basePath: path }));
    cases.push(input({ id: "x19", basePath: 7 }));
    for (const value of cases) {
      assert.deepEqual(await attempt(db.appPool, a, value), expected, String(value["id"]));
    }
    assert.deepEqual(await counts(db.ownerPool, a), { providers: 3, events: 3 });

    const ordered: [string, PathInput, unknown][] = [
      [
        "y1",
        input({ id: "y1", region: "EU", basePath: "/a/../b" }),
        failure("LLM_REQUEST_INVALID", { field: "region", reason: "bad_value" }),
      ],
      [
        "y2",
        input({ id: "y2", origin: "https://x.com/api", basePath: "/a/../b" }),
        failure("LLM_ORIGIN_REFUSED", { reason: "path" }),
      ],
      [
        "y3",
        input({ id: "y3", noKeyNeeded: true, basePath: "/a/../b" }),
        failure("LLM_REQUEST_INVALID", { field: "noKeyNeeded", reason: "no_key_needs_ollama" }),
      ],
    ];
    for (const [label, value, answer] of ordered) {
      assert.deepEqual(await attempt(db.appPool, a, value), answer, label);
    }

    const z1 = await register(
      db.appPool,
      a,
      input({ id: "z1", origin: "https://x.com", basePath: "/api" }),
    );
    assert.equal(z1.origin, "https://x.com");
    assert.equal(z1.basePath, "/api");
    assert.deepEqual(await counts(db.ownerPool, a), { providers: 4, events: 4 });
  } finally {
    await db.close();
  }
});
