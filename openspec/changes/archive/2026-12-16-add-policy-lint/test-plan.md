# Test plan: targets, lint rows, module rows

Values were produced by a scratch implementation of this change run against every row (`design.md` § Verification). Each test file declares its own fixtures, because a shared fixture file under `src/assist/` would be a non-test file of the module and `test/support/` would need an Interfaces entry. Each test file wraps every call to new code in a small `attempt` that returns the value or a `threw: <message>` string, so a stub's throw fails an assertion.

## Fixtures

`FLOW` (an object; the tests cast it to `Flow`, it is not validated here):

```json
{ "ursitoare": "0.1", "flow": "lint-demo", "version": "1.0.0", "inputs": { "type": "object" }, "start": "fetch",
  "nodes": {
    "fetch": { "kind": "block", "uses": "invoices.get@1", "with": {}, "next": "ex" },
    "ex": { "kind": "llm.extract", "profile": "default@production", "input": {}, "instructions": "Extract the amount.", "output_schema": { "type": "object" }, "next": "pay" },
    "pay": { "kind": "block", "uses": "erp.create_payment@1", "with": {}, "next": "done" },
    "done": { "kind": "end", "status": "completed" } } }
```

`RF1` is `loadTestFlow("rf-1-invoice-intake")` of `test/support/catalogue/flows.ts` (`delivered-shapes.md` lists its lintable nodes). `G1` is `{ id: "g1", subject: { kind: "role", role: "author" }, tool: "invoices.get@1" }`; `GP(subject, tool = "erp.create_payment@1")` is `{ id: "g2", subject, tool }`. `INPUT` is `{ userId: "u1", roles: ["author"], grants: [G1], aliases: Map { "ex" -> "haiku-fast" }, invokable: Set { "haiku-fast" } }`. `ALL` is `[G1, GP({ kind: "role", role: "author" })]`; `NONE` is `INPUT` with `grants: ALL` and `invokable: Set {}`.

`NG(node, uses)` is `{ code: "LINT_NO_GRANT", node, path: "/nodes/<node>/uses", message: 'block "<uses>" has no grant for your roles or your user; ask an administrator for a grant' }`. `DN(node, path, alias)` is `{ code: "LINT_LLM_DENIED", node, path, message: 'model alias "<alias>" is not granted to you; the node could not call a model' }`. `FETCH` is `NG("fetch", "invoices.get@1")`, `PAY` is `NG("pay", "erp.create_payment@1")`, `EX` is `DN("ex", "/nodes/ex/profile", "haiku-fast")`.

`withEx(patch, drop)` is `FLOW` with the keys of `drop` removed from node `ex` and the members of `patch` set on it. `blk(uses)` is `{ kind: "block", uses, with: {} }`; `llm(kind, extra)` is `{ kind, input: {}, instructions: "x", ...extra }`.

## Target rows (`src/assist/lint-targets.test.ts`)

| Row | Input | Expected | Scenario |
|---|---|---|---|
| T1 | `lintTargets(FLOW)` | `{ blocks: [{ node: "fetch", uses: "invoices.get@1" }, { node: "pay", uses: "erp.create_payment@1" }], llms: [{ node: "ex", field: "profile" }] }` | Targets name the blocks and the model nodes in node-id order |
| T2 | `lintTargets(RF1)` | `blocks` `fetch_invoice` `invoices.get@1`, `lookup_vendor` `erp.lookup_vendor@1`, `notify_rejection` `mail.send@1`, `pay` `erp.create_payment@1`; `llms` `[{ node: "classify", field: null }, { node: "extract", field: null }]` | same |
| T3 | nodes `p1` `llm("llm.extract", { profile: "a@b" })`, `p2` `llm("llm.generate", { model_profile: "fast" })`, `p3` `llm("llm.decide", { profile: "a@b", model_profile: "fast" })`, `p4` `llm("llm.extract", { profile: 5, model_profile: "fast" })`, `p5` `llm("llm.decide", { profile: 5 })`, `p6` `llm("llm.generate", {})` | `blocks` `[]`; `llms` fields `profile`, `model_profile`, `profile`, `model_profile`, `null`, `null`, in `p1` to `p6` order | same |
| T4 | nodes `u1` `blk(5)`, `u2` `blk(null)`, `u3` `{ kind: "block", with: {} }`, `n1` `null`, `n2` `"x"`, `n3` `[]`, `n4` `7`, `ok` `blk("x@1")` | `{ blocks: [{ node: "ok", uses: "x@1" }], llms: [] }` | same |
| T5 | the documents `null`, `5`, `"x"`, `[]`, `{}`, `{ nodes: null }`, `{ nodes: [] }`, `{ nodes: "x" }`, `{ nodes: 5 }` | `{ blocks: [], llms: [] }` for each | same |
| T6 | nodes inserted as `b`, `a`, `a1`, `B`, each `blk("x@1")` | `blocks` node ids `B`, `a`, `a1`, `b` | same |

