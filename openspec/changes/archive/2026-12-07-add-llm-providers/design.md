## Context

A provider is an admin-registered row: kind, a pinned host-only origin that passes `validateOrigin`, region, state. Its credential is a `credential_ref` row whose origin is the vault's `targetUrl`, so every call takes the brokered path (S3).

## Decisions

1. **One owner per credential.** The migration (below, run as written) keeps `credential_ref_server_key`: Postgres treats a provider row's NULL as distinct, so each owner has one row. The constraint names of `llm_provider` are the Postgres defaults; the rows assert them.

```sql
-- src/db/migrations/0630_llm_provider.sql
CREATE TABLE ursitoare.llm_provider (
  tenant_id text NOT NULL REFERENCES ursitoare.tenant (tenant_id),
  llm_provider_id text NOT NULL CHECK (llm_provider_id ~ '^[a-z][a-z0-9_]{0,31}$'),
  kind text NOT NULL CHECK (kind IN ('anthropic', 'openai_responses', 'openai_chat', 'ollama')),
  origin text NOT NULL CHECK (origin ~ '^https?://[^/?#@[:space:]]+$'),
  local boolean NOT NULL DEFAULT false,
  region text NOT NULL CHECK (region ~ '^[a-z][a-z0-9-]{0,31}$'),
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'disabled')),
  no_key_needed boolean NOT NULL DEFAULT false,
  registered_by text NOT NULL,
  registered_at timestamptz NOT NULL,
  CHECK (NOT no_key_needed OR kind = 'ollama'),
  PRIMARY KEY (tenant_id, llm_provider_id));
ALTER TABLE ursitoare.llm_provider ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY llm_provider_isolation ON ursitoare.llm_provider
  USING (tenant_id = current_setting('app.tenant_id', true))
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
GRANT SELECT, INSERT ON TABLE ursitoare.llm_provider TO ursitoare_app;
GRANT UPDATE (state, region) ON TABLE ursitoare.llm_provider TO ursitoare_app;
ALTER TABLE ursitoare.credential_ref ALTER COLUMN tool_server_id DROP NOT NULL;
ALTER TABLE ursitoare.credential_ref ADD COLUMN llm_provider_id text;
ALTER TABLE ursitoare.credential_ref ADD CONSTRAINT credential_ref_provider_fkey
  FOREIGN KEY (tenant_id, llm_provider_id) REFERENCES ursitoare.llm_provider (tenant_id, llm_provider_id);
ALTER TABLE ursitoare.credential_ref ADD CONSTRAINT credential_ref_provider_key UNIQUE (tenant_id, llm_provider_id);
ALTER TABLE ursitoare.credential_ref ADD CONSTRAINT credential_ref_one_owner
  CHECK ((tool_server_id IS NULL) <> (llm_provider_id IS NULL));
```

2. **The record keeps its shape for tool servers (lesson z).** The card's `llmProviderId: string | null` on every `CredentialRecord` and `resolveProvider` on `ServiceResolver` fail `tsc` in a scratch copy, in `src/credentials/rotate.test.ts` (`REC2`) and in the `ServiceResolver` doubles of `src/runtimes/invoke/authorize.db.test.ts`, `invoke.db.test.ts`, `src/tools/http/exit13.db.test.ts`, `src/tools/mcp/discover-fakes.db.test.ts` and `test/support/invoke-runs/harness.ts`; and `provision.test.ts` (C-41cf1ff5) deep-equals the four-member payload. So `CredentialRecord.toolServerId` is `string | null`; `llmProviderId?` and the `credentials.provisioned` member `owner: "llm_provider"` appear only for a provider row; `ProviderServiceResolver` is a second interface and `createServiceResolver` returns `ServiceResolver & ProviderServiceResolver`.
3. **Provisioning a provider** follows the credentials spec: `putVerified` takes the provider's `origin` as `targetUrl`, and a `state` other than `active` is refused before any vault call. The provider's `kind` is not read and no `code_block` rule applies.
4. **Store.** `actor` is typed structurally, equal to `AuditEventInput["actor"]`; `appendAudit` is imported by value.
5. **Routes.** Register uses `respondIdempotent`; put-key `credentialDigestOf` and `withIdempotency`. Rotate finds the credential through `listProviderCredentials` and calls `rotateCredential(..., { kind: "llm_provider", id })`. The register body schema bounds only lengths (`id` and `region` 1 to 32, `origin` 1 to 2048) and the `kind` enum; the store checks the id and region patterns, so H9's `bad_value` answers come from `LlmError`.
6. **Placeholder (S3).** The header `x-ursitoare-placeholder` is not a reserved header. The provider rotate route refuses a `noKeyNeeded` provider, so the placeholder is never rotated.

