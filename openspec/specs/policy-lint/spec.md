# policy-lint Specification

## Purpose
The policy lint: a report, separate from validation, that names the blocks and the model aliases of a flow which the deployed policy would refuse the person who asks. It is a pure function over plain values in the `assist` module: the caller supplies the person's grants, the model alias each model node resolves to, and the aliases the deployed engine lets that person invoke.

## Requirements

### Requirement: The lint is a separate report with two codes
`lintFlow(flow, input)` SHALL return an array of findings `{ code, node, path, message }`, never a validator `Issue`: a finding SHALL have no `layer`. `LINT_CODES` SHALL be the frozen array `["LINT_NO_GRANT", "LINT_LLM_DENIED"]`, and neither code SHALL appear in `FLOW_ERROR_CODES`, `FLOW_WARNING_CODES` or `FLOW_RESERVED_CODES`. The lint SHALL NOT change the validator's result, a stored validation or `VALIDATOR_VERSION`.

#### Scenario: The lint codes are a frozen list apart from the validator codes
- **WHEN** the test imports `./index.ts`, reads `LINT_CODES`, checks each code against the three validator lists of `src/authoring/index.ts`, and lints the flow `{ nodes: { pay: { kind: "block", uses: "erp.create_payment@1", with: {} } } }` for an input with no roles, no grants, no aliases and no invokable alias
- **THEN** `LINT_CODES` equals `["LINT_NO_GRANT", "LINT_LLM_DENIED"]` and `Object.isFrozen(LINT_CODES)` is `true`; neither code is in any of the three lists; the result has one finding whose keys, in order, are `code`, `node`, `path`, `message`

### Requirement: A block that no grant covers is a LINT_NO_GRANT finding
For each node whose `kind` is `block` and whose `uses` is a string, `lintFlow` SHALL give one finding with code `LINT_NO_GRANT`, the node id as `node`, the path `/nodes/<id>/uses` and the message `block "<uses>" has no grant for your roles or your user; ask an administrator for a grant`, when no entry of `input.grants` has a `tool` equal to `uses` and a subject that is a role named in `input.roles` or the user `input.userId`. It SHALL read only the `tool` and the `subject` of a grant, so a grant's scope and arguments never change the answer.

#### Scenario: A block no grant covers is one finding
- **WHEN** rows G1 to G3 of `test-plan.md` § Lint rows lint `FLOW` (blocks `fetch` using `invoices.get@1` and `pay` using `erp.create_payment@1`, and the model node `ex`) for user `u1` with roles `["author"]`, the one grant `g1` (role `author`, tool `invoices.get@1`), alias `ex` -> `haiku-fast` and invokable `{ "haiku-fast" }`, then with no grants, then with no roles
- **THEN** G1 returns exactly one finding, `{ code: "LINT_NO_GRANT", node: "pay", path: "/nodes/pay/uses", message: 'block "erp.create_payment@1" has no grant for your roles or your user; ask an administrator for a grant' }`; G2 and G3 return two findings, `fetch` (`/nodes/fetch/uses`) then `pay`, with no `LINT_LLM_DENIED`

#### Scenario: A grant by role or by user counts and another subject's does not
- **WHEN** rows G4 to G8 add a second grant for `erp.create_payment@1`: to user `u1`; to role `approver`; to user `u2`; to role `author` but for `erp.create_payment@2`; and, with roles `["approver", "author"]`, to role `approver`
- **THEN** G4 returns `[]` and G8 returns `[]`; G5, G6 and G7 each return the one `pay` finding of G1

#### Scenario: A grant's scope and arguments are not read
- **WHEN** rows E1 and E2 give the grant for `erp.create_payment@1` to role `author` with the extra members `scope: { kind: "node", flowId: "other-flow", nodeId: "n9" }` and `args: [{ arg: "amount", op: "lte", value: 100 }]` (E1), then `scope: { kind: "any_step" }` (E2)
- **THEN** both return `[]`: the grant counts whatever its scope and arguments say, and the run's own check decides later

