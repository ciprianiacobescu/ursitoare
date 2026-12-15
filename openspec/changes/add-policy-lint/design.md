## Context

The LLM author of M10 (U72) drafts a flow for the person who asked and repairs it from the validator's errors. A draft can pass the validator and still name a block that none of that person's grants covers, or a model alias they may not invoke; a run would stop at the policy check. The lint reports both before then, so the repair loop can feed them back like validator errors. This unit adds only the check: one pure function, a helper that names the nodes it reads, and the module index. It adds no table, route, action, error code, config key or web change.

## Decisions

1. **A separate report, not a validator layer.** `Layer` (`src/authoring/validate/types.ts:3`) is mirrored by the web (`web/src/flows/diagnostics.ts:4`) and a validation is stored with its version (`flow_version.validation`, migration `0270`). A finding depends on who asks and on the policy deployed at that moment, so it must not become a property of the version. The lint has its own type, `LintFinding` (an `Issue` without `layer`), its own two codes and its own function; it leaves the validator's code lists, the documents of `docs/authoring/diagnostics.md` and `VALIDATOR_VERSION` alone (scenario "The lint codes are a frozen list apart from the validator codes"; the validator tests are held).
2. **Plain values in, findings out.** `assist` may import `core`, `authoring`, `llm`, `registry`, `pdp` and `observability`, not `tenancy`, `db`, `audit` or `grants`. The function takes values that the `api` layer reads and imports `authoring` only.
3. **The inputs** (U72b's glue supplies them; this unit proves the function over values):
   - `userId` and `roles`: the person who asked.
   - `grants`: `{ id, subject, tool }` of the grants that the current deployed policy set names, so the lint reads what a run would read; scope and arguments are dropped on purpose (decision 5).
   - `aliases`: node id -> the model alias the node's profile resolves to, `null` when it does not resolve.
   - `invokable`: the aliases for which the deployed policy engine allows `invoke_llm` to the person. The glue fills it by evaluating the request that the run's own call path builds (M9's `invokeLlmRequest`), never a hand-built one, so the lint and a run ask one question; how several nodes that share an alias reduce to one entry is the glue's rule. This unit builds no request and calls no engine: it tests set membership.
   - `lintTargets(flow)` exists so the glue knows which nodes to resolve before it calls `lintFlow`.