## Interfaces

Equal to `proposal.md` (not scaffolded: proposal § Impact).

```ts
// src/llm/errors.ts
export type LlmErrorCode = "LLM_DENIED" | "LLM_CREDENTIAL_MISSING" | "LLM_ADAPTER_MISSING" | "LLM_REQUEST_INVALID" | "LLM_PROVIDER_REFUSED" | "LLM_RATE_LIMITED" | "LLM_PROVIDER_ERROR" | "LLM_STREAM_INVALID" | "LLM_UNAVAILABLE" | "LLM_ORIGIN_REFUSED" | "LLM_PROVIDER_EXISTS" | "LLM_PROVIDER_NOT_FOUND" | "LLM_CAPABILITY_MISSING";
export class LlmError extends Error { readonly code: LlmErrorCode; readonly details: Readonly<Record<string, string>>; constructor(code: LlmErrorCode, message: string, details?: Record<string, string>) }
// src/llm/providers.ts
export type LlmProviderKind = "anthropic" | "openai_responses" | "openai_chat" | "ollama";
export const LLM_PROVIDER_KINDS: readonly LlmProviderKind[];
export const PLACEHOLDER_HEADER: string;   // "x-ursitoare-placeholder"
export interface LlmProviderRecord { id: string; kind: LlmProviderKind; origin: string; local: boolean; region: string; state: "active" | "disabled"; noKeyNeeded: boolean; registeredBy: string; registeredAt: string }
export interface LlmProviderInput { id: string; kind: LlmProviderKind; origin: string; local?: boolean; region: string; noKeyNeeded?: boolean }
export function registerLlmProviderTx(tx: TenantTx, ctx: TenantContext, input: LlmProviderInput, actor: { kind: "user" | "service" | "system"; id: string }, deps: { clock: Clock }): Promise<LlmProviderRecord>;
export function registerLlmProvider(pool: TenantPool, ctx: TenantContext, input: LlmProviderInput, actor: { kind: "user" | "service" | "system"; id: string }, deps: { clock: Clock }): Promise<LlmProviderRecord>;
export function listLlmProviders(pool: TenantPool, ctx: TenantContext): Promise<LlmProviderRecord[]>;
export function getLlmProvider(pool: TenantPool, ctx: TenantContext, id: string): Promise<LlmProviderRecord | null>;
// src/credentials/types.ts
export interface ProviderServiceResolver { resolveProvider(ctx: TenantContext, llmProviderId: string): Promise<ServiceTarget | null> }
// src/credentials/rotate.ts
export type CredentialOwner = { kind: "tool_server" } | { kind: "llm_provider"; id: string };
// src/credentials/store.ts
export function listProviderCredentials(pool: TenantPool, ctx: TenantContext, llmProviderId?: string): Promise<CredentialRecord[]>;
// src/api/llm-provider-routes.ts
export interface LlmProviderApiDeps { pool: TenantPool | null; vault: VaultWriter | null; ids: IdSource; clock: Clock; engineKey: KeyMaterial | null }
export function registerLlmProviderRoutes(server: FastifyInstance, deps: LlmProviderApiDeps): void;
```

## Frozen tests

- `src/credentials/schema.test.ts::C-aebcc921`: the column list gains `llm_provider_id` after `key_version`.
- `test/support/stack/reset-template.test.ts::C-654b40e1` line 178, `reset-main.test.ts::C-a4af60ed` line 101, `reset-recovery.test.ts::C-fe275e04` lines 112, 118 and 153: `22` becomes `23` (the message of line 178 too).
- `src/main.conventions.test.ts::C-d150bfa4` line 126 and `src/api/people-openapi.test.ts::C-fb2cd0d1` line 55: `57` becomes `61` (the messages too).
- `test/arch/modules.ts` (data): `llm.allowed` gains `audit` after `tenancy`.

Held unedited: the other `src/credentials` and `src/api/credential-*` tests, `src/main.credentials.test.ts`, `test/arch`, `src/db`, `src/cli/setup` and `test/support/invoke-runs`.

## UNVERIFIED

Source-read, never run: the real vault accepting a plain `http` `targetUrl` for a local provider and the real proxy injecting `x-ursitoare-placeholder` into a call to a real Ollama. The fake egress shows both (N6); U64's Ollama leg is the real-stack proof, so no STACK-ONLY row.

## Verification

Ran on a scratch implementation (Node 24.22.2, main@65a542e3): every row, the regenerated document, `tsc --noEmit`.