### Requirement: A model node whose alias the human may not invoke is a LINT_LLM_DENIED finding
For each node whose `kind` is `llm.extract`, `llm.generate` or `llm.decide`, with `alias = input.aliases.get(<id>)`, `lintFlow` SHALL give one finding with code `LINT_LLM_DENIED` when `alias` is a string that `input.invokable` does not hold, and none when `alias` is `null` or the map holds no entry for the node. Its message SHALL be `model alias "<alias>" is not granted to you; the node could not call a model` and its path `/nodes/<id>/profile` when the node's profile field is `profile`, `/nodes/<id>/model_profile` when it is `model_profile`, and `/nodes/<id>` when it has none. The profile field SHALL be `profile` when the node's `profile` is a string, else `model_profile` when its `model_profile` is a string, else none.

#### Scenario: A model alias the human may not invoke is one finding at the profile field
- **WHEN** rows D1 to D8 lint `FLOW` for user `u1` whose grants cover both blocks, alias `ex` -> `haiku-fast`, and an `invokable` that is empty (D1), `{ "haiku-fast" }` (D2) or `{ "opus-big" }` (D3); then with `ex` carrying `model_profile: "fast"` and no `profile` (D4), both fields (D5), `profile: 5` with `model_profile: "fast"` (D6), `profile: 5` alone (D7) or neither (D8); and then rows D9 and D10 with the alias `null`, an empty map, or an entry for the block `fetch` only, and with three model nodes
- **THEN** D1 and D3 return exactly `[{ code: "LINT_LLM_DENIED", node: "ex", path: "/nodes/ex/profile", message: 'model alias "haiku-fast" is not granted to you; the node could not call a model' }]` and D2 returns `[]`; D4 to D8 report at `/nodes/ex/model_profile`, `/nodes/ex/profile`, `/nodes/ex/model_profile`, `/nodes/ex` and `/nodes/ex`; D9 returns `[]` for each of its three maps; D10 (`llm.extract` `e` -> `a1`, `llm.generate` `g` -> `a2`, `llm.decide` `d` -> `a1`, invokable `{ "a2" }`) returns the findings for `d` (`/nodes/d`) then `e` (`/nodes/e`), both naming `a1`

### Requirement: Findings are ordered, once per node and code, with pointer paths
`lintFlow` SHALL return its findings sorted by `path` and then by `code`, both compared by UTF-16 code units, with at most one finding per node and code. A node id in a path SHALL be escaped as a JSON pointer segment, `~` as `~0` and `/` as `~1`, so that a path equals the validator's path for the same node; the `node` member SHALL hold the id as written.

#### Scenario: Findings are ordered by path, once per node and code, with escaped paths
- **WHEN** rows O1 and O2 lint the `rf-1-invoice-intake` flow for a user with no roles and no grants, aliases `classify` and `extract` -> `haiku-fast` and an empty `invokable` (O1), then a flow whose block nodes are `b` and `a` (both `erp.create_payment@1`) and `a/b~c` (`x@1`) for an input with no grants (O2)
- **THEN** O1 returns six findings in this order: `LINT_LLM_DENIED` at `/nodes/classify`, `LINT_LLM_DENIED` at `/nodes/extract`, then `LINT_NO_GRANT` at `/nodes/fetch_invoice/uses`, `/nodes/lookup_vendor/uses`, `/nodes/notify_rejection/uses` and `/nodes/pay/uses`, each with the message of its rule and no node twice for one code; O2 returns the nodes `a` (`/nodes/a/uses`), `a/b~c` (`/nodes/a~1b~0c/uses`) and `b` (`/nodes/b/uses`) in that order

### Requirement: Only block and model nodes are linted, and lintTargets names them
`lintTargets(flow)` SHALL return `{ blocks, llms }`: `blocks` holds `{ node, uses }` for every node of kind `block` with a string `uses`, and `llms` holds `{ node, field }` for every node of kind `llm.extract`, `llm.generate` or `llm.decide`, `field` being the profile field of the previous requirement or `null`; both lists SHALL be sorted by node id in UTF-16 code-unit order. A document that is not an object, whose `nodes` is not an object (an array included), a node that is not an object, and a `uses` that is not a string SHALL be skipped. `lintFlow` SHALL give no finding for any other node kind (`agent`, `delegate`, `subflow`, `human.approval`, `code` and the rest).

