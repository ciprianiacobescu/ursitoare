# Test plan: shapes, the registry check, capabilities, codes and documents

Values come from a scratch implementation (`design.md` § UNVERIFIED and verification). Stamp, loader, catalogue and main rows: `test-plan-registry.md`.

## Fixtures

`URI` is `resource://policies/ap-limits`; `ENTRY` is `{ source: URI, tier: "approved" }`; `PRIV` is `{ uri: URI, tier: "approved", dataClass: "private" }`, `PUB` the same with `public`. `SCHEMA` is `{ type: "object", properties: { summary: { type: "string" } }, required: ["summary"] }`. `FLOW(id, node)` is `{ ursitoare: "0.1", flow: "fixture", version: "1.0.0", inputs: { type: "object", properties: {} }, start: id, nodes: { [id]: node, done: { kind: "end", status: "completed" } } }`. The nodes, each with `context: [ENTRY]` unless a row says otherwise: `extract` is `{ kind: "llm.extract", input: { text: "hello" }, instructions: "Summarise.", output_schema: SCHEMA, next: "done" }`, `generate` the same with `kind: "llm.generate"`, `decide` is `{ kind: "llm.decide", input: { text: "hello" }, instructions: "Decide.", outcomes: ["yes", "no"], cases: { yes: "done", no: "done" } }`, `agent` is `{ kind: "agent", input: { text: "hello" }, goal: "Do it.", tools: ["kb.search@1"], max_steps: 3, output_schema: SCHEMA, next: "done" }`. `withSources(list)` is `{ ...caseCatalogue(), contextSource(uri) { asked.push(uri); return structuredClone(list.find((d) => d.uri === uri)); } }`.

## Shape rows (`src/authoring/validate/context-l1.test.ts`)

Through `validateFlow(FLOW("ex", node), caseCatalogue())` with `extract` renamed `ex`; the rows, their inputs and their codes and paths are those of the two scenarios (SC1 to SC6 on the `scope` forms, SC1 again on `generate`, `decide` and `agent`; F1 to F16 in the order of the scenario's THEN: `budget`, `tier`, the entries `{}`, `source: ""`, `trust: 1` and `5`, then `context_budget`); each failing row asserts `layers_run` `["L1"]` and each passing row that no error has layer `L1` (from task 3 on `ok` is false there).

## Source rows (`src/authoring/validate/context-l2.test.ts`)

| Row | Input | Outcome |
|---|---|---|
| C1 | `withSources([PRIV])` on `FLOW("extract", extract)` and the same for `generate`, `decide`, `agent` | ok, `layers_run` `["L1","L2","L3"]`, `asked` `[URI]` each |
| C2 to C4 | `extract` with `withSources([])`; with only `resource://other`; with `caseCatalogue()` | the error of the scenario, `layers_run` `["L1","L2"]` |
| C5, C6 | `tier: "unreviewed"` with `[PRIV]`; with `[]` | ok; the C2 error |
| C7 | `generate`, `decide`, `agent` (as in C1) with `[]` | the error at each node's own path |
| C8 | `context: [{ source: "resource://a/1" }, { source: "resource://a/2" }]`, `[]` | two errors; `asked` `["resource://a/1", "resource://a/2"]` |
| C9 | the flow of the case file (`readFileSync` of `test/support/flow-cases/invalid/l2-unknown-context-source.yaml`, node `extract`) with `catalogueFromJson(readFileSync("test/support/catalogue/blocks.v0.json", "utf8"))` | the error of C2 with `resource://policies/none` in its message |

## Capability rows (`src/authoring/taint/context-private.test.ts`)

Flows `{ nodes: { ex: <node> } }` (the agent with `tools: []`), `context: [ENTRY]`, catalogue `{ ...loadTestCatalogue(), contextSource }` as listed.

| Row | Node, entry, lookup | Outcome |
|---|---|---|
| P1, P2 | `llm.extract`; answers `PRIV`; `PUB` | one `reads_private` site, flags `(false, true, false)`; all `[]` |
| P3 | answers `undefined` | the result of P1 |
| P3b | `capabilityEvidence` only, over `registryCatalogue([], [])` (from `src/registry/catalogue.ts`, no extras, so its `contextSource` answers `undefined`) | the result of P1 |
| P4 | no `contextSource` | all `[]`, flags false |
| P5, P6 | `tier: "unreviewed"` with `PRIV`; the entry `5` with `PRIV` | the site in both `reads_untrusted` and `reads_private` (tool `URI`; tool `""`) |
| P7 to P9 | `llm.generate`, `llm.decide`, `agent` with `PRIV` | the result of P1 |
| P10, P11 | the trifecta flow of the scenario with `PRIV`; `PUB` | one `W_LETHAL_TRIFECTA`; `warnings` `[]` |

## Code rows (`src/authoring/validate/context-codes.test.ts`; each title starts with its scenario's C-id)

Z1 (code lists): 49 codes; `[34]` to `[37]` are `L2_DECIDE_CASE_EXTRA`, `L2_DECIDE_ABSTAIN_UNKNOWN`, `L2_UNKNOWN_CONTEXT_SOURCE`, `L3_REF_UNKNOWN_NODE`; the slices at 19 and 37 hold 19 `L1_`, 18 `L2_` and 12 `L3_` codes; 5 warning codes; `EXPECTED_ERROR_CODES` equals the list. Z2 (case file): `flowCases("invalid").length` 117; the case `l2-unknown-context-source` expects `["L2_UNKNOWN_CONTEXT_SOURCE"]` and `caseCatalogue()` gives exactly that. Z3 (diagnostics): `DIAGNOSTICS.length` 64, `DIAGNOSTICS[36]` the entry of design decision 7, the file equals `renderDiagnosticsDoc()` and holds the section lines after the abstain section. Z4 (node id): `VALIDATOR_VERSION` 4, `MAX_NODE_ID_LENGTH` 128, 49 codes.

## Static agreement corpus (`src/authoring/taint/context-corpus.test.ts`)

Row Z5 builds the corpus the scenario names (`flowCases` of `invalid`, `valid` and `warnings` through `parseCatalogueFlow`, plus `loadTestFlow` for each of `TEST_FLOW_NAMES`, the 3 RF-1 flows) and analyses it with `analyzeTaint(flow, caseCatalogue())`. It checks the counts of the scenario, that `producedTaint` equals the static result of every node, and that `invalid/l2-unknown-context-source` has the nodes `done` and `extract`.

## Node-id rows (held)

The rows are the held test's: ids of 1, 127, 128, 129 and 200 characters, a 129-character `start`, reference and upper-case key. Row Z4 moves only the constants.

## Catalogue C40 (held)

The test catalogue plus `ur.block@1`, `pf.block@1` and the delegate `n8n`/`calc`, as the held taint test builds it.

## L2 rows (held)

The profile rows L1 to L9 belong to an earlier plan; their scenario is unchanged and its test runs in task 3.

## Document rows

D1 (`src/authoring/format/format-doc-context.test.ts`) reads `docs/authoring/format.md` (`existsSync` first), collapses whitespace, checks each of the four sentences of the scenario occurs once and `missingDocTerms` is `[]`.
