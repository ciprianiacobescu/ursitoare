# flow-validation Specification

## Purpose
Decide whether a flow document is well formed, uses only known blocks, roles and flows, and moves data and untrusted content safely, reporting every problem as a coded, located diagnostic that a person can look up.

## Requirements

### Requirement: The code lists
`FLOW_ERROR_CODES` SHALL hold the 49 layer codes of L1, L2 and L3, `FLOW_WARNING_CODES` the 5 warning codes and `FLOW_RESERVED_CODES` the reserved `INTERNAL_ERROR`, as `codes.md` lists them; the hook codes of layer `H` live in `HOOK_ERROR_CODES` and `HOOK_WARNING_CODES` (capability `hooks-static`), never in these three lists.

#### Scenario: The code lists are exact
- **WHEN** `FLOW_ERROR_CODES`, `FLOW_WARNING_CODES` and `FLOW_RESERVED_CODES` are read
- **THEN** `FLOW_ERROR_CODES` has 49 distinct entries, the first 19 starting `L1_`, the next 18 `L2_` (the last of them `L2_UNKNOWN_CONTEXT_SOURCE`, right after `L2_DECIDE_ABSTAIN_UNKNOWN`, which follows `L2_DECIDE_CASE_EXTRA`), the last 12 `L3_`; `FLOW_WARNING_CODES` equals `["W_LETHAL_TRIFECTA", "W_TAINT_TO_OPAQUE_CALL", "W_OPTIONAL_REFERENCE", "W_SUSPICIOUS_INTERPOLATION", "W_CODE_FORBIDDEN_API"]`; `FLOW_RESERVED_CODES` equals `["INTERNAL_ERROR"]`; no code is in two lists

### Requirement: validateFlow runs three gated layers
`validateFlow` SHALL run L1, then L2 only when L1 produced no error, then L3 only when L2 produced none, then layer `H` (capability `hooks-static`) only when L1 to L3 produced no error and the document declares a hook, and return issues sorted by layer, path, code and message with `layers_run` naming the layers that ran; a document that declares no hook gets `layers_run` `["L1", "L2", "L3"]` and the result it always had.

#### Scenario: RF-1 and its variants validate
- **WHEN** `validateFlow` checks `loadTestFlow("rf-1-invoice-intake")`, `"rf-1-core"` and `"rf-1-core-approval"` against `loadTestCatalogue()`
- **THEN** each result has `ok: true`, `errors: []` and `layers_run: ["L1", "L2", "L3"]`; the RF-1 result has exactly one warning, `W_LETHAL_TRIFECTA`, with node `null`, path `/nodes` and a message that contains `invoices.get@1` and `erp.create_payment@1`

#### Scenario: Layers gate, order is stable, non-objects fail in L1
- **WHEN** `validateFlowText` checks `l1-required-start` and `l2-unknown-block` (case files), RF-1 with its `nodes` keys reversed, and `validateFlow` is given `null`, `5`, `"x"`, `[]`, `true` and `{}`
- **THEN** the first has `layers_run: ["L1"]`, the second `["L1", "L2"]`; the reversed RF-1 result deep-equals the original; each of the six values gives `ok: false`, at least one error, every error `layer: "L1"`, and no call throws

### Requirement: Every error code has a case file
Each file in `test/support/flow-cases/invalid/` SHALL yield exactly the distinct error codes in its `# expect:` header, all from one layer, with that layer last in `layers_run`; each of the 49 codes SHALL be expected by some file.

#### Scenario: Each invalid case yields exactly its codes
- **WHEN** every invalid case file (117) is run through `validateFlowText(text, "yaml", caseCatalogue())`
- **THEN** for each, `ok` is false, the sorted distinct codes of `errors` equal `expect`, all errors share one layer and each code starts with `<layer>_`, `layers_run` ends with that layer, `message` is non-empty, `node` is null or a string, `path` is a string; every code of `FLOW_ERROR_CODES` appears in some `expect` and every expected code is in `FLOW_ERROR_CODES`