#### Scenario: Targets name the blocks and the model nodes in node-id order
- **WHEN** rows T1 to T6 call `lintTargets` on `FLOW`, on `rf-1-invoice-intake`, on six model nodes with the field combinations of T3, on a flow with five unusable nodes and one usable block, on nine documents that are not flows, and on blocks `b`, `a`, `a1`, `B`
- **THEN** T1 returns `blocks` `[{ node: "fetch", uses: "invoices.get@1" }, { node: "pay", uses: "erp.create_payment@1" }]` and `llms` `[{ node: "ex", field: "profile" }]`; T2 returns four blocks (`fetch_invoice`, `lookup_vendor`, `notify_rejection`, `pay`) and `llms` `[{ node: "classify", field: null }, { node: "extract", field: null }]`; T3 returns the fields `profile`, `model_profile`, `profile`, `model_profile`, `null`, `null`; T4 returns only `{ node: "ok", uses: "x@1" }`; T5 returns `{ blocks: [], llms: [] }` nine times; T6 returns the order `B`, `a`, `a1`, `b`

#### Scenario: Other node kinds are not linted
- **WHEN** row K1 lints a flow of the nodes `ag` (`agent`, `tools: ["erp.create_payment@1"]`, `profile: "a@b"`), `de` (`delegate`), `sf` (`subflow`), `ha` (`human.approval`) and `c` (`code`) for an input with no grants, an empty `invokable` and the alias `ag` -> `x`
- **THEN** the result is `[]`

### Requirement: The lint is total and pure
`lintFlow` and `lintTargets` SHALL never throw for any value given as the flow, SHALL NOT modify the flow or any member of the input, and SHALL give the same result for the same arguments.

#### Scenario: The lint is total and pure over mutated flows
- **WHEN** rows X2 and X3 lint `rf-1-invoice-intake` and then 1,000 documents made from it by the seeded generator of `test-plan.md` § Mutation generator, for a deeply frozen input whose alias map and invokable set refuse every write
- **THEN** the unmutated flow gives four findings, `LINT_LLM_DENIED` at `/nodes/classify` and `LINT_NO_GRANT` at `/nodes/lookup_vendor/uses`, `/nodes/notify_rejection/uses` and `/nodes/pay/uses`; for every one of the 1,000 documents `lintFlow` returns an array and `lintTargets` an object with a `blocks` array, the document's JSON is unchanged, a second `lintFlow` call is deep-equal to the first, every finding's `node` is an own key of the document's `nodes`, no node has two findings of one code, the paths are in code-unit order, and across the run both `LINT_LLM_DENIED` and `LINT_NO_GRANT` occur

### Requirement: The lint lives in `src/assist/lint.ts`, which imports only authoring
`src/assist/lint.ts` and `src/assist/index.ts` SHALL exist. `src/assist/lint.ts` SHALL import only `../authoring/index.ts`. `src/assist/index.ts` SHALL export, at least, the values `lintFlow`, `lintTargets` and `LINT_CODES` and, as types, `LintCode`, `LintFinding`, `LintGrant`, `LintInput` and `LintTargets`, all from `./lint.ts`. The `assist` row of the module graph SHALL stay as it is. No other file of `src/assist` and no other export of its index is constrained here.

#### Scenario: The lint file imports only authoring and the index exports the lint
- **WHEN** row X4 reads the module specifiers of `src/assist/lint.ts` and the export lines of `src/assist/index.ts`
- **THEN** the distinct specifiers of `lint.ts` are exactly `../authoring/index.ts`; the export lines of `index.ts` that read from `./lint.ts` name all eight names, the values in a value `export` and the types in `export type`; the test makes no assertion about any other file of `src/assist` or any other specifier of `index.ts`
