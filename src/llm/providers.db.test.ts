import assert from "node:assert/strict";
import { test } from "node:test";

import { fixedClock } from "../core/index.ts";
import { listAuditEvents } from "../audit/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import {
  getLlmProvider,
  listLlmProviders,
  registerLlmProvider,
  registerLlmProviderTx,
} from "./providers.ts";
import type { LlmProviderInput } from "./providers.ts";

const CAROL = { kind: "user", id: "u_carol" } as const;
const CLOCK = fixedClock("2026-12-01T10:00:00Z");
const AT = "2026-12-01T10:00:00.000000Z";

const P1: LlmProviderInput = {
  id: "claude",
  kind: "anthropic",
  origin: "https://api.anthropic.com",
  region: "us",
};

const P2: LlmProviderInput = {
  id: "ollama_local",
  kind: "ollama",
  origin: "http://ollama:11434",
  local: true,
  region: "local",
  noKeyNeeded: true,
};

const P3: LlmProviderInput = {
  id: "gpt",
  kind: "openai_chat",
  origin: "https://api.openai.com/",
  region: "eu",
};

function input(over: Partial<LlmProviderInput> = {}): LlmProviderInput {
  return {
    id: "r_extra",
    kind: "anthropic",
    origin: "https://api.anthropic.com",
    region: "us",
    ...over,
  };
}

function failure(code: string, details: Record<string, string>): unknown {
  return { name: "LlmError", code, details };
}

