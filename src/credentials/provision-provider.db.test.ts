import assert from "node:assert/strict";
import { test } from "node:test";

import { fixedClock, sequentialIds } from "../core/index.ts";
import { Secret } from "../config/index.ts";
import { GatewayError } from "../gateway/index.ts";
import { createVaultWriter } from "../gateway/vault.ts";
import type { PutCredentialInput, VaultWriter } from "../gateway/vault.ts";
import { registerLlmProvider } from "../llm/providers.ts";
import type { LlmProviderInput } from "../llm/providers.ts";
import { createLogger } from "../observability/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { startFakeEgress } from "../../test/support/fake-egress/index.ts";
import type { FakeEgress } from "../../test/support/fake-egress/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { provisionCredential } from "./provision.ts";
import { CredentialsError } from "./types.ts";
import type { CredentialDeps, CredentialRecord } from "./types.ts";

assert.equal(typeof provisionCredential, "function");
assert.equal(typeof registerLlmProvider, "function");

const ORIGIN = "https://tools.fake.test";
const NOW = "2026-12-01T10:00:00Z";
const AT = "2026-12-01T10:00:00.000000Z";
const TA = "d7f4eeba-9f57-8892-b4bb-591d220496d4";
const SVC1 = "00000000-0000-7000-8000-000000000001";
const SVC3 = "00000000-0000-7000-8000-000000000003";
const SVC5 = "00000000-0000-7000-8000-000000000005";
const CRED2 = "cred_00000000-0000-7000-8000-000000000002";
const CRED4 = "cred_00000000-0000-7000-8000-000000000004";
const CRED6 = "cred_00000000-0000-7000-8000-000000000006";
const CAROL = { kind: "user", id: "u_carol" } as const;
const API = "API_KEY_HEADER";
const BEARER = "BEARER_TOKEN";
const KEY_HEADER = "x-api-key";
const KEY_VALUE = "llm-secret-" + "3b9d";
const KV = { authScheme: API, headerName: KEY_HEADER, value: KEY_VALUE } as const;
const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text);

const P1: LlmProviderInput = {
  id: "claude",
  kind: "anthropic",
  origin: "https://api.anthropic.com",
  region: "us",
};

const P3: LlmProviderInput = {
  id: "gpt",
  kind: "openai_chat",
  origin: "https://api.openai.com/",
  region: "eu",
};

const OFF: LlmProviderInput = {
  id: "off",
  kind: "anthropic",
  origin: "https://api.anthropic.com",
  region: "us",
};

const FRESH: LlmProviderInput = {
  id: "fresh",
  kind: "anthropic",
  origin: "https://api.anthropic.com",
  region: "us",
};

type ProviderRecord = Omit<CredentialRecord, "toolServerId"> & {
  toolServerId: string | null;
  llmProviderId?: string;
};

interface SeenPut {
  input: PutCredentialInput;
  rows: number;
}

interface Rig {
  db: TestDatabase;
  fake: FakeEgress;
  deps: CredentialDeps;
  ta: TenantContext;
  tb: TenantContext;
  seen: SeenPut[];
}

async function countRows(rig: Rig, table: string): Promise<number> {
  return withTenantTx(rig.db.appPool, rig.ta, async (tx) => {
    const { rows } = await tx.query<{ n: number }>(`SELECT count(*)::int AS n FROM ursitoare.${table}`);
    return rows[0]?.n ?? -1;
  });
}

async function countEvents(rig: Rig): Promise<number> {
  return withTenantTx(rig.db.appPool, rig.ta, async (tx) => {
    const { rows } = await tx.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM ursitoare.audit_event WHERE event_type = 'credentials.provisioned'",
    );
    return rows[0]?.n ?? -1;
  });
}

async function provisionedEvents(
  rig: Rig,
): Promise<{ target: unknown; payload: unknown }[]> {
  return withTenantTx(rig.db.appPool, rig.ta, async (tx) => {
    const { rows } = await tx.query<{ target: unknown; payload: unknown }>(
      "SELECT target, payload FROM ursitoare.audit_event WHERE event_type = 'credentials.provisioned' ORDER BY seq",
    );
    return rows;
  });
}

