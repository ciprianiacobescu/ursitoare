# Test plan: add-author-rounds

Values marked "run" were produced on Node 24.22.2 against the base tree (the validator and capability functions on the fixtures); the rest follow from the design. Only `pnpm run test <path>` runs anything. Rows R1 to R9, R13 to R19, R21 (route half), R25 to R29, R31 to R33b and R36 are named by the specs and `tasks.md`; the pure, store, config and permit rows (R10 to R12, R20 to R24, R30, R34, R35) are those of `add-llm-author`.

## Fixtures

- `rig.ts`: tenant A of `seedTwoTenants`; users alice (`author`, `finance`), bob (`approver`, `finance`), carol (`tenant_admin`), dave (`author`, `ops`); a mutable clock at `2026-12-04T10:00:00.000Z`; `sequentialIds(0)` for the routes; `importCatalogue` of the 20 blocks of `readCatalogueDocument()` (generated ones up to `blockCount`, shaped as in `design.md` § Interfaces); flow `ap-limit-check` (owner `finance`) with human version `HUMAN` by alice; provider `claude` (`anthropic`, `https://llm.fake.test`, region `eu`) behind the fake egress and vault of `add-llm-call-path`; alias `haiku-fast` v1 `{ providerId: "claude", model: "claude-haiku", snapshot: "haiku-2026-12-01", price: { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" } }` and profile `default` bound to `production` on it; source `resource://policies/ap-limits` (title `AP approval limits`, team `finance`, `private`, text `AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.`) through `registerContextSourceTx`; a policy runtime over `defaultSrcDir()` with `aliasGrantSources()`; `catalogueFor` is `(ctx) => loadRegistryCatalogue(pool, ctx, composeCatalogueExtensions(profileCatalogueExtension, contextCatalogueExtension))`, as `src/main.ts` builds it (without the context extension every `context` entry fails closed, so R1 and R17 would not hold); `rig.deploy(cedar?)` deploys as carol; by default the alias grant of role `author` for `haiku-fast` is created and deployed; `authorAlias` `haiku-fast`; the fake's fallback usage is `{ input: 1200, output: 150 }`, replies are added with `rig.fake.addRule`.
- `HUMAN`: `ursitoare: "0.1"`, `flow: ap-limit-check`, `version: 1.0.0`, `inputs: { type: object }`, `start: done`, node `done` of kind `end`, status `completed`. `D1` is `M10-JOURNEY-ASSIST: check an amount against the approved limit`. `BAD` is the yaml below (run: one `L2_UNKNOWN_BLOCK` at `/nodes/lookup/uses`, capabilities all `true`); `CLEAN` is `BAD` with `start: check` and the `lookup` node removed (run: `ok`, no warning; `reads_private` is `true` once the source is registered); `BAD(n)` is `BAD` with `version: 1.0.<n>`; `OTHER` is `CLEAN` named `other`; `PAY` (run: `ok`, one `W_LETHAL_TRIFECTA` at `/nodes`, capabilities all `true`) is `fetch` (`invoices.get@1`, `invoice_id: ${{ inputs.invoice_id }}`), `extract` (`llm.extract`, `input.text: ${{ nodes.fetch.output.raw_text }}`, schema `vendor_id` string and `amount` number, both required), `pay` (`erp.create_payment@1`, `vendor_id` and `amount` from `extract`, `currency: EUR`, `reference: ${{ inputs.invoice_id }}`), `done`. A reply is `` "```yaml\n" + text + "```" ``.

```yaml
ursitoare: "0.1"
flow: ap-limit-check
version: 1.0.0
inputs: { type: object, properties: { note: { type: string } }, required: [note] }
start: lookup
nodes:
  lookup: { kind: block, uses: "crm.lookup_account@1", with: { query: "${{ inputs.note }}" }, next: check }
  check: { kind: llm.extract, input: { text: "${{ inputs.note }}" }, instructions: State the approved limit that applies to this request., context: [{ source: "resource://policies/ap-limits", tier: approved }], output_schema: { type: object, properties: { limit: { type: number } }, required: [limit] }, next: done }
  done: { kind: end, status: completed }
```