## Lint rows (`src/assist/lint.test.ts`)

`lint(doc, input)` is `lintFlow(doc, input)` through `attempt`. Each row calls it once with the document and input it names.

| Row | Input | Expected | Scenario |
|---|---|---|---|
| G1 | `lint(FLOW, INPUT)` | `[PAY]` | A block no grant covers is one finding |
| G2 | `lint(FLOW, { ...INPUT, grants: [] })` | `[FETCH, PAY]` | same |
| G3 | `lint(FLOW, { ...INPUT, roles: [] })` | `[FETCH, PAY]` (`G1` is a role grant) | same |
| G4 | `grants: [G1, GP({ kind: "user", userId: "u1" })]` | `[]` | A grant by role or by user counts and another subject's does not |
| G5 | `grants: [G1, GP({ kind: "role", role: "approver" })]` | `[PAY]` | same |
| G6 | `grants: [G1, GP({ kind: "user", userId: "u2" })]` | `[PAY]` | same |
| G7 | `grants: [G1, GP({ kind: "role", role: "author" }, "erp.create_payment@2")]` | `[PAY]` | same |
| G8 | `roles: ["approver", "author"]`, `grants: [G1, GP({ kind: "role", role: "approver" })]` | `[]` | same |
| E1 | `grants: [G1, { ...GP(role author), scope: { kind: "node", flowId: "other-flow", nodeId: "n9" }, args: [{ arg: "amount", op: "lte", value: 100 }] }]` | `[]` | A grant's scope and arguments are not read |
| E2 | `grants: [G1, { ...GP(role author), scope: { kind: "any_step" } }]` | `[]` | same |
| D1 | `lint(FLOW, NONE)` | `[EX]` | A model alias the human may not invoke is one finding at the profile field |
| D2 | `{ ...NONE, invokable: Set { "haiku-fast" } }` | `[]` | same |
| D3 | `{ ...NONE, invokable: Set { "opus-big" } }` | `[EX]` | same |
| D4 | `withEx({ model_profile: "fast" }, ["profile"])`, `NONE` | one finding, path `/nodes/ex/model_profile` | same |
| D5 | `withEx({ model_profile: "fast" })`, `NONE` | one finding, path `/nodes/ex/profile` | same |
| D6 | `withEx({ profile: 5, model_profile: "fast" })`, `NONE` | one finding, path `/nodes/ex/model_profile` | same |
| D7 | `withEx({ profile: 5 })`, `NONE` | one finding, path `/nodes/ex` | same |
| D8 | `withEx({}, ["profile"])`, `NONE` | one finding, path `/nodes/ex` | same |
| D9 | `FLOW`, `NONE` with `aliases` `Map { "ex" -> null }`, then `Map {}`, then `Map { "fetch" -> "haiku-fast" }` | `[]` for each | same |
| D10 | nodes `e` `llm("llm.extract", {})`, `g` `llm("llm.generate", {})`, `d` `llm("llm.decide", {})`; `aliases` `Map { e -> "a1", g -> "a2", d -> "a1" }`; `invokable` `Set { "a2" }`; `NONE` | `[DN("d", "/nodes/d", "a1"), DN("e", "/nodes/e", "a1")]` | same |
| O1 | `lint(RF1, { userId: "u1", roles: [], grants: [], aliases: Map { classify -> "haiku-fast", extract -> "haiku-fast" }, invokable: Set {} })` | `[DN("classify", "/nodes/classify", "haiku-fast"), DN("extract", "/nodes/extract", "haiku-fast"), NG("fetch_invoice", "invoices.get@1"), NG("lookup_vendor", "erp.lookup_vendor@1"), NG("notify_rejection", "mail.send@1"), NG("pay", "erp.create_payment@1")]` | Findings are ordered by path, once per node and code, with escaped paths |
| O2 | nodes `b` `blk("erp.create_payment@1")`, `a` the same, `a/b~c` `blk("x@1")`; `{ ...INPUT, grants: [] }` | `[NG("a", "erp.create_payment@1"), { ...NG("a/b~c", "x@1"), path: "/nodes/a~1b~0c/uses" }, NG("b", "erp.create_payment@1")]` | same |
| K1 | nodes `ag` `{ kind: "agent", tools: ["erp.create_payment@1"], profile: "a@b" }`, `de` `{ kind: "delegate", flow: "x" }`, `sf` `{ kind: "subflow", flow: "x" }`, `ha` `{ kind: "human.approval" }`, `c` `{ kind: "code", language: "js" }`; `{ ...NONE, grants: [], aliases: Map { ag -> "x" } }` | `[]` | Other node kinds are not linted |

