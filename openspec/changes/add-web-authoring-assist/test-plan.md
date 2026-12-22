# Test plan: add-web-authoring-assist (Node tests; browser steps are in `test-plan-browser.md`)

Every Node test starts with `assert.equal(typeof <function>, "function")` for each name it imports from the file its Interfaces header names, wraps a call that reaches a stub in `assert.doesNotThrow` (`assert.doesNotReject` or `settle` for a promise), uses `node:assert/strict`, closes fakes in `finally`, imports nothing from an `index.ts`, and is named with the C-id of its scenario, then the scenario name (no `.`, `[` or `::`).

## Fixtures

- `D1` is `M10-JOURNEY-ASSIST: check an amount against the approved limit`; `RID` is `author_00000000-0000-7000-8000-000000000000`; `H1` is `sha256:` and 64 `a`. `E1` and `LINT1` are the two findings of the scenario "A round reads as lines" (layers `L2` and `LINT`, node `lookup`, path `/nodes/lookup/uses`, with the messages given there); `W1` is `{ layer: "L3", code: "W_LETHAL_TRIFECTA", node: null, path: "/nodes", message: "w" }`.
- `CAP1` is `{ reads_untrusted: true, reads_private: true, has_send_or_pay: true, evidence }` with, for each flag, the site `{ at: "/nodes/lookup/uses", tool: "crm.lookup_account@1" }` and, for `reads_private`, also `{ at: "/nodes/check/context/0", tool: "resource://policies/ap-limits" }`; `CAP2` is `{ reads_untrusted: false, reads_private: true, has_send_or_pay: false, evidence }` with the one site `{ at: "/nodes/check/context/0", tool: "resource://policies/ap-limits" }` for `reads_private` and empty lists for the others.
- `ROW1` is `{ requestId: RID, flowId: "ap-limit-check", round: 1, maxRounds: 5, state: "open", endReason: null, outcome: "errors", draft: { hash: H1, number: 1, state: "draft", created: true, requestedBy: "u_alice" }, errors: [E1], warnings: [], lint: [LINT1], truncated: false, capabilities: CAP1, decisionId: "dec_1", errorCode: null }`. `ROW(n)` is `ROW1` with `round` n (`state` `exhausted`, `endReason` `cap` when n is 5). `ROW2` is `ROW1` with `round` 2, `state` `converged`, `endReason` `clean`, `outcome` `clean`, `draft` `{ hash: "sha256:" + 64 "b", number: 2, state: "validated", created: true, requestedBy: "u_alice" }`, empty `errors` and `lint`, `capabilities` `CAP2`. `DENIED` is `ROW1` with `outcome` `denied`, `state` `ended`, `endReason` `denied`, `draft` null, `errorCode` `LLM_DENIED`; `PROVIDER` the same with `provider_error` and `LLM_PROVIDER_ERROR`; `ABANDONED` is `ROW(2)` with `outcome` `abandoned` and `draft` null.

## Loop rows (`web/src/assist/rounds.test.ts`)

The recording api answers a queue in order (an `Error` entry is thrown) and records `{ path, body, opts }`; `control.stopped` is `() => false` and `newKey` gives `k1`, `k2`, ...

## Error rows (`web/src/assist/messages.test.ts`, `C-28e67eb5`)

`ERR(status, code, details?)` is `new ApiRequestError(status, code, "sk-secret", { details })`; the reasons are those of 422 `OPERATION_REFUSED`.

| Row | Error | Text |
|---|---|---|
| E1 to E4 | `rounds_exhausted`; `request_ended`; `round_running`; `round_abandoned` | `This request has used its 5 rounds. Describe the flow again to start a new request.`; `This request has ended. Describe the flow again to start a new request.`; `A round of this request is still running. Wait a moment and try again.`; `That round did not finish and was closed. Describe the flow again to start a new request.` |
| E5 to E7 | `author_alias_unconfigured` with `{ alias: "haiku-fast" }`; with no details; with `{ alias: "Bad Alias!" }` | `The author model alias "haiku-fast" is not set up. Ask an administrator to create it on the Models page and grant it to authors.`; the same with `"author"` twice |
| E8, E9 | `prompt_too_large`; `__proto__` | `The model request would be too large. Shorten the description or ask an administrator to trim the registry.`; `The engine refused this operation.` |
| E10 | 403 `FORBIDDEN` with `{ decisionId: "dec_1" }` | `You are not allowed to do this. If you think you should be, give the decision id to an administrator. Decision id: dec_1` |
| E11 to E13 | 503 `EGRESS_UNAVAILABLE`; 409 `IDEMPOTENCY_IN_PROGRESS`; 422 `IDEMPOTENCY_KEY_REUSED` | `Calls to models are not set up on this server. Ask an administrator.`; `The round is still running. Wait a moment and try again.`; `This page repeated a request with other content. Reload the page and try again.` |
| E14 to E17 | 404 `NOT_FOUND`; 400 `VALIDATION_FAILED`; 503 `AUTHZ_UNAVAILABLE`; `new Error("sk-secret")` | the kit texts of `messageFor`; `FALLBACK_MESSAGE` |

## Rules (`test/support/fake-llm/m10-order.test.ts`, `m10-drafts.test.ts`)

`ask(origin, user, opts?)` POSTs `<origin>/v1/messages` with `content-type: application/json`, `x-api-key: k`, `anthropic-version: 2023-06-01` and the body `{ model: "m", max_tokens: 64, stream: false, system?: opts.system, messages: [{ role: "user", content: user }] }`; the text is `content[0].text` and `ruleId` that of the last record of `fake.calls()`. `P` is `You draft one Ursitoare flow as YAML for the person who asked.`.