async function setup(): Promise<Rig> {
  const db = await withTestDatabase();
  let fake: FakeEgress | undefined;
  await assert.doesNotReject(async () => {
    fake = await startFakeEgress({ now: () => new Date(NOW) });
  });
  assert.ok(fake !== undefined, "fake started");
  const { a, b } = await seedTwoTenants(db);
  const clock = fixedClock(NOW);
  for (const input of [P1, P3, OFF, FRESH]) {
    await registerLlmProvider(db.appPool, a, input, CAROL, { clock });
  }
  await withTenantTx(db.ownerPool, a, async (tx) => {
    await tx.query(
      `INSERT INTO ursitoare.tool_server
         (tenant_id, tool_server_id, adapter, origin, local, state, registered_by, registered_at)
       VALUES ($1, 'acme', 'fixture', $2, false, 'pending', 'u_carol', $3)`,
      [a.tenantId, ORIGIN, NOW],
    );
    await tx.query(
      "UPDATE ursitoare.llm_provider SET state = 'disabled' WHERE llm_provider_id = 'off'",
    );
  });
  const logger = createLogger({
    level: "silent",
    destination: { write: (_line: string): void => {} },
  });
  const inner: VaultWriter = createVaultWriter(
    { url: fake.vaultUrl, identity: fake.vaultAdmin.identity, token: new Secret(fake.vaultAdmin.token) },
    { logger },
  );
  const rig: Rig = {
    db,
    fake,
    ta: a,
    tb: b,
    seen: [],
    deps: { pool: db.appPool, ids: sequentialIds(1), clock, vault: inner },
  };
  rig.deps = {
    ...rig.deps,
    vault: {
      async putCredential(input) {
        rig.seen.push({ input, rows: await countRows(rig, "credential_ref") });
        return inner.putCredential(input);
      },
    },
  };
  return rig;
}

async function teardown(rig: Rig): Promise<void> {
  await rig.fake.close();
  await rig.db.close();
}

function refusingVault(rig: Rig): VaultWriter {
  return {
    async putCredential(input: PutCredentialInput): Promise<{ keyVersion: number }> {
      rig.seen.push({ input, rows: await countRows(rig, "credential_ref") });
      throw new GatewayError("GATEWAY_INVALID", "refused", { reason: "vault_refused" });
    },
  };
}

async function provision(
  rig: Rig,
  ctx: TenantContext,
  input: Record<string, unknown>,
): Promise<ProviderRecord> {
  let record: ProviderRecord | undefined;
  await assert.doesNotReject(async () => {
    record = (await provisionCredential(
      rig.deps,
      ctx,
      input as unknown as Parameters<typeof provisionCredential>[2],
      CAROL,
    )) as ProviderRecord;
  });
  assert.ok(record !== undefined, "a record came back");
  return record;
}

function refusal(code: string, details: Record<string, string>) {
  return (error: unknown): boolean => {
    assert.ok(error instanceof CredentialsError, "a CredentialsError");
    assert.equal(error.code, code);
    assert.deepEqual({ ...error.details }, details);
    return true;
  };
}

async function reject(
  rig: Rig,
  ctx: TenantContext,
  input: Record<string, unknown>,
  check: (error: unknown) => boolean,
): Promise<void> {
  await assert.rejects(
    provisionCredential(
      rig.deps,
      ctx,
      input as unknown as Parameters<typeof provisionCredential>[2],
      CAROL,
    ),
    check,
  );
}