### Requirement: Valid and warning cases hold
Each file in `valid/` SHALL give no error and no warning, each file in `warnings/` no error and exactly the warnings in its `# expect-warnings:` header, and each of the 5 warning codes SHALL be expected by at least one file.

#### Scenario: Valid cases pass and warning cases warn
- **WHEN** the 29 valid and 13 warning case files are validated against `caseCatalogue()`
- **THEN** every valid file has `errors: []`, `warnings: []` and `layers_run: ["L1", "L2", "L3"]` (including `taint-extract-then-code-passes`); every warning file has `errors: []` and distinct warning codes equal to `expectWarnings`; every code of `FLOW_WARNING_CODES` is expected by a warning file

### Requirement: Text that does not parse is one L1 error
`validateFlowText` SHALL turn a parse refusal into a single `L1_PARSE` issue that carries U22's `FORMAT_*` code, and otherwise validate the parsed document.

#### Scenario: Parse failures become L1_PARSE
- **WHEN** `validateFlowText` gets `l1-parse-custom-tag`, `l1-parse-duplicate-key` and `l1-parse-invalid-yaml` as YAML, `"{"` as JSON, and RF-1 as JSON text (`JSON.stringify` of the loaded flow)
- **THEN** the first three give `ok: false`, `layers_run: ["L1"]`, one error with code `L1_PARSE`, node `null`, and a message starting `FORMAT_UNSUPPORTED_TAG: `, `FORMAT_DUPLICATE_KEY: ` and `FORMAT_YAML_SYNTAX: `; the JSON `"{"` gives `L1_PARSE` with a message starting `FORMAT_JSON_SYNTAX: `; the JSON form of RF-1 has the same errors and warnings as the YAML form

### Requirement: Taint uses the shared algebra
L3 SHALL take every taint decision from `analyzeTaint` and `flowCapabilities`: an `untrusted` reference into a non-read block or an effectful agent is an error, `extracted` data is not, and `code` output keeps its input's taint; an `untrusted` reference inside the `with` of a block hook (a node's `pre` or `post` hook, or a flow rule's) whose block is not `read` is the error `L3_TAINT_TO_CONSEQUENTIAL` on the hooked node, at the path of the reference, with the message `untrusted data from <from> reaches hook <hook> on <node> through <ref>, a block with side effects; pass it through an llm.extract node first`, where `<from>` is the node that produced the data (the hooked node for `hook.input.*`) and `<hook>` is the hook's `id`, or `rule.<rule id>` for a rule hook without one, or `(unnamed)` when that name does not match `^(rule\.)?[a-z][a-z0-9_]{0,63}$`; a code hook's `input`, a read block hook, `extracted` data and an unknown hook block give no such error.

#### Scenario: Code no longer launders
- **WHEN** `l3-taint-via-code` (a fetch, a `code` node over `nodes.fetch.output.content`, then `mail.send@1` with the code output as `body`) and `taint-extract-then-code-passes` (an `llm.extract` between the fetch and the code) are validated
- **THEN** the first has exactly one error, `L3_TAINT_TO_CONSEQUENTIAL`, node `send`, path `/nodes/send/with/body`; the second has no error and no warning

#### Scenario: Trifecta and opaque-call warnings come from U23's results
- **WHEN** `trifecta-all-three`, `trifecta-via-agent-tools`, `trifecta-absent-no-private`, `taint-to-opaque-delegate` and `taint-to-opaque-subflow` are validated, and `taint-via-extract-passes` is given, on its `extract` node, `pre: [{ id: h, kind: block, uses: "mail.send@1", with: { to: "a@example.com", subject: "s", body: "${{ nodes.fetch.output.content }}" } }]` (test-plan.md § Frozen case with a hook)
- **THEN** the first two give exactly the warning `W_LETHAL_TRIFECTA`, the third none, the next two exactly `W_TAINT_TO_OPAQUE_CALL`; the hooked flow has `ok: false`, `warnings` `[]`, `layers_run` `["L1", "L2", "L3"]` (the `H` layer does not run after an L3 error) and exactly one error, `{ layer: "L3", code: "L3_TAINT_TO_CONSEQUENTIAL", node: "extract", path: "/nodes/extract/pre/0/with/body", message: "untrusted data from fetch reaches hook h on extract through nodes.fetch.output.content, a block with side effects; pass it through an llm.extract node first" }`

