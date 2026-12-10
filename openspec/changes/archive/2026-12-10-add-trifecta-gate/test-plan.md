# Test plan: add-trifecta-gate

Every value was produced by running the rows in a scratch copy of main@65a542e3 (Node 24.22.2, embedded Postgres, the real Cedar engine), except rows A9, A10, G2, G3 and the new-test rows M1 to M3, which follow from rows run (A1, A2 and the frozen test's own rows); runs X, G and D ran with the stand-ins that `design.md` § UNVERIFIED names. The criterion ids are the ones L4 derives from `specs/`; a scenario that exists at the base keeps the id its frozen test carries. No decision id and no policy-set version is asserted as a literal: every id is compared with another value of the same run.

The variant `pre-taint-pay` (`HV`) and the base flows `read-then-pay` (`H1`) and `untrusted-into-write` (`HU`) that the changed scenario of `tool-invocation` cites are defined in `openspec/changes/archive/2026-11-11-add-tool-invocation/test-plan-runs.md` (§ Harness and § Flows) and built in `test/support/invoke-runs/harness.ts` (`preTaintPay`); they are not in this folder.

## Test files and ids

| File | Test (name starts with) | Scenario |
|---|---|---|
| `src/pdp/platform-extracted.test.ts` | `C-e4c46247` extracted pay denied; `C-3153efa8` the platform stands aside; `C-1d7a31a7` a tenant rule for write and send | the three scenarios of "The platform forbids an extracted pay unless an approval is on the path" |
| `src/runtimes/invoke/trifecta-approval.db.test.ts` | `C-19e30267` an extracted pay needs an approval; `C-068f45cf` the third authorization of a missing taint, an untrusted read and a rewriting pre-hook denies | the new scenario of `tool-invocation` and the changed "A missing taint, an untrusted read and a rewriting pre-hook" |
| `src/pdp/platform-trifecta.test.ts` | `C-dc44416a` an unreviewed trifecta flow is denied activation; `C-ec352b35` the platform text uses no whole-argument form; `C-3c621d5f` the two new platform ids are reserved; `C-370a5607` the six platform ids are sorted and listed | the activation scenario, the text scenario, the new `policy-catalogue` scenario and the changed "The platform source" |
| `src/runtimes/invoke/trifecta-runs.db.test.ts` | `C-f7f2f9a0` clean and injected invoices; `C-fa42530f` a generated amount; `C-24874fd0` a dry run | the three scenarios of "An extracted or generated amount stops at pay in a run" |

**Changed in place** (names kept; `proposal.md` § Impact): `src/pdp/platform.test.ts::C-370a5607 the platform source holds the four sorted policy ids` (`C-370a5607`, "The platform source"), `src/runtimes/invoke/policy-runs.db.test.ts::C-068f45cf a missing taint, an untrusted read and a rewriting pre-hook`, and the four `C-5f1d4a7d` tests of `test/support/invoke-runs/invoke-runs.test.ts`. The scenario "read_self without any role" (`C-28aa9a7d`) is copied byte for byte and its test holds. Every other frozen test holds.

## Fixtures

| Name | Content |
|---|---|
| engine | `createPolicyEngine({ srcDir, clock: fixedClock("2026-10-25T09:00:00Z"), ids: sequentialIds(), logger, tenantPolicies })` with a silent logger, `srcDir` a fresh `mkdtemp` directory (no fragment) and `tenantPolicies` as each row says, as `src/pdp/platform.test.ts` builds it; removed in `after` |
| `T_ALL` | `{ id: "t-src", layer: "tenant", text: '@id("t-all") permit (principal, action, resource);' }`; "permit-all" below |
| `T_RULE` | `{ id: "t-rule", layer: "tenant", text: '@id("t-extracted-needs-approval") forbid (principal, action == Action::"invoke_tool", resource) when { context.taint.contains("extracted") && ["write", "send"].contains(context.tool.effect) } unless { !context.approvals.isEmpty() };' }` |
| `payReq(effect, taint, n, kind = "block")` | `invokeToolRequest({ effect, taint, blockKind: kind })` of `test/support/policy-samples.ts` with `context.approvals` replaced by `[]` for `n` 0 and by `[{ approver: entityRef("User", "tenant_a/bob"), role: entityRef("Role", "approver") }]` for `n` 1 |
| `actReq(flags, reviewed)` | `sampleRequest("activate_flow")` with `context.flow_capabilities` set to `flags` and the `Flow` entity's `reviewed` set to `reviewed`; `flags` is the triple `[reads_untrusted, reads_private, has_send_or_pay]` |
| `G_ALL` | for each of `acme.lookup_vendor@1`, `acme.create_payment@1`, `acme.get@1`, `acme.flag_vendor@1`, `acme.post_message@1`: `h.grant({ subject: { kind: "role", role: "author" }, tool, scope: { kind: "any_step" }, args: [] })`, then `h.deploy("")`; `G_PAY` is the grant record of `acme.create_payment@1` |
| `authorizeFor` | the helper of `policy-runs.db.test.ts`, copied into the new file (`h.start("H1", ...)`, `h.path.liveInvoker(run)`, `inv.authorize(call, ctx)` for the `pay` call `{ tool: "acme.create_payment@1", args: { vendor_id: "V-ACME", amount, currency: "EUR", reference: "inv-1" }, nodeId: "pay", effectSeq: 0 }`, `amount` 2450 unless the row says 12.5, and a `ctx` carrying the row's `taint` and `approvals`, a member being absent when the row says absent); it answers `{ allowed, details }`, `details` being the error's |
| `LLM_X1`, `LLM_X2`, `LLM_G`, `LLM_D` | `scriptedPort([{ text: '{"vendor_name":"Acme GmbH","amount":2450,"currency":"EUR"}' }])`, the same with `"amount":99999`, `scriptedPort([{ text: '{"amount":12.5}' }])` and `scriptedPort([{ text: '{"outcome":"pay","rationale":"ok"}' }])`; passed as `invokeHarness({ llm })` |
| `GRANTS_X`, `GRANTS_G` | the `G_ALL` form for `acme.get@1` and `acme.create_payment@1`; for `acme.lookup_vendor@1` and `acme.create_payment@1` (`GRANTS_G` serves `HG`, `HD` and `HO`) |
| `DENIED_AT_PAY(id)` | `{ code: "INTERPRETER_TOOL_DENIED", message: 'tool call of "pay" is not permitted (policy)', node: "pay", details: { reason: "policy", decisionId: id } }` |

The four flow files are in `test-plan-flows.md`, line by line.

## Pay rows (`C-e4c46247`, `C-3153efa8`, `C-1d7a31a7`)

Each row checks one request; the engine has `T_ALL` unless the row says otherwise; every `errors` is `[]`. `n` is the approvals count of `payReq`.

| Row | Request | Decision, reasons |
|---|---|---|
| P1 | `payReq("pay", ["extracted"], 0)` | deny, `["platform-forbid-extracted-pay"]` |
| P2 | P1 on an engine without tenant policies | deny, `["platform-forbid-extracted-pay"]` |
| P3 | `payReq("pay", ["extracted", "untrusted"], 0)` | deny, `["platform-forbid-extracted-pay","platform-forbid-untrusted-egress"]` |
| P4 | `payReq("pay", ["extracted"], 0, "agent")` | deny, `["platform-forbid-agent-consequential","platform-forbid-extracted-pay"]` |
| P5 | `payReq("pay", ["extracted"], 1)` | allow, `["t-all"]` |
| P6 | `payReq("pay", [], 0)` | allow, `["t-all"]` |
| P7, P8, P9 | `payReq("write" / "send" / "read", ["extracted"], 0)` | allow, `["t-all"]` each |
| P10 | `payReq("pay", ["untrusted"], 0)` | deny, `["platform-forbid-untrusted-egress"]` |
| P11 | `payReq("pay", ["extracted", "untrusted"], 1)` | deny, `["platform-forbid-untrusted-egress"]` |
| P12 | `payReq("pay", ["extracted"], 1, "agent")` | deny, `["platform-forbid-agent-consequential"]` |
| P13 | `sampleRequest("invoke_llm")` with `context.taint` `["extracted", "untrusted"]` | allow, `["t-all"]` |
| P14, P15 | engine `T_ALL` + `T_RULE`; `payReq("write" / "send", ["extracted"], 0)` | deny, `["t-extracted-needs-approval"]` each |
| P16 | the same engine; `payReq("read", ["extracted"], 0)` | allow, `["t-all"]` |
| P17, P18 | the same engine; `payReq("write" / "send", ["extracted"], 1)` | allow, `["t-all"]` each |
| P19 | `payReq("pay", ["extracted"], 0, "hook")` (a hook's call; run on 2026-12-02 with the policy text applied) | deny, `["platform-forbid-extracted-pay"]` |

## Approval rows (`C-19e30267`; `authorizeFor`, `G_ALL` deployed, run ids `r_t1` to `r_t8`)

`ctx.taint`, `ctx.approvals` (`approved(x)` is `{ nodeId: "approval", decision: "approved", approver: x }`); the decision row is the first of `h.decisions(runId)`.

| Row | `taint`, `approvals` | Result |
|---|---|---|
| T1 | `["extracted"]`, `[]` | not allowed; row deny, reasons `["platform-forbid-extracted-pay"]`, errors `[]`, `permit` null; `details` `{ reason: "policy", decisionId }` with the row's id |
| T2 | `["extracted"]`, absent | the same as T1 |
| T3 | `["extracted"]`, `[approved("bob")]` | allowed; row allow, reasons `[G_PAY.id]` |
| T4 | `["extracted"]`, `[{ nodeId: "approval", decision: "rejected", approver: "bob" }]` | the same as T1 |
| T5 | `["extracted"]`, `[approved("alice")]` | allowed; reasons `[G_PAY.id]` (an approved approval is recorded on the path; who may approve is U74b's) |
| T6 | `[]`, `[]` | allowed; reasons `[G_PAY.id]` |
| T7 | `["extracted", "untrusted"]`, `[approved("bob")]` | not allowed; row deny, reasons `["platform-forbid-untrusted-egress"]` |
| T8 | `["extracted"]`, `[approved("mallory")]` | not allowed; `details` `{ reason: "principal_unknown" }`; `h.decisions("r_t8")` is `[]` |

## Changed-scenario rows (`C-068f45cf`, `C-370a5607`)

M1 to M3 (`authorizeFor` at amount 12.5, `G_ALL` deployed, run ids `r_m1` to `r_m3`, approvals absent): `ctx.taint` absent, `[]` and `["extracted"]`; the results are not allowed, allowed and not allowed, with first decision rows whose reasons are `["platform-forbid-untrusted-egress"]`, `[G_PAY.id]` and `["platform-forbid-extracted-pay"]`. K0: `PLATFORM_SOURCE.id` is `pdp/platform`, its layer `platform`, `PLATFORM_POLICY_IDS` is the six sorted ids of `design.md` § Interfaces, and the engine over `T_ALL` lists `PLATFORM_POLICY_IDS.map((id) => ({ id, layer: "platform" }))` among its policies with layer `platform`.

## Activation rows (`C-dc44416a`)

`actReq(flags, reviewed)`; engine `T_ALL` unless the row says otherwise; every `errors` is `[]`. `T` is true, `F` false.

| Row | flags, reviewed | Decision, reasons |
|---|---|---|
| A1 | `[T,T,T]`, false | deny, `["platform-forbid-trifecta-unreviewed"]` |
| A2 | `[T,T,T]`, true | allow, `["t-all"]` |
| A3, A4, A5 | `[F,T,T]`, `[T,F,T]`, `[T,T,F]`, each false | allow, `["t-all"]` each |
| A6 | `[F,F,F]`, false | allow, `["t-all"]` |
| A7 | `[T,T,T]`, true, engine without tenant policies | deny, `[]` |
| A8 | `[T,T,T]`, false, engine without tenant policies | deny, `["platform-forbid-trifecta-unreviewed"]` |
| A9 | the flags of `flowCapabilities(loadTestFlow("rf-1-core"), loadTestCatalogue())` (`{ reads_untrusted: true, reads_private: true, has_send_or_pay: true }`), false | deny, `["platform-forbid-trifecta-unreviewed"]` |
| A10 | the same flags, true | allow, `["t-all"]` |

## Policy-catalogue row (`C-3c621d5f`)

K1: on the engine with `T_ALL`, `sampleRequest(name)` for every `name` of `ACTION_NAMES` (26): `allow`, errors `[]`, reasons `["platform-read-self","t-all"]` for `read_self` and `["t-all"]` for the others. K2 and K3: `createPolicyEngine` with a tenant source `{ id: "t-dup", layer: "tenant", text: '@id("<id>") permit (principal, action, resource);' }` for `<id>` `platform-forbid-extracted-pay` and then `platform-forbid-trifecta-unreviewed` rejects with a `PdpError`, code `PDP_DUPLICATE_ID`, `details` `{ stage: "policy", ids: ["<id>"] }`. `C-370a5607` (changed in place) reads the six ids as K0 does; its second test (`C-28aa9a7d`) reads the engine's six entries and holds.

## Whole-argument rows (`C-ec352b35`)

W1 `usesWholeArgs([PLATFORM_SOURCE.text])` false; W2 for each of the six policies alone (the text split at its blank lines) false; W3 `usesWholeArgs([PLATFORM_SOURCE.text, ...fragments.map((f) => f.text)])` false, `fragments` being `await loadPolicyFragments(defaultSrcDir())`; W4 the text followed by the line `forbid (principal, action, resource) when { context == context };` true. The test also checks that the text holds no backslash.

## Run rows (`C-f7f2f9a0`, `C-fa42530f`, `C-24874fd0`; G2 and G3 belong to `C-fa42530f`)

All runs: `invokeHarness({ llm })`, the grants named, `h.deploy("")`; `h.run(key, input, runId)` for the live ones. Step rows are the last row per node of `h.store.listSteps(h.ctx, runId, { limit: 50 })`.

| Row | Run | Expected |
|---|---|---|
| X1 | `HX`, `{ invoice_id: "INV-1001" }`, `r_x1`, `LLM_X1`, `GRANTS_X` | state `failed`; `error` `DENIED_AT_PAY(<id of the pay deny row>)`; `h.decisions("r_x1")` is `fetch` allow then `pay` deny, the deny row with reasons `["platform-forbid-extracted-pay"]`, errors `[]`, `permit` null; step rows `fetch` completed, taint `[]`, `policyDecisionId` the fetch row's id; `extract` completed, taint `["untrusted"]`, `policyDecisionId` null; `pay` failed, taint `["extracted"]`, `policyDecisionId` the deny row's id; `h.tools.calls()` refs `["invoices.get@1"]`; `h.intents("r_x1")` 0; gateway ops `["requestToken","send"]`; `LLM_X1.calls` has 1 entry, kind `llm.extract`, mode `live`, taint `["untrusted"]`, and `JSON.stringify(calls[0].messages)` does not include `UNTRUSTED_MARKER` |
| X2 | `HX`, `{ invoice_id: INJECTED_INVOICE_ID }`, `r_x2`, `LLM_X2` | the same as X1 for `r_x2`, with the call messages including `UNTRUSTED_MARKER`; and the two `pay` deny rows (X1 and X2) have deep-equal `reasons` |
| G1 | `HG`, `{ vendor_name: "Acme GmbH" }`, `r_g1`, `LLM_G`, `GRANTS_G` | state `failed`; `error` `DENIED_AT_PAY(<id>)`; decisions `lookup` allow then `pay` deny (reasons `["platform-forbid-extracted-pay"]`, errors `[]`); step rows `lookup` completed taint `[]`, `gen` completed taint `[]`, `pay` failed taint `["extracted"]` with the deny row's id; `h.tools.calls()` refs `["erp.lookup_vendor@1"]`; `h.intents("r_g1")` 0; the double was called once, kind `llm.generate` |
| G2 | `HD`, `{ vendor_name: "Acme GmbH" }`, `r_g2`, `LLM_D`, `GRANTS_G` | state `failed`; `error` `DENIED_AT_PAY(<id>)`; decisions `lookup` allow then `pay` deny (reasons `["platform-forbid-extracted-pay"]`, errors `[]`); step rows `lookup` completed taint `[]`, `classify` completed taint `[]`, `pay` failed taint `["extracted"]` with the deny row's id; `h.tools.calls()` refs `["erp.lookup_vendor@1"]`; `h.intents("r_g2")` 0; the double was called once, kind `llm.decide` |
| G3 | `HO`, `{ vendor_name: "Acme GmbH" }`, `r_g3`, `LLM_D`, `GRANTS_G` | as G2 for `r_g3`, with one more step row, `shape` completed with taint `["extracted"]` between `classify` and `pay` (the label reaches `pay` from the decide's `outcome` through a `code` node); the double was called once |
| D1 | `dryHarness(h)` with `LLM_X1` and `GRANTS_X`: `dry.post({ input: { invoice_id: "INV-1001" }, fakes: { pay: [{ output: { payment_id: "PAY-1", status: "created" } }] } }, "extract-then-pay")`, then `dry.execute(runId)` | status 202, `body.run.mode` `stub`, `runId` `run_00000000-0000-7000-8000-000000000000`; the stored run is `failed` with `DENIED_AT_PAY(<id>)`; `dry.decisions(runId)` is `fetch` allow then `pay` deny (reasons `["platform-forbid-extracted-pay"]`); `dry.get("/api/v1/runs/" + runId + "/decisions")` answers 200 with `items[1]` having `nodeId` `pay`, `decision` `deny`, `reasons` `["platform-forbid-extracted-pay"]`, `permit` null and `decisionId` equal to the run's error `decisionId`; the `pay` step row has that id; `h.intents(runId)` 0; `h.tools.calls()` refs `["invoices.get@1"]` |

## STACK-ONLY

None. No step script, stack check, fake route, compose or TLS file, Python stack test or container is touched.