test("C-422b4187 a provider owner is provisioned from the provider's pinned origin", async () => {
  const rig = await setup();
  try {
    // V1: the provider owner puts to the provider's pinned origin and stores the reference.
    const rec1 = await provision(rig, rig.ta, { llmProviderId: "claude", ...KV });
    assert.deepEqual(rec1, {
      id: CRED2,
      toolServerId: null,
      llmProviderId: "claude",
      serviceId: SVC1,
      authScheme: API,
      headerName: KEY_HEADER,
      targetOrigin: "https://api.anthropic.com",
      keyVersion: 1,
      provisionedBy: "u_carol",
      provisionedAt: AT,
      rotatedAt: null,
    });
    assert.deepEqual(rig.seen[0], {
      input: {
        tenantId: TA,
        serviceId: SVC1,
        authScheme: API,
        value: utf8(KEY_VALUE),
        headerName: KEY_HEADER,
        callerActorId: "u_carol",
        targetUrl: "https://api.anthropic.com",
      },
      rows: 0,
    });
    let events = await provisionedEvents(rig);
    assert.equal(events.length, 1);
    assert.deepEqual(events[0]?.target, { kind: "credential", id: CRED2 });
    assert.deepEqual(events[0]?.payload, {
      serviceId: SVC1,
      authScheme: API,
      keyVersion: 1,
      targetOrigin: "https://api.anthropic.com",
      owner: "llm_provider",
    });

    // V2: a tool-server owner keeps the ten-member record and the four-key payload.
    const rec2 = await provision(rig, rig.ta, {
      toolServerId: "acme",
      authScheme: BEARER,
      headerName: null,
      value: "tool-secret-1",
    });
    assert.deepEqual(rec2, {
      id: CRED4,
      toolServerId: "acme",
      serviceId: SVC3,
      authScheme: BEARER,
      headerName: null,
      targetOrigin: ORIGIN,
      keyVersion: 1,
      provisionedBy: "u_carol",
      provisionedAt: AT,
      rotatedAt: null,
    });
    assert.equal("llmProviderId" in rec2, false, "a tool-server record has no llmProviderId key");
    events = await provisionedEvents(rig);
    assert.deepEqual(events[1]?.payload, {
      serviceId: SVC3,
      authScheme: BEARER,
      keyVersion: 1,
      targetOrigin: ORIGIN,
    });
    assert.equal("owner" in (events[1]?.payload as Record<string, unknown>), false);

    // V3: a second provider owner.
    const rec3 = await provision(rig, rig.ta, {
      llmProviderId: "gpt",
      authScheme: BEARER,
      headerName: null,
      value: "llm-secret-5c1e",
    });
    assert.deepEqual(rec3, {
      id: CRED6,
      toolServerId: null,
      llmProviderId: "gpt",
      serviceId: SVC5,
      authScheme: BEARER,
      headerName: null,
      targetOrigin: "https://api.openai.com",
      keyVersion: 1,
      provisionedBy: "u_carol",
      provisionedAt: AT,
      rotatedAt: null,
    });

    assert.equal(rig.seen.length, 3);
    assert.equal(await countRows(rig, "credential_ref"), 3);
    assert.equal(await countEvents(rig), 3);

    // V4 to V11: refusals change no row, no event and no fake entry.
    await reject(
      rig,
      rig.ta,
      { llmProviderId: "claude", ...KV },
      refusal("CREDENTIALS_EXISTS", { llmProviderId: "claude" }),
    );
    await reject(
      rig,
      rig.ta,
      { llmProviderId: "nope", ...KV },
      refusal("CREDENTIALS_NOT_FOUND", { llmProviderId: "nope" }),
    );
    await reject(
      rig,
      rig.tb,
      { llmProviderId: "claude", ...KV },
      refusal("CREDENTIALS_NOT_FOUND", { llmProviderId: "claude" }),
    );
    await reject(
      rig,
      rig.ta,
      { toolServerId: "acme", llmProviderId: "gpt", ...KV },
      refusal("CREDENTIALS_INVALID", { field: "owner", reason: "one_owner" }),
    );
    await reject(
      rig,
      rig.ta,
      { ...KV },
      refusal("CREDENTIALS_INVALID", { field: "owner", reason: "one_owner" }),
    );
    await reject(
      rig,
      rig.ta,
      { llmProviderId: "Bad", ...KV },
      refusal("CREDENTIALS_INVALID", { field: "llmProviderId", reason: "bad_value" }),
    );
    await reject(
      rig,
      rig.ta,
      { llmProviderId: "off", ...KV },
      refusal("CREDENTIALS_REFUSED", { reason: "provider_disabled" }),
    );
    await reject(
      rig,
      rig.ta,
      { llmProviderId: "fresh", ...KV, serviceId: SVC1 },
      refusal("CREDENTIALS_EXISTS", { serviceId: SVC1 }),
    );

    assert.equal(rig.seen.length, 3, "no refused call reached the vault");
    assert.equal(await countRows(rig, "credential_ref"), 3);
    assert.equal(await countEvents(rig), 3);

    // V12: a vault failure writes nothing even though the put reached the recorder.
    await assert.rejects(
      provisionCredential(
        { ...rig.deps, vault: refusingVault(rig) },
        rig.ta,
        { llmProviderId: "fresh", ...KV } as unknown as Parameters<typeof provisionCredential>[2],
        CAROL,
      ),
      refusal("CREDENTIALS_VAULT", { reason: "vault_refused" }),
    );
    assert.equal(rig.seen.length, 4, "the refused put reached the recorder");
    assert.equal(await countRows(rig, "credential_ref"), 3);
    assert.equal(await countEvents(rig), 3);
  } finally {
    await teardown(rig);
  }
});