#### Scenario: Untrusted data in a block hook is an error
- **WHEN** the test validates `HB` with each addition P1, P2, P3 and P4 of test-plan.md § Hook-edge samples: a `pre` block hook `h` (`mail.send@1`) on `extract` whose `body` is `${{ nodes.fetch.output.content }}`; a `post` block hook `tell` (`slack.post_message@1`) on `fetch` whose `text` is `${{ hook.output.content }}`; a `pre` block hook `note` (`slack.post_message@1`) on `extract` whose `text` is `${{ hook.input.text }}`; P1 with the hook's `id` set to `"a\u0000b"`
- **THEN** each result has `ok: false` and exactly one `L3` error, code `L3_TAINT_TO_CONSEQUENTIAL`: node `extract`, path `/nodes/extract/pre/0/with/body`, message `untrusted data from fetch reaches hook h on extract through nodes.fetch.output.content, a block with side effects; pass it through an llm.extract node first`; node `fetch`, path `/nodes/fetch/post/0/with/text`, message `untrusted data from fetch reaches hook tell on fetch through hook.output.content, a block with side effects; pass it through an llm.extract node first`; node `extract`, path `/nodes/extract/pre/0/with/text`, message `untrusted data from extract reaches hook note on extract through hook.input.text, a block with side effects; pass it through an llm.extract node first`; for P4 node `extract`, path `/nodes/extract/pre/0/with/body`, message `untrusted data from fetch reaches hook (unnamed) on extract through nodes.fetch.output.content, a block with side effects; pass it through an llm.extract node first` (an id outside `^[a-z][a-z0-9_]{0,63}$` is shown as `(unnamed)`), and `JSON.stringify` of that result holds no `\u0000`; `HB` itself has no error

#### Scenario: A rule hook gives one error per wrapped node
- **WHEN** the test validates `HB` with the addition R1 (the rule `audit`, `match: { nodes: ["send", "done"] }`, whose `pre` block hook `ping` posts `${{ nodes.fetch.output.content }}`) and with R2 (the rule matching `send` only, its hook without an `id`)
- **THEN** R1 has exactly two `L3` errors, in this order, both path `/hooks/0/pre/with/text`: node `done`, message `untrusted data from fetch reaches hook ping on done through nodes.fetch.output.content, a block with side effects; pass it through an llm.extract node first`, and node `send`, message `untrusted data from fetch reaches hook ping on send through nodes.fetch.output.content, a block with side effects; pass it through an llm.extract node first`; R2 has exactly one, node `send`, path `/hooks/0/pre/with/text`, message `untrusted data from fetch reaches hook rule.audit on send through nodes.fetch.output.content, a block with side effects; pass it through an llm.extract node first`

#### Scenario: Hook edges that stay allowed
- **WHEN** the test validates `HB` with each addition N1 to N5 of test-plan.md § Hook-edge samples: a code hook whose `input` reads `${{ nodes.fetch.output.content }}`; a `kb.search@1` read hook over the same reference; a `mail.send@1` hook over the `extracted` `${{ nodes.extract.output.summary }}`; a hook of the unknown block `nope.tool@1` over the untrusted reference; a `slack.post_message@1` hook over `${{ hook.node.id }}`
- **THEN** no result has an error with code `L3_TAINT_TO_CONSEQUENTIAL` (`L3ERR` is `[]` for all five); N1, N2, N3 and N5 have `ok: true` and no warning; N4 has the one warning `W_LETHAL_TRIFECTA` and, because layer `H` (`add-hook-checker`) runs after a clean L3 when a hook is declared, `ok: false` with exactly one error: layer `H`, code `H_BLOCK`, node `extract`, path `/nodes/extract/pre/0/uses`; all five have `layers_run` `["L1", "L2", "L3", "H"]`