## Module rows (`src/assist/index.test.ts`)

The test loads the index with `await import("./index.ts")` inside `try`, so a missing file leaves the surface empty and the assertions fail. The values of the rows come from the same `RF1` and from `INPUT`-like frozen inputs.

| Row | Input | Expected | Scenario |
|---|---|---|---|
| X1 | `LINT_CODES`; the lists `FLOW_ERROR_CODES`, `FLOW_WARNING_CODES`, `FLOW_RESERVED_CODES` imported from `../authoring/index.ts`; `lintFlow` of `{ nodes: { pay: blk("erp.create_payment@1") } }` with `{ userId: "u1", roles: [], grants: [], aliases: Map {}, invokable: Set {} }` | `["LINT_NO_GRANT", "LINT_LLM_DENIED"]`, `Object.isFrozen` `true`; in none of the lists; one finding with keys `["code", "node", "path", "message"]` | The lint codes are a frozen list apart from the validator codes |
| X2 | `lintFlow(RF1, FROZEN)` with `FROZEN` below | `["LINT_LLM_DENIED /nodes/classify", "LINT_NO_GRANT /nodes/lookup_vendor/uses", "LINT_NO_GRANT /nodes/notify_rejection/uses", "LINT_NO_GRANT /nodes/pay/uses"]` as `<code> <path>` | The lint is total and pure over mutated flows |
| X3 | 1,000 documents from the generator below, each linted and targeted with `FROZEN` | the assertions of the scenario: an array and a `blocks` array, the document unchanged, a repeat equal, `node` an own key of `nodes`, one finding per node and code, paths in code-unit order, both codes seen across the run | same |
| X4 | the module specifiers (`from "..."`, `import "..."`, `import("...")`) of `lint.ts`, taken as a set of distinct specifiers; the text of the export lines of `index.ts` that read `from "./lint.ts"` | `["../authoring/index.ts"]` exactly; the value export line names `lintFlow`, `lintTargets` and `LINT_CODES` and an `export type` line names `LintCode`, `LintFinding`, `LintGrant`, `LintInput` and `LintTargets` (inclusion: further names and files are allowed, and no file list is asserted) | The lint file imports only authoring and the index exports the lint |

`FROZEN` is `{ userId: "u1", roles: ["author"], grants: [G1], aliases: Map { extract -> "haiku-fast", classify -> "opus-big" }, invokable: Set { "haiku-fast" } }`, deep-frozen with `Object.freeze` over every object and array. A `Map` and a `Set` cannot be frozen that way, so the test makes them unwritable: after building them it defines on each, with `Object.defineProperty(target, name, { value: () => { throw new Error("<name> on an unwritable collection"); } })`, the members `set`, `delete`, `clear` (map) and `add`, `delete`, `clear` (set). A write by the lint then throws, and X3 fails by its own `attempt` check.

## Mutation generator (copied from `whole.test.ts::C-c6bddbec 1000 random mutations never crash`, where it is private)

- `xorshift(seed)`: `s = seed >>> 0`; each call runs `s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0` and returns `s`. The seed is `2463534242`.
- `collectPaths(value, prefix, out)`: for an object or array, for each `[key, child]` of `Object.entries(value)`, push `[...prefix, key]` (the key as a number for an array) and recurse into `child`.
- `mutate(root, next)`: collect the paths of `root`; take `path = paths[next() % paths.length]`; walk to its parent; `choices = [undefined, null, 0, "", {}, [], "${{", "__proto__"]`; `pick = choices[next() % choices.length]`; for `undefined`, `splice(Number(last), 1)` on an array parent and `Reflect.deleteProperty(parent, last)` otherwise; else `parent[last] = pick`.
- Per document (1,000 of them, in order): parse `JSON.stringify(RF1)` afresh, then `1 + (next() % 3)` calls of `mutate`.
