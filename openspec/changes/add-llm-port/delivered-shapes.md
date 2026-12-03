# Delivered shapes used by add-llm-port

Declarations from merged code, main@65a542e3, read line by line (`file:line`). Names of in-plan units come from their folders and are named last; where a folder differs from this text, the folder wins.

```ts
// src/runs (add-run-data)
store/run-store.ts:15-27   interface RunStore { createRun; getRun; transition; recordStep; listSteps; getPayload(ctx: TenantContext, sha256: string): Promise<StoredPayload | null> }   // this unit adds putPayload
store/run-store.ts:28-48   createRunStore(pool: TenantPool): RunStore   // each method is withTenantTx(pool, ctx, (tx) => repository.call(tx, ctx, ...)); getPayload is envelopeStore.get
store/envelope-store.ts:9,18-42,44   const MAX_PAYLOAD_BYTES = 1_048_576;  envelopeStore.put(tx, ctx, value: PayloadValue): Promise<{ sha256, size }>  // canonicalJson, then RunDataError RUN_DATA_TOO_LARGE above the limit, INSERT ... ON CONFLICT DO NOTHING; SQLSTATE 23503 becomes RUN_DATA_INVALID "unknown_tenant"
store/memory-store.ts:24,41,46,58,234   createMemoryRunStore(): RunStore; the private put(data, value) checks the size first and keys the payload by payloadDigest; getPayload copies the stored payload or answers null
store/canonical.ts:38,43   canonicalJson(value: PayloadValue): string (sorted keys, no spaces);  payloadDigest(value): string   // lowercase hex sha256 of the canonical UTF-8; both throw RunDataError RUN_DATA_INVALID for undefined, NaN, Infinity, a function, a lone surrogate or U+0000 (validate.ts:34)
store/errors.ts:1-14       type RunDataErrorCode = "RUN_DATA_INVALID" | "RUN_DATA_TOO_LARGE";  class RunDataError(code, message)
store/types.ts:6-12,37-43  PayloadValue = null | boolean | number | string | PayloadValue[] | { [key: string]: PayloadValue };  interface StoredPayload { sha256; mediaType; size; data: PayloadValue; pinned }
// src/interpreter (add-interpreter-core)
errors.ts:68-84            class InterpreterError(code: InterpreterErrorCode, message: string, node?: string | null, details?: Record<string, string | string[]>)  // node defaults to null
visit.ts:43-48             deniedDecisionId(error): details.decisionId when it is a string and details has no `hook`, else null  // the step row's policy_decision_id
ops.ts:13, execute.ts:185, start.ts:33, types.ts:139   memoryWorkflowOps(workflowId, recorded?); executeRun(ops, deps, ctx, runId): Promise<RunRecord>; startRun(deps, ctx, req: StartRunRequest); StartRunRequest { flowId, hash, mode, input, mocks, principal, actorChain, runId? }
// src/authoring/taint (add-taint-algebra), exported through src/authoring/index.ts:4
labels.ts:30,34            joinTaint(a: Taint, b: Taint): Taint;  relabelExtract(input: Taint): Taint   // drops "untrusted", adds "extracted", sorted ("extracted" before "untrusted")
// src/pdp, src/grants, src/credentials, src/gateway, src/api
pdp/principal.ts:5-11      interface PrincipalEntity { tenantId; userId; kind: "human" | "service"; roles: readonly string[]; teams: readonly string[] }
pdp/policy-engine.ts:49    createPolicyEngine({ srcDir, tenantPolicies?: PolicySource[], toolArgs?, clock, ids, logger }); PolicySource { id; text; layer } (pdp/types.ts:5)
grants/policy-runtime.ts:16-20   interface PolicyRuntime { readonly engine: PolicyEngine; toolArgs(tenantId); reload(tenantId) }   // engine.check routes by the request's tenant; the invoke path takes the whole runtime (runtimes/invoke/types.ts), the LLM path takes `runtime.engine`
credentials/resolver.ts:16 createServiceResolver(pool: TenantPool): ServiceResolver   // U63 widens its type with resolveProvider
gateway/client.ts:174, types.ts:54   createGateway(config: EgressConfig, deps: { clock, logger, fetch? }): Gateway
api/principal-loader.ts:7  createPrincipalLoader(pool: TenantPool): (ctx: TenantContext, userId: string) => Promise<PrincipalEntity | null>   // null for an unknown or inactive user
// src/main.ts (the interpreter deps)
main.ts:381-418            const store = createRunStore(database.appPool) (:381); let invokerFor = testRunInvokers(store) (:385); if (config.egress !== undefined && runtime !== null) { createInvokePath({ ..., gateway: createGateway(config.egress, { clock: systemClock, logger }) ... }); invokerFor = dryRunInvokers(...) } (:386-402); const base: InterpreterDeps = { store, durable: null, loadVersion, catalogueFor, invokerFor, effects, clock, ids } (:403-411); bindInterpreter(base) (:418)
// src/durable, src/config, test (crash harness)
durable/steps.ts:154-168   runStep calls stepObserver("before", name, workflowId) first and stepObserver("after", name, workflowId) once fn has returned, both inside the DBOS step callback, so a kill at "after" comes before the step's checkpoint is recorded
config/faults.ts:7,13,45   interface FaultPoints { armed; hit(point: string): void };  point pattern /^(before|after):[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/;  createFaultPoints({ armed, markerDir, kill }): the first hit of an armed point writes a marker file and kills, a later hit does nothing
test/support/crash/engine.ts:19-29,310   ScenarioContext { env, args, dataDir, faultPoints, stepObserver, logger, ready() };  ScenarioStart = (ctx) => Promise<void>;  spawnEngine({ cluster, scenario, faultPoints?, args? }): Promise<EngineProcess { deaths, restart(), stop() }>
test/arch/modules.ts:50-65 runtimes.allowed = core, interpreter, runs, registry, grants, pdp, gateway, sandbox, llm, tools, credentials, authoring, tasks, observability   // no tenancy, db, api, audit, config
```

In-plan names, from their folders: `LlmPort`, `LlmCall`, `LlmOutcome`, `LlmPin`, `InterpreterDeps.llmFor` and `pinsFor`, `PIN`, `PINS`, `ONE_LLM` (`add-llm-node-runtimes`); `testRunLlm` (`add-llm-mock-runs`); `prepareCall`, `sendCall`, `collectEvents`, `defaultAdapters`, `LlmCallDeps`, `PreparedCall`, `LlmRequest` (`add-llm-call-path`); `LlmError` with its thirteen codes and `getLlmProvider(pool, ctx, id)` (`add-llm-providers`); `LlmJournal`, `createLlmJournal`, `JournalError` with its five codes, `CallBegin`, `CallEnd`, `CallRecord` (`add-call-journal`); `pinsFor(deps, ctx, flowId, refs)` and `ConfirmationReader` (`add-model-profiles`); `createConfirmationReader` and `holdTx` (`add-profile-editing`); `startFakeLlm` (`add-fake-llm-provider`).