#### Scenario: The widening reaches the validator
- **WHEN** `widen-mail` and `widen-mail-nohook` (test-plan.md § Widening samples: `docs.fetch@1`, with or without a post code hook, then `mail.send@1` whose `subject` is `${{ nodes.fetch.output.content_type }}`, a trusted field) go through `validateFlowText` with `loadTestCatalogue()`
- **THEN** `widen-mail` has `ok: false`, the one error `{ layer: "L3", code: "L3_TAINT_TO_CONSEQUENTIAL", node: "send", path: "/nodes/send/with/subject", message: "untrusted data from fetch reaches send through nodes.fetch.output.content_type, a block with side effects; pass it through an llm.extract node first" }` and `layers_run` `["L1", "L2", "L3"]`; `widen-mail-nohook` has `ok: true` and no error; both have the one warning `W_OPTIONAL_REFERENCE` at the same path; `FLOW_ERROR_CODES` still holds `L3_TAINT_TO_CONSEQUENTIAL` exactly once, and the heading `### L3_TAINT_TO_CONSEQUENTIAL` of `docs/authoring/diagnostics.md` still occurs once, since no code and no text of `DIAGNOSTICS` changes

### Requirement: Catalogue lookups follow the Catalogue interface
L2 SHALL report an unknown block, role, flow or model profile from the `Catalogue` it is given, and SHALL tell an unknown delegate target from an unknown workflow only when the catalogue offers `delegateWorkflows`. A node's `model_profile` SHALL be asked of the catalogue as written and a node's `profile` SHALL be asked as written only when it parses as `name@alias`; each unknown or malformed one is one `L2_UNKNOWN_MODEL_PROFILE` at the node's `/model_profile` or `/profile`, and a node with neither field gets none. A context entry of an `llm.extract`, `llm.generate`, `llm.decide` or `agent` node SHALL have its `source` asked of the optional `contextSource` lookup as written, and an entry whose source the catalogue does not answer, or a catalogue that has no such lookup, SHALL give one `L2_UNKNOWN_CONTEXT_SOURCE` at `/nodes/<id>/context/<i>/source`, whatever `tier` the entry declares; a registered source passes with `tier` `approved` or `unreviewed`.

#### Scenario: The two delegate codes
- **WHEN** `l2-unknown-delegate-target` (target `zapier`), `l2-unknown-delegate-workflow` (`n8n`, workflow `do-everything`) and `l2-unknown-delegate-target-prototype-name` (target `constructor`) are validated against `caseCatalogue()`, and the second again against `loadTestCatalogue()` (no `delegateWorkflows`)
- **THEN** the first and third give exactly `L2_UNKNOWN_DELEGATE_TARGET`, the second exactly `L2_UNKNOWN_DELEGATE_WORKFLOW`, and the second against `loadTestCatalogue()` gives exactly `L2_UNKNOWN_DELEGATE_TARGET`; no message holds the text `available`

#### Scenario: A profile reference is checked in L2 against name@alias
- **WHEN** rows L1 to L9 of `test-plan.md` § L2 rows validate an `llm.extract` node `n` (and an `llm.decide` and an `agent`) with a catalogue that records what it is asked
- **THEN** L1 has no error and the catalogue was asked `["invoice-extract@production"]`; L2 has the one error `L2_UNKNOWN_MODEL_PROFILE` at `/nodes/n/profile` with message `profile "invoice-extract@candidate" does not exist`; L3 and L4 have the message `... must be name@alias` and the catalogue is not asked; L5 has no error and no question; L6 has none and L7 has the old error at `/nodes/n/model_profile`; L8 has that one error and the questions `["turbo", "invoice-extract@production"]`; L9 gives the same `/profile` error for the decide and the agent node

