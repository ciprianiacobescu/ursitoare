## Why

A tool argument typed `number` becomes a Cedar `decimal` in every tenant's policy context, and a value with more than four decimals (a price, a token amount, an FX rate) is refused as `args_unconvertible` even when no policy reads that argument. The refusal also does not say which argument failed. M9's LLM extract nodes pass such values to tools, so a refusal on an argument no policy depends on would stop runs for no safety gain.

Observable result: a `decimal` argument is typed in a tenant's policy context only when a deployed policy names it, so a call with `price: 12.34567` is authorised when no policy names `price` and is still refused when one does; the refusal now carries `{ reason: "args_unconvertible", arg, cause }`; and a deploy can take extra tenant policy sources from an optional provider, which the pending count and the audit event also see (M9's alias grants use it).

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: typing a decimal argument only where a policy names it, naming the refused argument, and the extra-source seam of a policy deploy. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

New: the files named in `Interfaces given`, and the test files of `test-plan.md`. Edited: `src/grants/{args,policy-runtime,policy-sets,index}.ts`, `src/api/policy-routes.ts`, `src/runtimes/invoke/path.ts` and the frozen tests below. Capabilities: `policy-deploy` (three requirements ADDED, three MODIFIED whole with scenario names kept) and `tool-invocation` (one MODIFIED whole). No migration, public route, OpenAPI change (no route, schema or status changes), API error code, action, Cedar fragment, dependency, web change or `docs/` edit. The stored `policy_set.tool_args` row, the Cedar schema and grant compilation (`compileGrant` still takes the full map) are unchanged. The L3 warning that flags an unused decimal argument is out of scope (hardening list).

## Impact

- **Scaffold:** signature stubs for the interfaces below are on the base branch in the files their headers name (functions throw `not implemented`; `MAX_EXTRA_SOURCES` is `0`; `ExtraPolicySources` is declared). Not scaffolded: the optional member `extraSources` of `PolicyRuntime` and of the deps of `createPolicyRuntime`; the third parameter of `pendingGrantCount`; the optional member `extraSources` of `PolicyApiDeps`; the `arg` and `cause` members of the refusal `details` in `src/runtimes/invoke/path.ts`; the export lines of `src/grants/index.ts` (`policyTokens`, `usesWholeArgs`, `narrowDecimalArgs`, `MAX_EXTRA_SOURCES`, `currentExtraSources`, and the type-only `ExtraPolicySources`); the frozen-test edits.
- **Depends on:** none in this plan. Merged and archived: U49 `add-grants-model` (`toolArgTypes`, `toCedarArgs`), U49b `add-policy-deploy` (`createPolicyRuntime`, `deployPolicySet`, the policy routes), U50 `add-tool-invocation` (`authorize`), U11 `add-policy-catalogue` and `add-pdp-cedar` (`buildSchema`, `policySetVersionOf`). `delivered-shapes.md` restates what is used.
- **Changed in place (names kept; at most five per task):** in task 1.2, the five tests that pin a `policySetVersion` literal: `src/grants/policy-runtime.test.ts::C-19bf37d2: a tenant's layer never decides another tenant's request`, `src/grants/policy-runtime.test.ts::C-c43f4f58: load failures deny with an error and are not cached`, `src/grants/policy-deploy.test.ts::C-69aa2085: a deploy stores, audits and swaps the tenant's engine`, `src/grants/policy-deploy.test.ts::C-29fb3606: a repeat on a runtime holding an older engine reloads it` and `src/grants/policy-deploy-stays.test.ts::C-606aa711: a tenant's set can neither take deploying away nor give it away`: the constants `VBASE`, `VA`, `VB` and `VG` become values computed with `policySetVersionOf(buildSchema(), [PLATFORM_SOURCE, ...fragments, ...tenant sources])` (`test-plan.md` § Frozen literals), equal to the old literals today, so a later change of the platform layer, a fragment or the schema edits none of them again. In task 4.1, `src/runtimes/invoke/authorize.db.test.ts::C-c28f570f each refusal reason in order, rows R1 to R10 R13 and R14`: row R7 expects `details` `{ reason: "args_unconvertible", arg: "vendor_name", cause: "type" }`. The grep of the whole tree finds the literal `"args_unconvertible"` in that one test and the three literals only in the three files above.
- **Held, not edited:** `src/grants/policy-deploy.test.ts` rows that read `rt.toolArgs(T)` (`SRC_A1` and the three grants name `amount` and `limit`, and `memo` is a `String`) and the audit payload `{ version, grantIds }` (no extra source, so no `extraIds`); `src/grants/policy-validate.test.ts::C-9e64966c` (an object literal without `extraSources` is still a `PolicyRuntime`, which is why the member is optional); `src/api/policy-routes.test.ts`; `test/support/invoke-runs/harness.ts` and every harness-based test. A scratch run of every Node test under `src/`, `test/arch`, `test/deploy` and `test/tooling` (not `test/journeys`, which needs `web/`) failed only on R7 and on five checks that read `web/`, `.git` or file modes of the scratch copy.
- **Later units:** U63c, U67c and U69 depend on this unit. U67c passes the same provider to `createPolicyRuntime` and to `registerPolicyRoutes`. Any unit that adds platform or fragment Cedar text holds no backslash, follows every `context` with `.name`, `["name"]` or `has`, and follows every access to `args` with `.name`, `["` or `has`, or narrowing turns off for every tenant and `C-76e24d18` fails; the unit that adds a platform policy updates `PLATFORM_POLICY_IDS`.

Shapes of the delivered names above: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (exact shapes in `design.md` § Interfaces)

```ts
// src/grants/args.ts (exported from src/grants/index.ts)
export function policyTokens(texts: readonly string[]): ReadonlySet<string>;
export function usesWholeArgs(texts: readonly string[]): boolean;
export function narrowDecimalArgs(types: Readonly<Record<string, ToolArgType>>, named: ReadonlySet<string>, keepAll?: boolean): Readonly<Record<string, ToolArgType>>;
// src/grants/policy-runtime.ts (exported from src/grants/index.ts)
export interface ExtraPolicySources { (pool: TenantPool, ctx: TenantContext): Promise<readonly { id: string; text: string }[]>; }
export const MAX_EXTRA_SOURCES: number;
// src/grants/policy-sets.ts (exported from src/grants/index.ts)
export function currentExtraSources(pool: TenantPool, ctx: TenantContext): Promise<readonly { id: string; text: string }[]>;
```

**Interfaces taken:** none from another change of this plan; the merged names of `delivered-shapes.md`.

## Out of scope

The L3 warning for an unused decimal argument; narrowing `Long`, `String`, `Bool` and `Set<String>` arguments; any change to the stored `policy_set` row, the Cedar schema or `compileGrant`; the alias-grant compiler, routes and wiring in `src/main.ts` (U67c uses the seam this unit gives); a new action, route, error code or migration.
Tests follow `test-plan.md`. Every test file starts, inside each test body, with `assert.equal(typeof <function under test>, "function")`, wraps every call under test so a throwing stub fails by assertion, closes databases, servers and harnesses in `finally`, takes every time from an injected clock and has no `.`, `[` or `::` in a test name. Red tests import each name from the file its header in `design.md` § Interfaces names, never from an `index.ts`. The criteria of every task are gate-decided; no criterion is STACK-ONLY.
