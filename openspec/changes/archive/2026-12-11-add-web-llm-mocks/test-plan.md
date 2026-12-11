# Test plan: add-web-llm-mocks

Every value below was run on a scratch copy of main@65a542e3 with a prototype of this change (Node 24.22.2): the rows of the Node tests through the functions, and the four browser tests through Playwright 1.63.0 against the built web app with every API answer mocked. The frozen files `web/src/runs/*.test.ts` and `web/src/ui/rules-tree.test.ts` (156 tests) and the mocked browser tests `e2e/test_m6b_run_inputs.py` and `e2e/test_m6b_workspace.py` (11 tests) also passed on that copy. Only `pnpm run test <path>` runs anything here. Node tests live in `web/src/runs/`, import `mockableNodes`, `seedMockText`, `mockNotes`, `rowSyncStart`, `rowSyncStep`, `rowSyncView`, `mockRowsFromText` and `mockTextFromRows` from `./mock-rows.ts` (the file the Interfaces header names) and `ApiRequestError` from `../api/client.ts`, and begin with `assert.equal(typeof <name>, "function")` for the names they call.

## Fixtures

`RF1` is the document of `rf-1-core` as the version-detail route answers it (a trimmed copy; nothing here reads `seed/` or a file the judge cannot see):

```json
{"flow":"rf-1-core","start":"fetch_invoice","version":"1.0.0","ursitoare":"0.1","inputs":{"type":"object","required":["invoice_id"],"properties":{"invoice_id":{"type":"string"}}},"nodes":{"fetch_invoice":{"kind":"block","uses":"invoices.get@1","next":"extract"},"extract":{"kind":"llm.extract","input":{"text":"${{ nodes.fetch_invoice.output.raw_text }}"},"instructions":"Extract the vendor name, the total amount, the currency and the due date from the invoice text.","output_schema":{"type":"object","properties":{"vendor_name":{"type":"string"},"amount":{"type":"number"},"currency":{"type":"string"},"due_date":{"type":"string"}},"required":["vendor_name","amount","currency"]},"next":"lookup_vendor"},"lookup_vendor":{"kind":"block","uses":"erp.lookup_vendor@1","next":"normalize"},"normalize":{"kind":"code","language":"js","next":"classify"},"classify":{"kind":"llm.decide","input":{"vendor_status":"${{ nodes.lookup_vendor.output.status }}","amount":"${{ nodes.normalize.output.amount }}"},"instructions":"Reject blocked vendors. Send large amounts for review. Auto-approve the rest.","outcomes":["auto_approve","needs_review","reject"],"cases":{"auto_approve":"pay","needs_review":"notify_rejection","reject":"notify_rejection"}},"pay":{"kind":"block","uses":"erp.create_payment@1","next":"done"},"notify_rejection":{"kind":"block","uses":"mail.send@1","next":"rejected"},"done":{"kind":"end","status":"completed"},"rejected":{"kind":"end","status":"completed"}}}
```

`D` is the document of T5 below and `N` the list T5 gives for `mockableNodes(D)` (`lookup`, then `pay`). `NL` is `mockableNodes(RF1, { llm: true })` and `NB` is `mockableNodes(RF1)`. `ODD` is `{ nodes: { b: { kind: "block", uses: "x@1" }, a: { kind: "llm.extract", uses: "y@1" }, c: { kind: "llm.decide", outcomes: ["p"] }, d: { kind: "agent" }, e: { kind: "llm.foo" }, f: 5, g: { kind: "llm.generate" } } }` (no `start`). `UNR` is `{ start: "b", nodes: { a: { kind: "llm.generate", next: "end1" }, b: { kind: "block", uses: "x@1", next: "c" }, c: { kind: "llm.extract", next: "end1" }, end1: { kind: "end", status: "completed" } } }` (`a` is unreachable). `DEC(o)` is `{ start: "g", nodes: { g: { kind: "llm.generate", next: "d" }, d: { kind: "llm.decide", outcomes: o } } }`, the member `outcomes` left out when `o` is `undefined`. `err(code, details)` is `new ApiRequestError(422, code, "m", { details })`.