#### Scenario: A context source is checked in L2 against the registry
- **WHEN** rows C1 to C9 of `test-plan.md` § Source rows validate through `validateFlowText` and `caseCatalogue()` extended by a `contextSource` lookup that answers from a list: an `llm.extract` node `extract` with `context: [{ source: "resource://policies/ap-limits", tier: approved }]`, the same entry on an `llm.generate` node `generate`, an `llm.decide` node `decide` and an `agent` node `agent`, `tier: unreviewed`, two entries naming `resource://a/1` and `resource://a/2`, and the flow of the invalid case `l2-unknown-context-source` (source `resource://policies/none`) against `catalogueFromJson` of `test/support/catalogue/blocks.v0.json`
- **THEN** with the list `[{ uri: "resource://policies/ap-limits", tier: "approved", dataClass: "private" }]` each of the four kinds and `tier: unreviewed` give `ok: true` with `layers_run` `["L1", "L2", "L3"]`; with an empty list, with only `resource://other` and with the catalogue unextended (no `contextSource` member) `extract` gives the one error `{ layer: "L2", code: "L2_UNKNOWN_CONTEXT_SOURCE", node: "extract", path: "/nodes/extract/context/0/source", message: "context source \"resource://policies/ap-limits\" is not registered or is retired" }` with `layers_run` `["L1", "L2"]`, also with `tier: unreviewed`, and the other kinds give it at their own `/nodes/<id>/context/0/source`; the lookup was asked exactly `["resource://policies/ap-limits"]`, and the two unknown entries give two errors at `/context/0/source` and `/context/1/source` and the questions `["resource://a/1", "resource://a/2"]`; the case's flow against the catalogue file, which has no `contextSource` member, gives the same error at `/nodes/extract/context/0/source` with `resource://policies/none` in its message

### Requirement: The validator never crashes into a pass
`validateFlow` SHALL never throw and SHALL report a failure of its own as an `INTERNAL_ERROR` issue and `ok: false`.

#### Scenario: Crashes, limits and mutations
- **WHEN** a catalogue whose `block` throws `new Error("boom")` validates RF-1; a `switch` `s` on `${{ inputs.k }}` (a required string input) with cases `k0` to `k4999` leading to the `end` nodes `e0` to `e4999` and `default: e0` (5,001 nodes) is validated; a flow whose input property `x` is `{ anyOf: [{ $ref: "#/properties/x" }] }` is read as `${{ inputs.x }}` into a string parameter; and 1,000 random mutations of RF-1 (a seeded xorshift, 1 to 3 edits each: delete a value or set it to `null`, `0`, `""`, `{}`, `[]`, `"${{"`, `"__proto__"`) are validated
- **THEN** the first has `ok: false` and exactly one error, layer `L2`, code `INTERNAL_ERROR`, message starting `validator crashed: boom`; the second has an `INTERNAL_ERROR` of layer `L3` whose message starts `taint analysis limit exceeded: nodes 5001`; the third and every mutation return without throwing and without `INTERNAL_ERROR`, with `ok === (errors.length === 0)`

### Requirement: jsonSchemaProblem checks embedded schemas
`jsonSchemaProblem` SHALL return `null` for a JSON Schema 2020-12 object and a one-line string for anything else.

#### Scenario: Valid and invalid schemas
- **WHEN** `jsonSchemaProblem` gets `{ type: "object", properties: { a: { type: "string" } }, required: ["a"] }`, `{ type: "nope" }`, `{ $schema: "http://json-schema.org/draft-07/schema#" }`, `{ x: { $ref: "https://example.com/s.json" }, "x-vendor": 1 }`, `[]`, `null` and `true`
- **THEN** the first and fourth give `null`; the others give a non-empty string without a newline, and the fifth to seventh give `schema must be a JSON object`

### Requirement: Diagnostics are documented
`docs/authoring/diagnostics.md` SHALL be the exact output of `renderDiagnosticsDoc()` and document every code of the five lists `FLOW_ERROR_CODES`, `FLOW_WARNING_CODES`, `FLOW_RESERVED_CODES`, `HOOK_ERROR_CODES` and `HOOK_WARNING_CODES` under the heading `### <CODE>`, whose anchor `diagnosticLink` returns.

