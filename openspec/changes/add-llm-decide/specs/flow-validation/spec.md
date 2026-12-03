## MODIFIED Requirements

### Requirement: The code lists
`FLOW_ERROR_CODES` SHALL hold the 48 layer codes of L1, L2 and L3, `FLOW_WARNING_CODES` the 5 warning codes and `FLOW_RESERVED_CODES` the reserved `INTERNAL_ERROR`, as `codes.md` lists them; the hook codes of layer `H` live in `HOOK_ERROR_CODES` and `HOOK_WARNING_CODES` (capability `hooks-static`), never in these three lists.

#### Scenario: The code lists are exact
- **WHEN** `FLOW_ERROR_CODES`, `FLOW_WARNING_CODES` and `FLOW_RESERVED_CODES` are read
- **THEN** `FLOW_ERROR_CODES` has 48 distinct entries, the first 19 starting `L1_`, the next 17 `L2_` (the last of them `L2_DECIDE_ABSTAIN_UNKNOWN`, right after `L2_DECIDE_CASE_EXTRA`), the last 12 `L3_`; `FLOW_WARNING_CODES` equals `["W_LETHAL_TRIFECTA", "W_TAINT_TO_OPAQUE_CALL", "W_OPTIONAL_REFERENCE", "W_SUSPICIOUS_INTERPOLATION", "W_CODE_FORBIDDEN_API"]`; `FLOW_RESERVED_CODES` equals `["INTERNAL_ERROR"]`; no code is in two lists

### Requirement: Every error code has a case file
Each file in `test/support/flow-cases/invalid/` SHALL yield exactly the distinct error codes in its `# expect:` header, all from one layer, with that layer last in `layers_run`; each of the 48 codes SHALL be expected by some file.

#### Scenario: Each invalid case yields exactly its codes
- **WHEN** every invalid case file (116) is run through `validateFlowText(text, "yaml", caseCatalogue())`
- **THEN** for each, `ok` is false, the sorted distinct codes of `errors` equal `expect`, all errors share one layer and each code starts with `<layer>_`, `layers_run` ends with that layer, `message` is non-empty, `node` is null or a string, `path` is a string; every code of `FLOW_ERROR_CODES` appears in some `expect` and every expected code is in `FLOW_ERROR_CODES`

### Requirement: Diagnostics are documented
`docs/authoring/diagnostics.md` SHALL be the exact output of `renderDiagnosticsDoc()` and document every code of the five lists `FLOW_ERROR_CODES`, `FLOW_WARNING_CODES`, `FLOW_RESERVED_CODES`, `HOOK_ERROR_CODES` and `HOOK_WARNING_CODES` under the heading `### <CODE>`, whose anchor `diagnosticLink` returns.

#### Scenario: The document covers every code
- **WHEN** `renderDiagnosticsDoc()` is compared with the committed file, and `DIAGNOSTICS`, the five code lists and the headings of the file are compared
- **THEN** the two texts are equal and end with one newline; `DIAGNOSTICS` has 63 entries, one per code of `FLOW_ERROR_CODES`, `FLOW_WARNING_CODES`, `FLOW_RESERVED_CODES`, `HOOK_ERROR_CODES` and `HOOK_WARNING_CODES` in that order, each with non-empty single-line `summary` and `fix`, `layer` `"H"` for the nine hook entries and `null` for `INTERNAL_ERROR`; the file holds exactly one `### <CODE>` line per code; `diagnosticLink("L1_REQUIRED")` is `docs/authoring/diagnostics.md#l1_required`, `diagnosticAnchor("L3_REF_UNKNOWN_PATH")` is `l3_ref_unknown_path`, and `diagnosticLink("L9_NOPE")` is `null`; the entry of `L2_DECIDE_ABSTAIN_UNKNOWN` follows that of `L2_DECIDE_CASE_EXTRA` with layer `L2`, summary `The abstain outcome is not one of the outcomes.` and fix `Name one of the outcomes in abstain_outcome, or remove the field.`

### Requirement: A node id has at most 128 characters in the L1 schema
`src/authoring/validate/version.ts` SHALL export `VALIDATOR_VERSION` (3) and `MAX_NODE_ID_LENGTH` (128), and `$defs.nodeId` of the L1 schema SHALL be the pattern `^[a-z][a-z0-9_]{0,127}$`, built from `MAX_NODE_ID_LENGTH`, so every key of `nodes`, `start`, every `next`, `on_timeout`, `default` and every value of `cases` is bounded by it. A `nodes` key that matches the old pattern `^[a-z][a-z0-9_]*$` and is longer than 128 characters SHALL give an `L1_PATTERN` error at `/nodes/<id>` with the message `node id "<its first 32 characters>…" is too long: at most 128 characters`; every other pattern failure SHALL keep its message, and the node-id bound SHALL add no code: `FLOW_ERROR_CODES` holds 48.

#### Scenario: 128 characters pass and 129 are refused with a fixed message
- **WHEN** `validateFlow` runs with `emptyCatalogue` on the rows N1 to N6 of `test-plan.md` § Node-id rows (a `go` wait node leading to an `end` node whose id is `id(n)`, that is `"x"` followed by `n - 1` times `"a"`), and `VALIDATOR_VERSION`, `MAX_NODE_ID_LENGTH` and `FLOW_ERROR_CODES.length` are read
- **THEN** the constants are 3 and 128 and `FLOW_ERROR_CODES` has 48 entries; lengths 1, 127 and 128 give `ok: true`, `errors: []`, `warnings: []` and `layers_run` `["L1", "L2", "L3"]`; lengths 129 and 200 give `ok: false`, `layers_run` `["L1"]` and exactly two `L1_PATTERN` errors, first at `/nodes/go/next` with the message `must match pattern "^[a-z][a-z0-9_]{0,127}$"`, then at `/nodes/<id>` with the "is too long" message; a 129-character `start` gives one `L1_PATTERN` at `/start`; a reference to a 129-character node gives one `L1_REF_SYNTAX` at `/nodes/done/output/v`; a 129-character key with an upper-case first letter keeps the old message `node id "<id>" is invalid: ids are snake_case and match [a-z][a-z0-9_]*`