## Route rows (R13, R32 and R36 are in `src/api/author-report.db.test.ts`, the rest in `author-routes.db.test.ts`; fresh rig each, alice unless named; the Expected column is the scenario's THEN unless it adds a value)

| Row | Input | Expected |
|---|---|---|
| R1 | post `{ flowId, description: D1 }`, reply `CLEAN` | the view and rows of the scenario; `llm_call` 0 rows |
| R2 | `BAD`, then `.../rounds` (new key) with `CLEAN` | round 2's `messages` are the three of `add-llm-author` design.md § Prompt (base `HUMAN`, the fenced round-1 text, the two JSON lines) |
| R3 | `BAD(1)` to `BAD(5)`, a sixth post | fake calls 1 to 5 |
| R4 | post to the converged request; dave; a new key during a delayed round | the scenario's three answers |
| R5 | `not a flow: [`; `OTHER`; empty reply | `version_hash` null in each row |
| R6 | no deployed grant; then granted with fake status 500 and body `SECRET-7f3a` | the marker is absent from views, rows and `audit_event` payloads |
| R7 | author call and `policy.check(invokeLlmRequest(...))` for node `extract`; revoke, `rig.deploy()` | allow, allow, then deny, deny |
| R8 | the refusals of the scenario | 0 rows and 0 calls each |
| R9 | reply equal to `HUMAN` | state `validated` |
| R13 | `PAY` for the hostile and the benign description | the five actions only (alice's rows from the two posts) |
| R14 | the key of R1 again | 1 fake call |
| R15 | the same key while the fake delays 300 ms | the scenario's 409 |
| R16 | claim, drop the call, `advance(180001)`, replay; the key with another description | `round_count` 1 |
| R17 | the view of R2's round 2 | as the scenario |
| R18 | `PAY`; grant of `author` for `erp.create_payment@1` created, deployed, revoked | the three states of the finding |
| R19 | after the route rows: version states, `policy_decision` actions, source scan | as the scenario |
| R21 | route half: bob posts, then again with the same key | 403, one `authz.denied` each |
| R25 | the forbid on alice (post, `.../rounds`, replay); dave; permit `edit_flow` for `approver` and bob | decision actions as the scenario |
| R26 | a round closed by a replay past the lease; the late `finishRoundTx` | nothing written |
| R27 | the fifth round `running` past the lease, a replay, a sixth post | as the scenario |
| R28 | reply equal to a version set `published` as owner | stamp byte-equal |
| R29 | forbid `invoke_llm` where `context.region == "eu"`; nodes `a`, `b`; the lint request for `a` against `invokeLlmRequest` | as the scenario |
| R31 | R1's view again after the version is `published` | equal in every field but `draft.state` |
| R32 | 210 blocks; alice posts; a forbid of `read_registry` and `read_context` for her user is deployed; she posts again | the first `system` lists 200 blocks and the source, the second holds `none` three times |
| R36 | `startAuthorRig({ blockCount: 200, blockProps: 100 })`; alice posts (each of the 180 generated blocks adds a line of over 1,300 characters, so the `system` is over 120,000) | 422 `OPERATION_REFUSED`, `details.reason` `prompt_too_large`; 0 fake calls; 0 rows in `author_request` and `author_round` |

## Main rows

| Row | Input | Expected |
|---|---|---|
| R33a | `main` without a database; `listDefinedRoutes` under `/api/v1/author-requests` | as the scenario |
| R33b | `docs/api/openapi.json` | 79 paths |

## STACK-ONLY

SO1. One author round through the real broker, vault and proxy to `https://llm.fake.test` completes inside the gateway's 45 s header and 150 s stream budgets, and the fake's call header carries the round's call id: the delegate's stack run of U73 (`e2e/test_m10_assist.py`, the describe step) asserts both. SO2. The stack's alias `haiku-fast` with the deployed seed grant allows the author call: the same journey deploys first, then asserts round 1 is not `denied`. The gate-decided halves are R1 and R6.
