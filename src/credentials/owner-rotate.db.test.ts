import assert from "node:assert/strict";
import { test } from "node:test";

import { Secret } from "../config/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import { createLogger } from "../observability/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { startFakeEgress } from "../../test/support/fake-egress/index.ts";
import type { FakeEgress } from "../../test/support/fake-egress/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { createVaultWriter } from "../gateway/vault.ts";
import type { PutCredentialInput, VaultWriter } from "../gateway/vault.ts";
import { registerLlmProvider } from "../llm/providers.ts";
import type { LlmProviderInput } from "../llm/providers.ts";
import { provisionCredential } from "./provision.ts";
import { rotateCredential } from "./rotate.ts";
import type { CredentialOwner } from "./rotate.ts";
import { createServiceResolver, seedServiceId } from "./resolver.ts";
import { listCredentials, listProviderCredentials } from "./store.ts";
import { CredentialsError } from "./types.ts";
import type {
  CredentialDeps,
  CredentialRecord,
  ProviderServiceResolver,
  ServiceResolver,
  ServiceTarget,
} from "./types.ts";

assert.equal(typeof rotateCredential, "function");
assert.equal(typeof listCredentials, "function");
assert.equal(typeof listProviderCredentials, "function");
assert.equal(typeof createServiceResolver, "function");
assert.equal(typeof seedServiceId, "function");
assert.equal(typeof registerLlmProvider, "function");

const ORIGIN = "https://tools.fake.test";
const ANTHROPIC = "https://api.anthropic.com";
const NOW = "2026-12-01T10:00:00Z";
const AT = "2026-12-01T10:00:00.000000Z";
const TA = "d7f4eeba-9f57-8892-b4bb-591d220496d4";
const SVC1 = "00000000-0000-7000-8000-000000000001";
const SVC3 = "00000000-0000-7000-8000-000000000003";
const CRED2 = "cred_00000000-0000-7000-8000-000000000002";
const CRED4 = "cred_00000000-0000-7000-8000-000000000004";
const CRED6 = "cred_00000000-0000-7000-8000-000000000006";
const CAROL = { kind: "user", id: "u_carol" } as const;
const DAVE = { kind: "user", id: "u_dave" } as const;
const API = "API_KEY_HEADER";
const BEARER = "BEARER_TOKEN";
const KEY_HEADER = "x-api-key";
const V1_VALUE = "llm-secret-" + "3b9d";
const V3_VALUE = "llm-secret-" + "5c1e";
const TOOL_VALUE = "tool-secret-1";
const T1_VALUE = "llm-secret-" + "8e2b";
const T6_VALUE = "llm-secret-" + "5d7c";
const T7_VALUE = "llm-secret-" + "aa";
const REFUSED_VALUE = "llm-secret-" + "0d0e";
const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text);

const P1: LlmProviderInput = {
  id: "claude",
  kind: "anthropic",
  origin: ANTHROPIC,
  region: "us",
};

const P3: LlmProviderInput = {
  id: "gpt",
  kind: "openai_chat",
  origin: "https://api.openai.com/",
  region: "eu",
};

interface Rig {
  db: TestDatabase;
  fake: FakeEgress;
  ta: TenantContext;
  tb: TenantContext;
  deps: CredentialDeps;
  seen: PutCredentialInput[];
}