async function attempt(
  pool: TenantPool,
  ctx: TenantContext,
  over: Partial<LlmProviderInput>,
): Promise<unknown> {
  try {
    await registerLlmProvider(pool, ctx, input(over), CAROL, { clock: CLOCK });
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

test("C-f44fb44a a provider is registered with its audit event, rolled back with it and read per tenant", async () => {
  const db = await withTestDatabase();
  try {
    const { a, b } = await seedTwoTenants(db);

    let r1: unknown;
    await assert.doesNotReject(async () => {
      r1 = await registerLlmProvider(db.appPool, a, P1, CAROL, { clock: CLOCK });
    });
    assert.deepEqual(r1, {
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

    let r3: unknown;
    await assert.doesNotReject(async () => {
      r3 = await registerLlmProvider(db.appPool, a, P3, CAROL, { clock: CLOCK });
    });
    assert.deepEqual(r3, {
      id: "gpt",
      kind: "openai_chat",
      origin: "https://api.openai.com",
      local: false,
      region: "eu",
      state: "active",
      noKeyNeeded: false,
      registeredBy: "u_carol",
      registeredAt: AT,
    });

    let r2: unknown;
    await assert.doesNotReject(async () => {
      r2 = await registerLlmProvider(db.appPool, a, P2, CAROL, { clock: CLOCK });
    });
    assert.deepEqual(r2, {
      id: "ollama_local",
      kind: "ollama",
      origin: "http://ollama:11434",
      local: true,
      region: "local",
      state: "active",
      noKeyNeeded: true,
      registeredBy: "u_carol",
      registeredAt: AT,
    });

    assert.deepEqual(await registeredEvents(db.appPool, a), [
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
        target: { kind: "llm_provider", id: "gpt" },
        payload: {
          kind: "openai_chat",
          origin: "https://api.openai.com",
          region: "eu",
          local: false,
        },
      },
      {
        eventType: "llm_provider.registered",
        actor: { kind: "user", id: "u_carol" },
        target: { kind: "llm_provider", id: "ollama_local" },
        payload: {
          kind: "ollama",
          origin: "http://ollama:11434",
          region: "local",
          local: true,
        },
      },
    ]);

    await assert.rejects(
      withTenantTx(db.appPool, a, async (tx) => {
        await registerLlmProviderTx(tx, a, input({ id: "gone" }), CAROL, { clock: CLOCK });
        throw new Error("abort");
      }),
      { message: "abort" },
    );
    assert.deepEqual(await counts(db.ownerPool, a), { providers: 3, events: 3 });

    assert.deepEqual(
      (await listLlmProviders(db.appPool, a)).map((provider) => provider.id),
      ["claude", "gpt", "ollama_local"],
    );
    assert.deepEqual(await listLlmProviders(db.appPool, b), []);

    assert.deepEqual(await getLlmProvider(db.appPool, a, "gpt"), r3);
    assert.equal(await getLlmProvider(db.appPool, b, "gpt"), null);
    assert.equal(await getLlmProvider(db.appPool, a, "nope"), null);

    assert.deepEqual(
      (await listLlmProviders(db.appPool, a)).map((provider) => provider.region),
      ["us", "eu", "local"],
    );
  } finally {
    await db.close();
  }
});

test("C-2b56c722 a registration is refused with its code and writes nothing", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    await assert.doesNotReject(async () => {
      await registerLlmProvider(db.appPool, a, P1, CAROL, { clock: CLOCK });
    });
    const before = await counts(db.ownerPool, a);
    assert.deepEqual(before, { providers: 1, events: 1 });

    const rows: [string, Partial<LlmProviderInput>, unknown][] = [
      ["R1", { origin: "http://localhost:11434" }, failure("LLM_ORIGIN_REFUSED", { reason: "scheme" })],
      ["R2", { origin: "https://x/y" }, failure("LLM_ORIGIN_REFUSED", { reason: "path" })],
      ["R3", { origin: "http://10.0.0.5" }, failure("LLM_ORIGIN_REFUSED", { reason: "scheme" })],
      [
        "R4",
        { origin: "http://localhost:11434", local: true },
        failure("LLM_ORIGIN_REFUSED", { reason: "loopback" }),
      ],
      ["R5", { origin: "https://u:p@x.com" }, failure("LLM_ORIGIN_REFUSED", { reason: "credentials" })],
      ["R6", { origin: "not a url" }, failure("LLM_ORIGIN_REFUSED", { reason: "not_url" })],
      ["R7", { origin: "ftp://x" }, failure("LLM_ORIGIN_REFUSED", { reason: "scheme" })],
      [
        "R8",
        { noKeyNeeded: true },
        failure("LLM_REQUEST_INVALID", { field: "noKeyNeeded", reason: "no_key_needs_ollama" }),
      ],
      ["R9", { id: "Bad" }, failure("LLM_REQUEST_INVALID", { field: "id", reason: "bad_value" })],
      [
        "R10",
        { kind: "gemini" as LlmProviderInput["kind"] },
        failure("LLM_REQUEST_INVALID", { field: "kind", reason: "bad_value" }),
      ],
      [
        "R11",
        { region: "EU" },
        failure("LLM_REQUEST_INVALID", { field: "region", reason: "bad_value" }),
      ],
      ["R12", { id: "claude" }, failure("LLM_PROVIDER_EXISTS", { id: "claude" })],
    ];

    for (const [label, over, expected] of rows) {
      assert.deepEqual(await attempt(db.appPool, a, over), expected, label);
    }

    assert.deepEqual(await counts(db.ownerPool, a), before);
    assert.deepEqual(
      (await listLlmProviders(db.appPool, a)).map((provider) => provider.id),
      ["claude"],
    );
    assert.equal((await registeredEvents(db.appPool, a)).length, 1);

    let accepted: unknown;
    await assert.doesNotReject(async () => {
      accepted = await registerLlmProvider(
        db.appPool,
        a,
        input({ id: "x2", kind: "ollama", origin: "http://10.0.0.5", local: true }),
        CAROL,
        { clock: CLOCK },
      );
    });
    assert.deepEqual(accepted, {
      id: "x2",
      kind: "ollama",
      origin: "http://10.0.0.5",
      local: true,
      region: "us",
      state: "active",
      noKeyNeeded: false,
      registeredBy: "u_carol",
      registeredAt: AT,
    });
    assert.deepEqual(await counts(db.ownerPool, a), { providers: 2, events: 2 });
  } finally {
    await db.close();
  }
});
