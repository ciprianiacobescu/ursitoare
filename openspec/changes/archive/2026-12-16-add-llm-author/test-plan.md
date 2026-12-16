# Test plan: add-llm-author

Values marked "run" were produced on Node 24.22.2 against the base tree (capability functions, Cedar fragment, migration, a prototype of the prompt); the rest follow from the design. Only `pnpm run test <path>` runs anything. Rows R10 to R12, R20 to R24, R30, R34 and R35 are named by the specs and `tasks.md`; rows R1 to R9, R13 to R19, R25 to R29 and R31 to R33 are those of `add-author-rounds`.

## Fixtures

- Store rows (R24, R30): tenants A and B of `seedTwoTenants`; users alice (`author`, team `finance`) and bob (`approver`, `finance`) through `seedFlowActors`; a mutable clock at `2026-12-04T10:00:00.000Z`; flow `ap-limit-check` (owner `finance`) with the human version `HUMAN` by alice, created through `createFlow` and `saveFlowVersion`; request id `author_00000000-0000-7000-8000-000000000000`; `leaseMs` 180000.
- `HUMAN`: `ursitoare: "0.1"`, `flow: ap-limit-check`, `version: 1.0.0`, `inputs: { type: object }`, `start: done`, node `done` of kind `end`, status `completed`.
- `PAY` (run: `ok`, one `W_LETHAL_TRIFECTA` at `/nodes`, capabilities all `true`): flow `ap-limit-check`, node `fetch` (`invoices.get@1`, `invoice_id: ${{ inputs.invoice_id }}`), `extract` (`llm.extract`, `input.text: ${{ nodes.fetch.output.raw_text }}`, schema `vendor_id` string and `amount` number, both required), `pay` (`erp.create_payment@1`, `vendor_id` and `amount` from `extract`, `currency: EUR`, `reference: ${{ inputs.invoice_id }}`), `done`.
- Principals of the engine row (R21): roles `author`, `approver` and `tenant_admin`, built as in `src/pdp/platform.test.ts`.

## Rows

| Row | Input | Expected |
|---|---|---|
| R10 | `buildAuthorPrompt` over `P1` and `P2` of § Goldens | the strings of § Goldens, `<GUIDE>` replaced by `AUTHOR_GUIDE` |
| R11 | the first 200 of 210 blocks (the caller's cut), `totalBlocks` 210; a 300-character description | the cut sentence; 200 code points |
| R12 | (a) no blocks, roles, profiles or sources; (b) one block whose one required input property is named by `p` repeated so that the whole `system` is 120,001 characters (the test measures the length with a one-character name, then lengthens the name by the difference) | (a) `none` four times; (b) `system.length` 120,001, over `maxSystemChars`, returned whole |
| R20 | `loadAuthorConfig`, `loadConfig`, `docs/operations.md` | as the scenario |
| R21 | `createPolicyEngine` over `defaultSrcDir()`; `usesWholeArgs([text])` (run) | as the scenario |
| R22 | `AUTHOR_GUIDE`, `docs/authoring/format.md` | equal after `trimEnd` |
| R23 | the eight inputs of the scenario (the 1,048,577 and 1,048,576 byte bodies run) | `a: 1\n`; `a: 1`; the first body; `null` x4; the body |
| R24 | the inserts and updates of the scenario as app role and owner (run) | `23514` x8 (among them `author_request_chain_form`, `author_request_state_form`, `author_round_done_form`), `42501` x3, `23503` |
| R30 | the store calls of the scenario, among them `startRoundTx` on a request exhausted after round 5 and on an `open` one with round 5 running, `closeStaleRoundTx` after the clock moves 180,001 ms and a `save` that throws | as the scenario; payload keys `usageIn`, `usageOut` |
| R34 | `feedbackLines` of 53 findings; `findingsOf`; `roundOutcome({ errors: 0, lint: 1 })`; `requestStateAfter` of (5, `errors`), (3, `errors`), (2, `clean`), (1, `denied`), (5, `abandoned`) | 50 JSON lines then `(3 more not shown)`; errors then lint; `errors`; `exhausted`/`cap`, `open`/null, `converged`/`clean`, `ended`/`denied`, `exhausted`/`cap` |
| R35 | `capabilitiesOf` over `PAY` and over `HUMAN` with `loadTestCatalogue()` (run) | all `true` with `reads_untrusted` and `reads_private` at `/nodes/fetch/uses` and `has_send_or_pay` at `/nodes/pay/uses`; all `false` with empty lists |

## Goldens (R10)

`P1`: `flowId` `ap-limit-check`, description `M10-JOURNEY-ASSIST: check an amount against the approved limit`, blocks `invoices.get@1` (`read`, `Fetch an incoming invoice by id.`, input `invoice_id` required string, output `raw_text` and `invoice_id` required strings) and `erp.create_payment@1` (`pay`, no description, input `vendor_id` string and `amount` required number, output `{ type: object }`), `totalBlocks` 3, roles `["author"]`, profiles `["default@production"]`, source `resource://policies/ap-limits` titled `AP approval limits`, no base, no previous. Round 1 `system`: preamble, the rules with `"ap-limit-check"`, `## Guide\n<GUIDE>`, then `## Blocks\nOnly 2 of 3 blocks are listed; do not use a block that is not listed.\nerp.create_payment@1 [pay] with: amount*:number, vendor_id:string -> none\ninvoices.get@1 [read] Fetch an incoming invoice by id. with: invoice_id*:string -> invoice_id*:string, raw_text*:string`, `## Roles\nauthor`, `## Model profiles\ndefault@production`, `## Context sources\nresource://policies/ap-limits - AP approval limits`; `messages` one `user` message `<request>\nM10-JOURNEY-ASSIST: check an amount against the approved limit\n</request>`. `P2` is `P1` with no blocks, roles, profiles or sources, `totalBlocks` 0, base `BASE`, previous reply `` ```yaml\nPREV\n``` `` and the findings of `lookup`: `L2_UNKNOWN_BLOCK` and `LINT_NO_GRANT` at `/nodes/lookup/uses`. Its four lists read `none`; `messages` are the request plus `\n<current_flow>\nBASE\n</current_flow>`, the assistant `` ```yaml\nPREV\n``` ``, and the user text `The draft has these problems. Fix them and reply with the complete corrected flow in one yaml fenced block.\n` plus the lines `{"layer":"L2","code":"L2_UNKNOWN_BLOCK","node":"lookup","path":"/nodes/lookup/uses","message":"block \"crm.lookup_account@1\" is not in the catalogue"}` and the same keys for `LINT_NO_GRANT` with layer `LINT`.

Nothing in this change is stack-only.
