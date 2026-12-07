## Why

An LLM call goes to a provider the tenant's admin chose; the engine must know where it is, its region and the credential the egress broker holds for it. Today only a tool server can own a credential, and a key-less local Ollama has no brokered path.

Observable result: carol (`tenant_admin`) posts `{ id: "claude", kind: "anthropic", origin: "https://api.anthropic.com", region: "us" }` to `/api/v1/llm-providers` and gets 201 with the stored view; `POST .../claude/credential` stores a key (`keyVersion` 1, no value anywhere); a `noKeyNeeded` provider (kind `ollama`) gets a placeholder credential under header `x-ursitoare-placeholder` in the same transaction; `http://localhost:11434` is refused with reason `scheme`; `MODULES.llm.allowed` lists `audit`.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the provider table with its pinned origin and region, the credential owner, the provider routes and the placeholder credential. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- New `src/llm/{errors,providers,index}.ts`, `src/api/llm-provider-routes.ts`, migration `0630_llm_provider.sql` and tests. Capabilities: `llm-providers` ADDED, `credentials` MODIFIED (three requirements, whole), `architecture-rules` ADDED (one requirement).
- `src/credentials` takes a second owner kind (a provider). `src/main.ts` registers the five routes after the credential routes; `docs/api/openapi.json` is regenerated; `test/arch/modules.ts` gives `llm` the edge to `audit`; the rotate route passes `{ kind: "tool_server" }`. No new API error code, Cedar action or dependency.

## Impact

- **Scaffold:** signature stubs for the interfaces below are on the base branch in the files their headers name (functions throw `Error("not implemented")`, `LlmError` sets no `name`, `code` or `details`, the constants hold their values). The stub of `src/llm/providers.ts` imports nothing from `audit` (the base graph refuses it, even type-only), so `actor` has the structural type shown. Not scaffolded: migration `0630_llm_provider.sql`; the members `llmProviderId?` and `toolServerId: string | null` of `CredentialRecord`; the two optional owner members of the private `ProvisionInput`; the seventh parameter of `rotateCredential`; the return type of `createServiceResolver`; the tool-server filter of `listCredentials`; the export lines of `src/llm/index.ts`, `src/credentials/index.ts` and `src/api/index.ts` (tasks 2.2, 4.1, 5.1); the `export` keyword on `vaultNotConfigured`, `apiErrorOf`, `actorOf`, `digestKeyOf` and `credentialDigestOf` of `src/api/credential-routes.ts`; the call in `src/main.ts`; `docs/api/openapi.json`; the `test/arch/modules.ts` entry (task 2.2).
- **Depends on:** U11b `add-policy-catalogue`, U46 `add-gateway-client`, U47 `add-tool-registry`, U48 `add-credentials`, U50 `add-tool-invocation`: all merged.
- **Changed (frozen; file, test and lines in `design.md` § Frozen tests):** `src/credentials/schema.test.ts::C-aebcc921`; `test/support/stack/reset-template.test.ts::C-654b40e1`, `reset-main.test.ts::C-a4af60ed` and `reset-recovery.test.ts::C-fe275e04` (22 migration files become 23, five lines); `src/main.conventions.test.ts::C-d150bfa4` and `src/api/people-openapi.test.ts::C-fb2cd0d1` (57 becomes 61); `test/arch/modules.ts` (data). Later M9 units that add a migration or public route change the same literals.
- Shapes of the delivered names: `delivered-shapes.md` (declarations from merged code, main@65a542e3).

**Interfaces given** (exact shapes in `design.md` § Interfaces)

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

**Interfaces taken:** the names of `delivered-shapes.md`.

## Out of scope

The call path, the port, the adapters and the `invoke_llm` PEP call (U63c, U64); the journal (U66); aliases, profiles and alias grants (U67, U67c); a provider's region change (U67b); disabling or deleting a provider (D17); the Models page (U70); a real key in any file. No `invoke_llm` permit ships here: a fresh tenant stays default-deny.
