# Delivered shapes taken by add-model-profiles

Merged code at main@65a542e3 (`file:line`), except the last paragraph, which is read from the in-plan folders named there.

```ts
// src/runs
store/types.ts:6,45,60               type PayloadValue (JSON values);  interface NewRun { runId; lineageId; parentRunId; flowId; flowHash; ownerTeam; mode; trigger: "test"; principal; actorChain; input: PayloadValue; mocks: PayloadValue | null };  interface RunRecord { runId ... endedAt }
store/run-repository.ts:67,91,99,108,154,203   RunRow;  RUN_COLUMNS (21 columns ending "ended_at");  INSERT_RUN (15 parameters);  toRunRecord(row);  runRepository.create(tx, ctx, run, at) (assertNewRun; an existing run id returns that run unchanged) and .get; list and transition select RUN_COLUMNS
store/memory-store.ts:85-122         createRun(ctx, run, at): assertNewRun, a copy of an existing run, else a RunRecord literal;  copy() is structuredClone
store/validate.ts:151,383            assertNewRun(run); assertPayloadValue(value); invalid() throws RunDataError("RUN_DATA_INVALID")
db/migrations/0310_run_data.sql:15,45   the run table; GRANT UPDATE (state, output_ref, error, terminal_node, started_at, ended_at)
api/run-views.ts:206                 toRunView(run: RunRecord): RunView builds the view field by field
// src/tenancy, src/audit, src/core, test
tenancy/tx.ts:5-16                   TenantPool = Pick<pg.Pool, "connect">; TenantTx = Pick<pg.PoolClient, "query">; withTenantTx(pool, ctx, fn);  tenancy/catalog.ts checkTenancyCatalog(pool): Promise<CatalogViolation[]>
audit/append.ts:19                   appendAudit(tx, ctx, event: AuditEventInput, opts?: { clock?: Clock });  audit/event.ts:6,25 AuditEventInput { eventType; actor: { kind: "user" | "service" | "system"; id }; target?; payload? }, a payload key containing password, secret, token, apikey or credential is refused;  audit/hash.ts:30 formatAt(at: Date)
core/clock.ts:1                      interface Clock { now(): Date }
test/support                         withTestDatabase (pg.ts:280; appPool holds 4 connections), seedTwoTenants (tenants.ts:8)
```

`0480_credentials.sql:24-27` is the pattern copied for row security and grants. Base counts: 22 migration files, 57 OpenAPI paths. `src/api/index.ts` exports `toRunView`; `src/runs/index.ts` exports `runRepository`, `createRunStore` and `createMemoryRunStore`.

In-plan, read from the folders: `add-llm-providers` (U63) creates `src/llm/index.ts`, migration `0630_llm_provider.sql` (`llm_provider`, primary key `(tenant_id, llm_provider_id)`, `region`, `state` `active` or `disabled`, `UPDATE` of `(state, region)` granted), `registerLlmProviderTx(tx, ctx, input, actor, deps)` and `registerLlmProvider(pool, ctx, ...)` of `src/llm/providers.ts` (the fixtures use them) and the edge `llm -> audit` in `test/arch/modules.ts`. `add-call-journal` (U66) creates `src/llm/price.ts` (`interface Price { inputMicrosPerMtok: number; outputMicrosPerMtok: number; currency: string }`), adds `0660_llm_call.sql` and moves the count literals to 24 migration files and 62 paths.
