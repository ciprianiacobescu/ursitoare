## Why

The LLM author of M10 drafts a flow and repairs it from the validator's errors. A draft can pass the validator and still name something the person asking is not allowed to use: a block that none of their grants covers, or a model alias they may not invoke. A run would stop at the policy check; this lint says so first, so the repair loop can feed the finding back like a validator error. It is a separate report, not a validator layer: a finding depends on who asks and on the policy deployed at that moment, so it is never stored with a version.

Observable result: `lintFlow` over a flow with `fetch` (`invoices.get@1`), `pay` (`erp.create_payment@1`) and a model node `ex`, for user `u1` with role `author`, one grant of role `author` for `invoices.get@1`, `ex` resolving to `haiku-fast` and `haiku-fast` invokable, returns exactly one finding, `LINT_NO_GRANT` for `pay` at `/nodes/pay/uses`; with an empty `invokable` it adds `LINT_LLM_DENIED` for `ex` at `/nodes/ex/profile`. The function is pure: the caller supplies the grants, the aliases and the invokable set as plain values.

Batch `m10-assist` (U71, U71v, U71a, U72a, U72, U72b, U73a, U73s, U73 in plan order; closing unit `add-web-authoring-assist`, test `e2e/test_m10_assist.py`, acceptance profile `none`) delivers M10: an author describes a flow and the LLM author drafts it with a capped repair loop; approved-fact context reaches LLM nodes. This unit's part: the policy lint, two codes and the function that names the nodes to resolve before it runs. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack run of the journey, not by a gate. M10 delegate rulings: in the private run directory.

## What Changes

- New `src/assist/lint.ts`, `src/assist/index.ts` and three test files. Capability `policy-lint` ADDED (seven requirements). No requirement of another capability is modified.
- No migration, route, Cedar action or fragment, API error code, config key, `src/main.ts` edit, `test/arch/modules.ts` edit, document edit or web change, and no change to the validator, its code lists or `VALIDATOR_VERSION`.

## Impact

- **Scaffold:** a signature stub of `src/assist/lint.ts` is on the base branch (functions throw `Error("not implemented")`; `LINT_CODES` holds the frozen list of its two codes; the stub imports only the type `Flow`). Not scaffolded: `src/assist/index.ts` (its value and `export type` lines are task 3.1).
- **Depends on** (merged and archived): U22 `add-flow-format-model` (`Flow`, `FlowNode`, `escapePointer`) and U25 `add-flow-validator` (the `Issue` shape that `LintFinding` follows, `FLOW_ERROR_CODES`, `FLOW_WARNING_CODES`, `FLOW_RESERVED_CODES`), both through `src/authoring/index.ts`.
- **Shapes the caller reads** (named only; this change depends on none of them and imports nothing from them): U23 `add-taint-static` (`flowCapabilities`, reported beside the lint by U72), U49 `add-grants-model` (`GrantRecord`) and U49b `add-policy-deploy` (`PolicySetRecord`). No M9 name is taken (`design.md` names two M9 behaviours for context only). Shapes: `delivered-shapes.md`.
- **Frozen tests:** this unit edits none (`design.md` § Frozen tests; `add-context-validation` edits the validator tests, this unit does not); the validator and architecture tests are held and run.
- **Rulings:** M10 delegate rulings: in the private run directory.

**Interfaces given** (exact shapes in `design.md` § Interfaces)

```ts
// src/assist/lint.ts   (imports the type Flow and the value escapePointer from ../authoring/index.ts)
export type LintCode = "LINT_NO_GRANT" | "LINT_LLM_DENIED";
export const LINT_CODES: readonly LintCode[];
export interface LintFinding { code: LintCode; node: string; path: string; message: string }
export interface LintGrant { id: string; subject: { kind: "role"; role: string } | { kind: "user"; userId: string }; tool: string }
export interface LintInput { readonly userId: string; readonly roles: readonly string[]; readonly grants: readonly LintGrant[]; readonly aliases: ReadonlyMap<string, string | null>; readonly invokable: ReadonlySet<string> }
export interface LintTargets { blocks: { node: string; uses: string }[]; llms: { node: string; field: "profile" | "model_profile" | null }[] }
export function lintTargets(flow: Flow): LintTargets;
export function lintFlow(flow: Flow, input: LintInput): LintFinding[];
```

**Interfaces taken:** the names of `delivered-shapes.md`, merged: `Flow`, `escapePointer` and the three code lists of `src/authoring/index.ts`, and `loadTestFlow` of `test/support/catalogue/flows.ts`. Later units: U72b calls `lintTargets` and `lintFlow` through `src/assist/index.ts` and fills `LintInput` from the deployed policy.

## Out of scope

The inputs (the deployed grant set, the alias of each node, the engine check behind `invokable`: U72b supplies them); argument and step conditions of a grant; the tool list of an `agent` node, hook blocks, `delegate` and `subflow` targets; a validator layer, a stored lint result or a route that serves one; any prompt or repair loop (U72, U72b).