## LLM rows (`mockableNodes`)

| # | call | result |
|---|---|---|
| L1 | `(RF1)` | `[{ nodeId: "fetch_invoice", uses: "invoices.get@1" }, { nodeId: "lookup_vendor", uses: "erp.lookup_vendor@1" }, { nodeId: "notify_rejection", uses: "mail.send@1" }, { nodeId: "pay", uses: "erp.create_payment@1" }]` (`deepEqual`, so no `kind` member) |
| L2 | `(RF1, { llm: true })` | the six nodes `fetch_invoice`, `extract` `{ nodeId: "extract", uses: "", kind: "llm.extract" }`, `lookup_vendor`, `classify` `{ nodeId: "classify", uses: "", kind: "llm.decide" }`, `notify_rejection`, `pay`, the blocks as in L1 |
| L3 | `(RF1, {})`, `(RF1, { llm: false })`, `(RF1, undefined)` | each deep-equals L1 |
| L4 | `(D, { llm: true })` | deep-equals `N` of T5 |
| L5 | `(null, { llm: true })`, `({ nodes: [] }, { llm: true })` | `[]` each |
| L6 | `(ODD, { llm: true })` | `[{ a, "", llm.extract }, { b, "x@1" }, { c, "", llm.decide }, { g, "", llm.generate }]` as `{ nodeId, uses, kind? }` |
| L7 | `(UNR, { llm: true })`, `(UNR)` | node ids `["b", "c", "a"]`; `["b"]` |

## Seed rows (`seedMockText`)

S1 is `JSON.stringify({ extract: [{ output: {} }], classify: [{ output: { outcome: "auto_approve", rationale: "ok" } }] }, null, 2)`, which reads:

```json
{
  "extract": [
    {
      "output": {}
    }
  ],
  "classify": [
    {
      "output": {
        "outcome": "auto_approve",
        "rationale": "ok"
      }
    }
  ]
}
```

| # | call | result |
|---|---|---|
| S1 | `(RF1, "{}")` | the text S1 |
| S2 | `(RF1, t)` for `t` `{"pay":[]}`, `{ }`, `""`, T3 (Y3) | `t` itself (`===`) |
| S3 | `(D, "{}")`, `(null, "{}")`, `({ nodes: [] }, "{}")` | `{}` each |
| S4 | `(DEC(o), "{}")` parsed, for `o` `undefined`, `[]`, `[5, "b"]`, `"yes"`, `["yes", "no"]` | `{ g: [{ output: {} }], d: [{ output: { outcome: X, rationale: "ok" } }] }` with `X` `""`, `""`, `""`, `""`, `"yes"` |
| S5 | `rowSyncStart(NL, S1)` | `text` S1, `source` `json`, rows: `extract` `["{}"]`, `classify` `["{\n  \"outcome\": \"auto_approve\",\n  \"rationale\": \"ok\"\n}"]`, the other four `[]`; view `{ answerErrors: {}, jsonError: null, hint: "Kept in step with the answers above.", formError: null, blocked: false }` |