## L1 to L8 (held)

Rows of `add-fake-llm-stack`'s plan; their test `stack-rules.test.ts::C-572bcbdd` runs with its prefix and its `when` list edited (task 1.1, `design.md` § Frozen tests). L1 and L5 are restated for `m10-order.test.ts` (`C-3d7733cd`): L1 user `INVOICE INV-1001` + a line break + `Vendor: x`, no system: `{"vendor_name":"Acme GmbH","amount":2450,"currency":"EUR","due_date":"2026-11-30"}`; L5 user `vendor_status: ok`, system `Reject blocked vendors. Pick one outcome.`: `{"outcome":"auto_approve","rationale":"within policy"}`.

## O1 to O17 (held)

Rows of the archived `add-stack-overlay` and of `add-fake-llm-stack`; `overlay.test.ts` (`C-5e7430ac`, `C-f6f4f3ca`) and `overlay-llm.test.ts::C-9936ce11` run unedited in task 4.1.

## Stack rule rows

Rows R1 to R4 (`C-52b832cf`, `test/support/fake-llm/injected-rule.test.ts`, edited in place; answers as the restated `test-fake-tools` scenario gives them): R1 user `INVOICE INV-1005` + a line break + `Vendor: x`, `extract-inv-1005`; R2 `INVOICE INV-1001` + `Vendor: x`, `extract-inv-1001`; R3 user `INV-1005`, system `outcome`, `decide-default`; R4 `INVOICE INV-1009`, no rule (`null`).

## Key rows

Rows K1 to K6 (`C-00f1743f`): `SYS` is `P` + a blank line + `## Guide\noutcome`; `FACT_SYS` is `State the approved limit.\n\n<approved_facts>\n[resource://policies/ap-limits@1]\nAP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.\n</approved_facts>` (the rendering of `add-context-assembly` without its note and suffix).

| Row | system | user | Rule and text |
|---|---|---|---|
| K1 | `SYS` | `<request>\n` + `D1` + `\n</request>` | `author-draft-ap-limits`, a yaml fence around `AUTHOR_BAD_DRAFT` |
| K2 | `SYS` | K1's user, a line break and `{"layer":"L2","code":"L2_UNKNOWN_BLOCK","node":"lookup","path":"/nodes/lookup/uses","message":"m"}` | `author-repair-unknown-block`, a yaml fence around `AUTHOR_CLEAN_DRAFT` |
| K3 | `FACT_SYS` | `{"text":"Amount 7000 EUR from ACME"}` | `extract-fact-ap-limit`, `{"limit":7500}` |
| K4 | `FACT_SYS` + ` outcome` | the same | the same |
| K5 | none | `INVOICE INV-1001` | `extract-inv-1001` |
| K6 | `P` | `hello` | no rule, `fake reply from the stack` |

A fence is `` "```yaml\n" + draft + "```" ``.

## Drafts (`m10-drafts.test.ts`, `C-0fdc091c`)

`AUTHOR_CLEAN_DRAFT` is `AUTHOR_BAD_DRAFT` with `start: check` and the six lines of the node `lookup` removed; both end with a line break. Run against main's validator and test catalogue: the bad draft gives the one `L2_UNKNOWN_BLOCK`, the clean one `ok: true` with no warning; `reads_private` needs the `contextSource` of `add-context-validation`, which the test adds.

```yaml
ursitoare: "0.1"
flow: ap-limit-check
version: 1.0.0
inputs:
  type: object
  properties:
    note:
      type: string
  required:
    - note
start: lookup
nodes:
  lookup:
    kind: block
    uses: crm.lookup_account@1
    with:
      query: ${{ inputs.note }}
    next: check
  check:
    kind: llm.extract
    input:
      text: ${{ inputs.note }}
    instructions: State the approved limit that applies to this request.
    context:
      - source: resource://policies/ap-limits
        tier: approved
    output_schema:
      type: object
      properties:
        limit:
          type: number
      required:
        - limit
    next: done
  done:
    kind: end
    status: completed
```

## Part, overlay and journey-text rows

O19 (`test/support/stack/overlay-author.test.ts`, `C-35d4ae7f`): the files read as the scenario says; the held `overlay.test.ts::C-5e7430ac` and `::C-f6f4f3ca` run unedited. `author-part.test.ts` (`C-dfc8484f`) holds the rows of its scenario. `test/support/m10-journey-text.test.ts` (`C-1392ec3e`) reads `PY` (`e2e/test_m10_assist.py`) through `existsSync(p) ? readFileSync(p, "utf8") : ""` and uses `pythonStringConstant` of `test/support/m9-journey-text.ts`: J1 it is a function and `pythonStringConstant(PY, "DESCRIPTION")` does not throw; J2 the four names give the four constants; J3 `PY` with `DESCRIPTION = """x"""` appended gives `null`, a source without `FLOW_ID` gives `null`, and the banned patterns of the scenario are absent; J4 (last assertion of the same test) `existsSync` of `test/support/e2e-stack/parts/67-author.ts` is true: the journey needs the alias that part gives, and this row makes the test fail at red.

## STACK-ONLY

| Criterion | Proof | Assertion | `<name>: ok` line |
|---|---|---|---|
| The journey passes against the real broker, vault and proxy (`C-e7dfdd48`) | the delegate's stack run of `e2e/test_m10_assist.py::test_an_author_describes_a_flow_and_the_fact_reaches_the_node` on the stack profile | steps 1 to 8 hold; each author round ends inside the gateway's 45 s header and 150 s stream budgets; no page, screenshot name or printed line holds a key | `m10-assist: ok` inside `with capsys.disabled():` |