#### Scenario: The document covers every code
- **WHEN** `renderDiagnosticsDoc()` is compared with the committed file, and `DIAGNOSTICS`, the five code lists and the headings of the file are compared
- **THEN** the two texts are equal and end with one newline; `DIAGNOSTICS` has 64 entries, one per code of `FLOW_ERROR_CODES`, `FLOW_WARNING_CODES`, `FLOW_RESERVED_CODES`, `HOOK_ERROR_CODES` and `HOOK_WARNING_CODES` in that order, each with non-empty single-line `summary` and `fix`, `layer` `"H"` for the nine hook entries and `null` for `INTERNAL_ERROR`; the file holds exactly one `### <CODE>` line per code; `diagnosticLink("L1_REQUIRED")` is `docs/authoring/diagnostics.md#l1_required`, `diagnosticAnchor("L3_REF_UNKNOWN_PATH")` is `l3_ref_unknown_path`, and `diagnosticLink("L9_NOPE")` is `null`; the entry of `L2_DECIDE_ABSTAIN_UNKNOWN` follows that of `L2_DECIDE_CASE_EXTRA` with layer `L2`, summary `The abstain outcome is not one of the outcomes.` and fix `Name one of the outcomes in abstain_outcome, or remove the field.`; the entry of `L2_UNKNOWN_CONTEXT_SOURCE` follows it with layer `L2`, summary `A context source is not registered or is retired.` and fix `Name a source an admin has registered and not retired, or ask an admin to register it.`

### Requirement: flow validate checks a file
`ursitoare flow validate --file <path>` SHALL print the verdict, the errors and the warnings, and exit 0 for a valid flow, 1 for an invalid one and 2 for a usage error or an unreadable file.