The seeded decide answer is valid for the decide schema of `add-llm-node-runtimes` (`DECIDE_SCHEMA`: `outcome` one of the node's outcomes, `rationale` a string, no other member); the seeded extract answer `{}` fails the extract schema of `RF1` with `/ required` (checked with Ajv on the scratch copy), which the engine answers with `TEST_MOCK_INVALID` until the user types the fields.

## Sync rows (on `NL`; text after, as `JSON.stringify(map, null, 2)`)

| # | step | text after | source | `answerErrors` | `blocked` |
|---|---|---|---|---|---|
| Y1 | `rowSyncStart(NL, "{}")` | `{}` (six empty rows) | json | `{}` | false |
| Y2 | answer `extract` 0 = `{"vendor_name":"Acme","amount":120.5,"currency":"USD"}` | `{ extract: [{ output: { vendor_name: "Acme", amount: 120.5, currency: "USD" } }] }` | rows | `{}` | false |
| Y3 | then answer `classify` 0 = `{"outcome":"reject","rationale":"r"}` | T3 = `{ extract: [...as Y2], classify: [{ output: { outcome: "reject", rationale: "r" } }] }`, keys in the order `extract`, `classify` | rows | `{}` | false |
| Y4 | add `extract` on Y3 | T3; the `extract` answers are `[the Y2 answer, ""]` | rows | `{}` | false |
| Y5 | answer `classify` 0 = `{` on Y3 | the text of Y2 (the bad answer's row is left out) | rows | `{ "Output 1 for classify": "This is not valid JSON." }` | true; after `attempt`, `formError` `Fix the answers that are not valid JSON before you start.` |
| Y6 | `mockRowsFromText(T3, NB)`; `rowSyncStart(NB, T3)` | `null`; text T3, four empty rows, `source` json, hint `The JSON no longer matches the answer rows; it is used as written.` | json | `{}` | false |
| Y7 | text `{"classify":[{"error":{"code":"E","message":"m"}}]}` on Y3 | the same bytes; the rows deep-equal those of Y3; `mockRowsFromText(it, NL)` is `null`; the same mismatch hint | json | `{}` | false |
| Y8 | `mockTextFromRows(mockRowsFromText(T3, NL))` | `{ ok: true, text: T3 }` | | | |

## Notes rows (`mockNotes`)

| # | error | result |
|---|---|---|
| N1 | `err("TEST_MOCK_MISSING", { nodes: ["classify", "extract"] })` | `{ classify: "Add an answer for this node.", extract: "Add an answer for this node." }` |
| N2 | `err("TEST_MOCK_INVALID", { problems: [{ nodeId: "classify", index: 0, reason: "schema", detail: "/outcome enum" }, { nodeId: "classify", index: 1, reason: "shape", detail: "output is not JSON" }, { nodeId: "extract", index: null, reason: "missing" }] })` | `{ classify: "The answer does not fit the node's output (schema /outcome enum).", extract: "Add an answer for this node." }` |
| N3 | details `undefined`, `null`, `{}`, `{ problems: "x" }`, `{ problems: [5, { nodeId: 5 }, { nodeId: "" }, { reason: "schema" }] }`, `{ nodes: "x" }`, under both codes | `{}` each |
| N3b | `TEST_MOCK_INVALID` with `[{ nodeId: "p", reason: "", detail: "" }, { nodeId: "q", reason: "schema" }]` | `{ p: "The answer does not fit the node's output.", q: "The answer does not fit the node's output (schema)." }` |
| N4 | `err("OPERATION_REFUSED", { nodes: ["x"] })`, `new Error("x")`, `null` | `{}` each |
| N5 | `TEST_MOCK_INVALID` with `[{ nodeId: "__proto__", reason: "schema", detail: "/ required" }]` | `Object.keys` `["__proto__"]`, `Object.hasOwn(r, "__proto__")` true, `Object.getPrototypeOf(r) === Object.prototype`, the note `The answer does not fit the node's output (schema / required).` |

## Missing-text rows (`mock-missing-text.test.ts`, one test named `C-05503a05 the missing-mock text names every node`)

The test begins with `assert.doesNotThrow(() => registerRunMessages())` (imported from `./messages.ts`, as `test-run.test.ts` does) and calls `testRunFormErrors` from `./test-run.ts`; it fails by assertion until `messages.ts` changes. The format of both answers was run on main with the old texts (`{ mocks: "<text> Missing: extract, pay." }` and `{ mocks: "<text> First problem: extract (schema / required)." }`); the new texts are the constants of design 8.

| # | call | result |
|---|---|---|
| W1 | `testRunFormErrors(new ApiRequestError(422, "TEST_MOCK_MISSING", "m", { details: { nodes: ["extract", "pay"] } }))` | deep-equals `{ mocks: "A node has no mock. Add a list of mocks for every node. Missing: extract, pay." }` |
| W2 | `testRunFormErrors(new ApiRequestError(422, "TEST_MOCK_INVALID", "m", { details: { problems: [{ nodeId: "extract", index: 0, reason: "schema", detail: "/ required" }] } }))` | deep-equals `{ mocks: "A mock does not fit its node. Check the mocks against the node's output. First problem: extract (schema / required)." }` |

## Source rows

`TestRunPanel.tsx`, `DryRunPanel.tsx` are read as `existsSync(url) ? readFileSync(url, "utf8") : ""`. P1: `TestRunPanel.tsx` includes `mockableNodes(canonical, { llm: true })`, `seedMockText(`, `mockNotes(`, `openIds={openIds}` and `notes={notes}`. P2: `DryRunPanel.tsx` includes `mockableNodes(canonical)` and includes none of `llm: true`, `seedMockText`, `mockNotes`.

## T5 mock rows (frozen: file `mock-rows.test.ts`, restated for the base scenario; this unit edits none of them)

D is `demo-pay`'s canonical document as the API answers it, key order included:

```json
{"flow":"demo-pay","start":"lookup","version":"1.0.0","ursitoare":"0.1","inputs":{"type":"object","required":["vendor_name","amount"],"properties":{"amount":{"type":"number"},"vendor_name":{"type":"string"}}},"nodes":{"pay":{"kind":"block","next":"done","uses":"erp.create_payment@1"},"done":{"kind":"end","status":"completed"},"route":{"kind":"switch","on":"${{ nodes.lookup.output.status }}","cases":{"active":"pay"},"default":"blocked"},"lookup":{"kind":"block","next":"route","uses":"erp.lookup_vendor@1"},"blocked":{"kind":"end","status":"failed"}}}
```

`mockableNodes(D)` is `[{ nodeId: "lookup", uses: "erp.lookup_vendor@1" }, { nodeId: "pay", uses: "erp.create_payment@1" }]` (nodes N below: `lookup` is layer 0, `pay` layer 2; `switch` and `end` skipped). Order: O1 `start: "b"`, `b` (`x@1`) then `c` then `end1`, and an unreachable `a`, give `b, c, a`; O2 `start: "s"`, a `switch` to `zed` and `alpha`, give `alpha, zed`; O3 blocks `b`, `a` and an `end`, no `start`, give `a, b`; O4 201 blocks `n000`..`n200` give 201 nodes, `n000` first (sorted); O5 `{ nodes: [] }` and `null` give `[]`. `mockableNodes({ nodes: { a: { kind: "block", uses: "x@1" }, b: { kind: "block" }, c: { kind: "end" }, d: 5 } })` is `[{ a, x@1 }, { b, "" }]`; `null` and `{ nodes: [] }` give `[]`. `answerLabel("pay", 0)` is `Output 1 for pay`, `("pay", 2)` is `Output 3 for pay`.

| # | `mockRowsFromText(text, N)` | result |
|---|---|---|
| A1 | `{}` | `[{ lookup, [] }, { pay, [] }]` |
| A2 | `{"pay":[{"output":{"payment_id":"P-1"}},{"output":"x"}],"lookup":[{"output":{"vendor_id":"V-1","status":"active"}}]}` | rows `lookup`: `[JSON.stringify({ vendor_id: "V-1", status: "active" }, null, 2)]`, then `pay`: `[JSON.stringify({ payment_id: "P-1" }, null, 2), "\"x\""]` |
| A3 to A8 | `{"ghost":[]}`; `{"pay":{}}`; `{"pay":[{"error":{"code":"E","message":"m"}}]}`; `{"pay":[{"output":1,"x":2}]}`; `[]`; `{` | `null` each |

`mockTextFromRows(rowsOf(A2))` parses to the map of A2 and equals `JSON.stringify(map, null, 2)` (`lookup` first, as the nodes are). B1 `[{ pay, [] }, { lookup, ["  ", "{\"a\":1}"] }]` gives `{ ok: true, text: JSON.stringify({ lookup: [{ output: { a: 1 } }] }, null, 2) }`; B2 `[{ pay, ["{}", "{"] }]` gives `{ ok: false, nodeId: "pay", index: 1, message: "This is not valid JSON." }`; B3 `[{ pay, [] }]` and B4 `[]` give `{ ok: true, text: "{}" }`.