async function setup(): Promise<Rig> {
  const db = await withTestDatabase();
  const fake = await startFakeEgress({ now: () => new Date(NOW) });
  const { a, b } = await seedTwoTenants(db);
  const clock = fixedClock(NOW);
  for (const input of [P1, P3]) {
    await registerLlmProvider(db.appPool, a, input, CAROL, { clock });
  }
  await withTenantTx(db.ownerPool, a, async (tx) => {
    await tx.query(
      `INSERT INTO ursitoare.tool_server
         (tenant_id, tool_server_id, adapter, origin, local, state, registered_by, registered_at)
       VALUES ($1, 'acme', 'fixture', $2, false, 'pending', 'u_carol', $3)`,
      [a.tenantId, ORIGIN, NOW],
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
  const seen: PutCredentialInput[] = [];
  return {
    db,
    fake,
    ta: a,
    tb: b,
    seen,
    deps: {
      pool: db.appPool,
      ids: sequentialIds(1),
      clock,
      vault: {
        async putCredential(input: PutCredentialInput): Promise<{ keyVersion: number }> {
          seen.push(input);
          return inner.putCredential(input);
        },
      },
    },
  };
}

async function teardown(rig: Rig): Promise<void> {
  await rig.fake.close();
  await rig.db.close();
}

async function provision(
  rig: Rig,
  input: Parameters<typeof provisionCredential>[2],
): Promise<CredentialRecord> {
  let record: CredentialRecord | undefined;
  await assert.doesNotReject(async () => {
    record = await provisionCredential(rig.deps, rig.ta, input, CAROL);
  });
  assert.ok(record !== undefined, "a provisioned record came back");
  return record;
}

type RotateWithOwner = (
  deps: CredentialDeps,
  ctx: TenantContext,
  credentialId: string,
  value: string,
  actor: Parameters<typeof rotateCredential>[4],
  change: undefined,
  owner?: CredentialOwner,
) => Promise<CredentialRecord>;

const rotateWithOwner = rotateCredential as unknown as RotateWithOwner;

async function rotate(
  rig: Rig,
  ctx: TenantContext,
  credentialId: string,
  value: string,
  actor: Parameters<typeof rotateCredential>[4],
  owner?: CredentialOwner,
): Promise<CredentialRecord> {
  let record: CredentialRecord | undefined;
  await assert.doesNotReject(async () => {
    record = await rotateWithOwner(rig.deps, ctx, credentialId, value, actor, undefined, owner);
  });
  assert.ok(record !== undefined, "a rotated record came back");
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

async function rejectRotate(
  rig: Rig,
  ctx: TenantContext,
  credentialId: string,
  owner: CredentialOwner | undefined,
  code: string,
  details: Record<string, string>,
): Promise<void> {
  await assert.rejects(
    rotateWithOwner(rig.deps, ctx, credentialId, REFUSED_VALUE, DAVE, undefined, owner),
    refusal(code, details),
  );
}

async function credentialVersions(
  rig: Rig,
): Promise<{ id: string; keyVersion: number }[]> {
  return withTenantTx(rig.db.appPool, rig.ta, async (tx) => {
    const { rows } = await tx.query<{ credential_id: string; key_version: number }>(
      `SELECT credential_id, key_version FROM ursitoare.credential_ref
        ORDER BY credential_id COLLATE "C"`,
    );
    return rows.map((row) => ({ id: row.credential_id, keyVersion: row.key_version }));
  });
}

async function rotatedEvents(
  rig: Rig,
): Promise<{ target: unknown; payload: unknown }[]> {
  return withTenantTx(rig.db.appPool, rig.ta, async (tx) => {
    const { rows } = await tx.query<{ target: unknown; payload: unknown }>(
      `SELECT target, payload FROM ursitoare.audit_event
        WHERE event_type = 'credentials.rotated' ORDER BY seq`,
    );
    return rows;
  });
}

type ResolverWithProvider = ServiceResolver & ProviderServiceResolver;

function resolverFor(pool: TenantPool): ResolverWithProvider {
  let resolver: ResolverWithProvider | undefined;
  assert.doesNotThrow(() => {
    resolver = createServiceResolver(pool) as unknown as ResolverWithProvider;
  });
  assert.ok(resolver !== undefined, "the resolver was created");
  return resolver;
}

async function resolveProvider(
  resolver: ResolverWithProvider,
  ctx: TenantContext,
  llmProviderId: string,
): Promise<ServiceTarget | null> {
  let target: ServiceTarget | null | undefined;
  await assert.doesNotReject(async () => {
    target = await resolver.resolveProvider(ctx, llmProviderId);
  });
  assert.notEqual(target, undefined, "resolveProvider answered");
  return target ?? null;
}

async function resolveTarget(
  resolver: ResolverWithProvider,
  ctx: TenantContext,
  toolServerId: string,
): Promise<ServiceTarget | null> {
  let target: ServiceTarget | null | undefined;
  await assert.doesNotReject(async () => {
    target = await resolver.resolve(ctx, toolServerId);
  });
  assert.notEqual(target, undefined, "resolve answered");
  return target ?? null;
}

function seedId(tenantId: string, ref: string): string {
  let id: string | undefined;
  assert.doesNotThrow(() => {
    id = seedServiceId(tenantId, ref);
  });
  assert.ok(id !== undefined, "seedServiceId answered");
  return id;
}

test("C-88a8675e rotation takes an owner, the list filters and the resolver knows providers", async () => {
  const rig = await setup();
  try {
    // V1 to V3: two provider credentials and one tool-server credential, ids in plan order.
    await provision(rig, {
      llmProviderId: "claude",
      authScheme: API,
      headerName: KEY_HEADER,
      value: V1_VALUE,
    });
    await provision(rig, {
      toolServerId: "acme",
      authScheme: BEARER,
      headerName: null,
      value: TOOL_VALUE,
    });
    await provision(rig, {
      llmProviderId: "gpt",
      authScheme: BEARER,
      headerName: null,
      value: V3_VALUE,
    });
    rig.seen.length = 0;

    // T1: a provider owner rotates its row and the payload keeps its two keys.
    const t1 = await rotate(rig, rig.ta, CRED2, T1_VALUE, DAVE, {
      kind: "llm_provider",
      id: "claude",
    });
    assert.equal(t1.id, CRED2);
    assert.equal(t1.toolServerId, null);
    assert.equal(t1.serviceId, SVC1);
    assert.equal(t1.authScheme, API);
    assert.equal(t1.headerName, KEY_HEADER);
    assert.equal(t1.targetOrigin, ANTHROPIC);
    assert.equal(t1.keyVersion, 2);
    assert.equal(t1.rotatedAt, AT);
    assert.deepEqual(rig.seen.at(-1), {
      tenantId: TA,
      serviceId: SVC1,
      authScheme: API,
      value: utf8(T1_VALUE),
      headerName: KEY_HEADER,
      callerActorId: "u_dave",
      targetUrl: ANTHROPIC,
    });
    let events = await rotatedEvents(rig);
    assert.equal(events.length, 1);
    assert.deepEqual(events[0]?.target, { kind: "credential", id: CRED2 });
    assert.deepEqual(events[0]?.payload, { serviceId: SVC1, keyVersion: 2 });

    // T2 to T5: an owner that does not match, and another tenant's row, refuse and change nothing.
    await rejectRotate(rig, rig.ta, CRED2, { kind: "tool_server" }, "CREDENTIALS_NOT_FOUND", {
      credentialId: CRED2,
    });
    await rejectRotate(
      rig,
      rig.ta,
      CRED2,
      { kind: "llm_provider", id: "gpt" },
      "CREDENTIALS_NOT_FOUND",
      { credentialId: CRED2 },
    );
    await rejectRotate(
      rig,
      rig.ta,
      CRED4,
      { kind: "llm_provider", id: "claude" },
      "CREDENTIALS_NOT_FOUND",
      { credentialId: CRED4 },
    );
    await rejectRotate(rig, rig.tb, CRED2, undefined, "CREDENTIALS_NOT_FOUND", {
      credentialId: CRED2,
    });
    assert.deepEqual(await credentialVersions(rig), [
      { id: CRED2, keyVersion: 2 },
      { id: CRED4, keyVersion: 1 },
      { id: CRED6, keyVersion: 1 },
    ]);
    assert.equal((await rotatedEvents(rig)).length, 1, "the refusals appended no event");

    // T6: the tool-server owner rotates its own row.
    const t6 = await rotate(rig, rig.ta, CRED4, T6_VALUE, DAVE, { kind: "tool_server" });
    assert.equal(t6.id, CRED4);
    assert.equal(t6.toolServerId, "acme");
    assert.equal(t6.keyVersion, 2);
    events = await rotatedEvents(rig);
    assert.deepEqual(events[1]?.payload, { serviceId: SVC3, keyVersion: 2 });

    // T7: no owner rotates a row of either owner.
    const t7 = await rotate(rig, rig.ta, CRED2, T7_VALUE, DAVE);
    assert.equal(t7.id, CRED2);
    assert.equal(t7.keyVersion, 3);
    events = await rotatedEvents(rig);
    assert.equal(events.length, 3);
    assert.deepEqual(events[2]?.payload, { serviceId: SVC1, keyVersion: 3 });

    // T8: the generic list holds only the tool-server record.
    const listed = await listCredentials(rig.db.appPool, rig.ta);
    assert.deepEqual(listed.map((record) => record.id), [CRED4]);
    assert.equal(listed[0]?.keyVersion, 2);

    // T9, T10: the provider list is in provider order, with key versions, and filters by provider.
    const providerList = await listProviderCredentials(rig.db.appPool, rig.ta);
    assert.deepEqual(providerList.map((record) => record.id), [CRED2, CRED6]);
    assert.deepEqual(providerList.map((record) => record.keyVersion), [3, 1]);
    assert.deepEqual(providerList.map((record) => record.toolServerId), [null, null]);
    assert.deepEqual(providerList.map((record) => record.llmProviderId), ["claude", "gpt"]);
    const claudeList = await listProviderCredentials(rig.db.appPool, rig.ta, "claude");
    assert.deepEqual(claudeList.map((record) => record.id), [CRED2]);
    assert.equal(claudeList[0]?.keyVersion, 3);

    // T11: an unknown provider for A and tenant B's list are empty.
    assert.deepEqual(await listProviderCredentials(rig.db.appPool, rig.ta, "nope"), []);
    assert.deepEqual(await listProviderCredentials(rig.db.appPool, rig.tb), []);

    // T12: the resolver returns a provider's service and pinned origin.
    const resolver = resolverFor(rig.db.appPool);
    assert.deepEqual(await resolveProvider(resolver, rig.ta, "claude"), {
      serviceId: SVC1,
      origin: ANTHROPIC,
    });

    // T13: unknown, another tenant's, the other owner kind and the generic resolve answer null.
    assert.equal(await resolveProvider(resolver, rig.ta, "nope"), null);
    assert.equal(await resolveProvider(resolver, rig.tb, "claude"), null);
    assert.equal(await resolveProvider(resolver, rig.ta, "acme"), null);
    assert.equal(await resolveTarget(resolver, rig.ta, "claude"), null);
    assert.deepEqual(await resolveTarget(resolver, rig.ta, "acme"), {
      serviceId: SVC3,
      origin: ORIGIN,
    });

    // T14: seedServiceId for a provider's service id matches its vectors.
    assert.equal(seedId("tenant_a", "llm:ollama_local"), "dbf4ff83-3b23-8efb-bf3d-22a5bc18b179");
    assert.equal(seedId("tenant_a", "llm:claude"), "e33eddb1-3750-8af9-8079-03fc3005e6df");
    assert.equal(seedId("tenant_b", "llm:ollama_local"), "3ccf8148-5115-8d83-949a-04ead7a83372");
  } finally {
    await teardown(rig);
  }
});