#### Scenario: flow validate prints a verdict
- **WHEN** `cliMain` (default registry) runs `["flow", "validate", "--file", rf1, "--catalogue", cat]` and the same with `--json`, then the same on the case file `l3-taint-raw-fetch-into-mail-body`, then on a JSON copy of RF-1 in which the node `pay` is renamed to `pay\u001b[31m` everywhere, where `rf1` is `test/support/catalogue/flows/rf-1-invoice-intake.yaml` and `cat` is `test/support/catalogue/blocks.v0.json` (both U24's)
- **THEN** the first exits 0 with stdout `OK <rf1> (layers run: L1 L2 L3) 0 error(s), 1 warning(s)\n` then one line starting `  warning L3 W_LETHAL_TRIFECTA /nodes: `; the `--json` run exits 0 with one line that parses to an object with `file: rf1`, `ok: true`, `errors: []`, one warning and `layers_run: ["L1","L2","L3"]`; the third exits 1 with stdout starting `INVALID `, `1 error(s)` and a line `  L3 L3_TAINT_TO_CONSEQUENTIAL /nodes/send/with/body [send]: `; the fourth exits 1 and its stdout holds no byte below 0x20 other than `\n`; stderr is empty throughout

#### Scenario: Usage and unreadable files exit 2
- **WHEN** `cliMain` runs `["flow", "validate"]`, `["flow", "validate", "--file", "/nonexistent/x.yaml"]`, `["flow", "validate", rf1]`, a directory and a 1,048,577-byte file as `--file`, `--catalogue` naming a missing file and a file holding `{"blocks":{"a\u001b@1":{"effect":"x"}}}`, then `["flow", "validate", "--file", rf1]` with no catalogue, `["flow"]` and `["help"]`
- **THEN** the first exits 2 with stderr `CLI_USAGE: missing required option --file\n`; the second `CLI_USAGE: cannot read --file (ENOENT)\n`; the third `CLI_USAGE: invalid arguments; run with --help\n`; the directory `CLI_USAGE: cannot read --file (EISDIR)\n`, the large file `CLI_USAGE: cannot read --file (too large)\n`; the missing catalogue `CLI_USAGE: cannot read --catalogue (ENOENT)\n`; the bad one stderr starting `CLI_USAGE: --catalogue is not a usable catalogue file: /blocks/a?@1/effect: `; the no-catalogue run exits 1 with an `L2_UNKNOWN_BLOCK` line; `["flow"]` exits 0 listing `flow validate`; stdout is empty for every exit 2; `help` exits 0 and lists `flow validate` and the five `admin` commands

### Requirement: A catalogue file feeds the command
`catalogueFromJson` SHALL turn the JSON catalogue document into a `Catalogue` and refuse a malformed one with a `CatalogueFileError`.

#### Scenario: Reading a catalogue file
- **WHEN** `catalogueFromJson` gets the text of `test/support/catalogue/blocks.v0.json`, `"{}"`, `"[]"`, `"nope"` and `{"roles":[1]}`
- **THEN** the first answers `block("invoices.get@1")` with effect `read`, `role("approver")` as `{ name: "approver" }`, `delegateTarget("n8n", "sync-crm")` as `{ effect: "send", untrusted_result: true }`, `delegateWorkflows("n8n")` as the three workflows, `flow("notify-customer", 1)` with `input` and `output`, and `block("__proto__")`, `role("constructor")`, `delegateWorkflows("toString")` as `undefined`; `"{}"` answers `undefined` to every lookup; the others throw `CatalogueFileError` (code `CATALOGUE_FILE_INVALID`) with messages `invalid JSON`, `/: must be an object`, `invalid JSON`, `/roles/0: must be a string`

### Requirement: A node id has at most 128 characters in the L1 schema
`src/authoring/validate/version.ts` SHALL export `VALIDATOR_VERSION` (4) and `MAX_NODE_ID_LENGTH` (128), and `$defs.nodeId` of the L1 schema SHALL be the pattern `^[a-z][a-z0-9_]{0,127}$`, built from `MAX_NODE_ID_LENGTH`, so every key of `nodes`, `start`, every `next`, `on_timeout`, `default` and every value of `cases` is bounded by it. A `nodes` key that matches the old pattern `^[a-z][a-z0-9_]*$` and is longer than 128 characters SHALL give an `L1_PATTERN` error at `/nodes/<id>` with the message `node id "<its first 32 characters>…" is too long: at most 128 characters`; every other pattern failure SHALL keep its message, and the node-id bound SHALL add no code: `FLOW_ERROR_CODES` holds 49.

#### Scenario: 128 characters pass and 129 are refused with a fixed message
- **WHEN** `validateFlow` runs with `emptyCatalogue` on the rows of `test-plan.md` § Node-id rows (a `go` wait node leading to an `end` node whose id is `id(n)`, that is `"x"` followed by `n - 1` times `"a"`), and `VALIDATOR_VERSION`, `MAX_NODE_ID_LENGTH` and `FLOW_ERROR_CODES.length` are read
- **THEN** the constants are 4 and 128 and `FLOW_ERROR_CODES` has 49 entries; lengths 1, 127 and 128 give `ok: true`, `errors: []`, `warnings: []` and `layers_run` `["L1", "L2", "L3"]`; lengths 129 and 200 give `ok: false`, `layers_run` `["L1"]` and exactly two `L1_PATTERN` errors, first at `/nodes/go/next` with the message `must match pattern "^[a-z][a-z0-9_]{0,127}$"`, then at `/nodes/<id>` with the "is too long" message; a 129-character `start` gives one `L1_PATTERN` at `/start`; a reference to a 129-character node gives one `L1_REF_SYNTAX` at `/nodes/done/output/v`; a 129-character key with an upper-case first letter keeps the old message `node id "<id>" is invalid: ids are snake_case and match [a-z][a-z0-9_]*`

### Requirement: A hook nodes selector can only name an existing node
The `nodes` members of a hook selector (`match`, and `when.from` and `when.next`) SHALL NOT be routed through `$defs.nodeId`: the L1 schema accepts `hooks` as an array of objects, and layer H accepts a `nodes` entry only when it is a string naming a key of the flow's `nodes` (`src/authoring/hooks/check.ts`). Because layer H runs only when L1 to L3 gave no error, and every `nodes` key has passed the 128-character bound, no selector entry can name a longer id; the selector gets no pattern of its own.

#### Scenario: A hook nodes selector is bounded by the nodes it names
- **WHEN** `validateFlow` runs with `emptyCatalogue` on the rows K1 to K4 of `test-plan.md` § Hook-selector rows (the `go` and `id(n)` flow with a `tag_end` rule whose `match` is `{ nodes: [<id>] }`)
- **THEN** K1 (a selector naming the existing 128-character node) is `ok: true` with `layers_run` `["L1", "L2", "L3", "H"]`; K2 (a 129-character node named by its rule) stops in L1 with the two `L1_PATTERN` errors of N2 and `layers_run` `["L1"]`, so layer H never saw it; K3 (a 129-character id that no node has) is `ok: false` with `layers_run` `["L1", "L2", "L3", "H"]` and one `H_SCHEMA` error at `/hooks/0/match/nodes/0` with the message `invalid entry in selector member nodes`; K4 (a selector naming the existing node `done`) is `ok: true`

### Requirement: A context entry has a closed shape and a plain-text scope
L1 SHALL accept a `context` entry of an `llm.extract`, `llm.generate`, `llm.decide` or `agent` node only as an object with a non-empty string `source` and the optional members `tier` (`approved` or `unreviewed`), `scope` (the string members `tenant`, `role` and `step`), `budget` (`max_tokens`, an integer of at least 1, and `max_age`, a string matching `^[1-9][0-9]{0,4}[hd]$`) and `on_unanswerable` (a string), and `context_budget` only as an object with an integer `total_tokens` of at least 1, each refusal with an existing L1 code; a `scope` string that contains `${{` SHALL be `L1_REF_NOT_ALLOWED` at `/nodes/<id>/context/<i>/scope/<key>`. In Phase 1 facts are tenant-wide: `run`, `actor`, `self` and a literal are accepted alike and a scope narrows nothing.

#### Scenario: A scope never holds a reference
- **WHEN** rows SC1 to SC6 of `test-plan.md` § Shape rows validate an `llm.extract` node `ex` whose entry `{ source: "resource://policies/ap-limits", tier: approved, scope }` has `scope` `{ tenant: "${{ nodes.a.output.t }}" }`, `{ tenant: run, role: actor, step: self }`, `{ role: finance }`, `{ role: 5 }`, `{ team: x }` and `{}`
- **THEN** the first gives exactly one error `{ layer: "L1", code: "L1_REF_NOT_ALLOWED", node: "ex", path: "/nodes/ex/context/0/scope/tenant", message: "\"scope\" is plain text; a context scope takes run, actor, self or a literal, never a reference" }` and `layers_run` `["L1"]`; the second, third and sixth give no L1 error; the fourth gives `L1_TYPE` at `/nodes/ex/context/0/scope/role`; the fifth `L1_ADDITIONAL_PROPERTY` at `/nodes/ex/context/0/scope/team`; the first row on the other three kinds gives the error at its own node path

#### Scenario: Entry, budget and tier forms are closed
- **WHEN** rows F1 to F16 of `test-plan.md` § Shape rows validate the entry `ex` with `tier`, `budget`, a missing `source`, an extra member and `context_budget` set as listed
- **THEN** `max_tokens: 0` gives `L1_RANGE` at `/nodes/ex/context/0/budget/max_tokens` and `max_tokens: 1.5` `L1_TYPE` there; `max_age` `30d` and `12h` give no L1 error and `yesterday`, `0d` and `100000d` give `L1_PATTERN` at `/nodes/ex/context/0/budget/max_age`; `tier: "Approved"` gives `L1_ENUM` at `/nodes/ex/context/0/tier`; an entry `{}` gives `L1_REQUIRED` at `/nodes/ex/context/0/source`, `source: ""` `L1_MIN_LENGTH` there, `{ source, trust: 1 }` `L1_ADDITIONAL_PROPERTY` at `/nodes/ex/context/0/trust` and the entry `5` `L1_TYPE` at `/nodes/ex/context/0`; `context_budget` `{ total_tokens: 6000 }` gives no L1 error, `{}` `L1_REQUIRED` at `/nodes/ex/context_budget/total_tokens`, `{ total_tokens: 1.5 }` `L1_TYPE` and `{ total_tokens: 0 }` `L1_RANGE` there; every failing row has `layers_run` `["L1"]`