4. **Which nodes, which field.** The lint covers `block` nodes (by `uses`) and `llm.extract`, `llm.generate` and `llm.decide` nodes. A model node's profile field is `profile` when that is a string, else `model_profile` when that is a string, else none: the order in which a run picks a node's profile (M9's `effectiveProfileRef`), so the reported path names the field a run reads. Nothing else is read: the tool list of an `agent` node, hook blocks and `delegate` and `subflow` targets are out of scope.
5. **Grant rule.** A block is covered when some grant has `tool` equal to `uses` (exact text, so `erp.create_payment@2` does not cover `@1`) and a subject that is a role in `roles` or the user `userId`. Scope and argument conditions are not read: the lint answers "has a grant", and only a run's own check can decide a node's argument and step conditions, so a grant scoped to another flow's node still counts here (scenario "A grant's scope and arguments are not read").
6. **Model rule.** `LINT_LLM_DENIED` when the node's alias is a string outside `invokable`. A `null` or missing alias is silent: the validator already reports an unresolved profile as `L2_UNKNOWN_MODEL_PROFILE`.
7. **Order, uniqueness, paths.** Findings sort by path, then code, by code-unit comparison (`<`), not by locale, so the order is the same on every machine; a node is one kind, so it yields at most one finding. Node ids are escaped as pointer segments with `escapePointer` (`~` as `~0`, `/` as `~1`), as the validator does, so a path equals the validator's path for the node; for a valid id (`^[a-z][a-z0-9_]{0,127}$`) the escape changes nothing, and a draft with a bad id still gets a well-formed path. `node` holds the id as written.
8. **Total and pure.** `lintTargets` reads `nodes` only when it is a non-array object and a node only when it is a non-array object, and `lintFlow` reads grants and roles with no assumption beyond their types. Nothing is modified and no state is kept. The mutated-document test gives the lint a map and a set that throw on a write, so a hidden write fails the test.
9. **Module and files.** `src/assist/lint.ts` and `src/assist/index.ts` are the module's first files; a later unit adds other files to `src/assist` and exports to its index, so this change constrains only `lint.ts` and the presence of its eight names in the index. The `assist` row of `test/arch/modules.ts:99` already allows `authoring`, so there is no module edit; the index exports (at least) the three values and, as `export type` lines, the five types, so U72 imports through the index; the import rule is on `lint.ts` alone (scenario "The lint file imports only authoring and the index exports the lint"). The scratch run (§ Verification) had `test/arch` pass with both files present.
10. **Messages** speak to the person who asked ("your roles", "to you"), because U72 feeds them back to the author unchanged and shows them beside validator errors. They quote only the draft's own `uses` text or an alias name that the node's own profile resolved to.

## Limits

What the lint does not decide, stated so that no caller reads a clean result as a promise:

- **Blocks read grants only.** For a block the lint reads the deployed grant set. A tenant that permits `invoke_tool` through its own Cedar text outside grants gets a false `LINT_NO_GRANT` for a block that text permits, and its repair loop may not converge. Hardening item: lint by evaluating the policy engine once checks without arguments exist.
- **Conditions are not read.** A grant's argument and step conditions and a tenant forbid on `invoke_tool` are decided by a run's own check, and the platform's forbid on activation by the activation check, not here. A clean lint means "has a grant", not "a run will be allowed".
- **Models follow the engine's answer.** `LINT_LLM_DENIED` is as exact as the `invokable` set the caller built from the deployed engine; the lint adds no rule of its own.
- **As current as its inputs.** A grant created but not yet deployed does not count, and one revoked but not yet redeployed still does, as in a run.
- **Kinds.** Only `block` and the three `llm.*` kinds are linted.

## Failure cases

- `grants` empty: every block target is a finding. `roles` empty: only user grants count. `invokable` empty: every resolved alias is denied.
- A node whose alias is `null` or absent from `aliases`: no finding (decision 6).
- A document that is not an object, an array as `nodes`, a node that is not an object, a `uses` that is not a string: skipped, no throw (rows T4, T5, X3).
- The input is typed plain data built by `api`; the function does not validate its members, and a caller that passes a non-array `roles` gets a `TypeError` from the language, which U72b's glue never produces.
- No stage can fail halfway: the function builds one array and returns it.

## Interfaces

Given, equal to `proposal.md`; the scaffold stubs them (proposal § Impact). Taken: `delivered-shapes.md`.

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

## Frozen tests

This unit edits none of them (add-context-validation edits them; this unit does not), so no test changes in place and no literal moves. These hold unedited and are run in task 3.1: `src/authoring/validate/whole.test.ts`, `src/authoring/validate/diagnostics.test.ts` and `src/authoring/validate/node-id-bound.test.ts` (the lint codes are not validator codes, so `EXPECTED_ERROR_CODES`, the case files, the diagnostics document and the version do not move in this unit), and `test/arch/modules.test.ts`, `test/arch/imports.test.ts` and `test/arch/error-codes.test.ts` (the `assist` row is not edited; the lint codes are not `ApiError` codes).

## Verification and UNVERIFIED

Run in a scratch copy of `src/`, `test/` and `docs/` at main@8edda6e4 with Node 24.22.2 and the two source files and three test files of this change written to this plan: every row passes; `tsc` reports no error in `src/assist` (errors elsewhere in the scratch come from the missing `web/` folder); `eslint --max-warnings=0` passes on `src/assist`; the held validator tests and `test/arch/modules.test.ts`, `imports.test.ts`, `hygiene.test.ts` and `error-codes.test.ts` pass with the files present. The red state of each task was run: after task 1 (`lintTargets` done, a stub `lintFlow`, no index) the targets test passes and the other nine fail by assertion; after task 2 (the full `lint.ts`, no index) seven pass and the three index tests fail by assertion. A stub that throws fails each row because every call goes through `attempt`.

Nothing is stack-only and no provider is involved. The two M9 behaviours named in decisions 3 and 4 (the order in which a run picks a node's profile, and the request builder of the run's call path) are read from the M9 specs, not run here; if either changes, the `field` rule of `lintTargets` and U72b's glue change with it, and no row of this plan moves.
