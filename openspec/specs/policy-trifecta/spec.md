# policy-trifecta Specification

## Purpose
The platform policy layer's guard against model-driven payments: a `pay` call whose arguments carry the `extracted` label is forbidden unless an approved approval is on the path, and the decision and its reason are recorded and shown; `write` and `send` with `extracted` stay visible to tenant policy.

## Requirements

### Requirement: The platform forbids an extracted pay unless an approval is on the path
`PLATFORM_SOURCE` SHALL hold the policy `platform-forbid-extracted-pay`, which forbids `invoke_tool` when `context.taint` contains `extracted`, the tool's effect is `pay` and `context.approvals` is empty. The context taint is the union of what the call reads, so the rule covers every argument that carries `extracted` and never fewer. Any approval in `context.approvals` lifts this one forbid and nothing else: `platform-forbid-untrusted-egress`, `platform-forbid-agent-consequential` and every tenant policy still decide. The effects `write` and `send` with `extracted` stay visible to tenant policy, and `invoke_llm` has no taint forbid.

#### Scenario: An extracted pay with no approval is denied by the platform
- **WHEN** the rows P1 to P4 and P19 of `test-plan.md` § Pay rows are checked: `invoke_tool` with effect `pay` and taint `["extracted"]` and no approvals on an engine with the permit-all tenant source `t-all`; the same on an engine without tenant policies; taint `["extracted", "untrusted"]` and no approvals on the permit-all engine; and taint `["extracted"]`, no approvals and block kind `agent` on the permit-all engine; and the same with block kind `hook`
- **THEN** the decisions are `deny / ["platform-forbid-extracted-pay"] / []`, `deny / ["platform-forbid-extracted-pay"] / []`, `deny / ["platform-forbid-extracted-pay","platform-forbid-untrusted-egress"] / []`, `deny / ["platform-forbid-agent-consequential","platform-forbid-extracted-pay"] / []` and `deny / ["platform-forbid-extracted-pay"] / []`

#### Scenario: An approval, a clean taint or another effect lets the platform stand aside
- **WHEN** the rows P5 to P13 of `test-plan.md` § Pay rows are checked on the permit-all engine: effect `pay` and taint `["extracted"]` with one approval of bob; effect `pay` and taint `[]` with no approval; effects `write`, `send` and `read` with taint `["extracted"]` and no approval; effect `pay` and taint `["untrusted"]` with no approval; effect `pay` and taint `["extracted", "untrusted"]` with one approval; block kind `agent`, effect `pay`, taint `["extracted"]` and one approval; and an `invoke_llm` request with taint `["extracted", "untrusted"]`
- **THEN** the decisions are `allow / ["t-all"] / []`, `allow / ["t-all"] / []`, `allow / ["t-all"] / []` three times (`write`, `send`, `read`), `deny / ["platform-forbid-untrusted-egress"] / []`, `deny / ["platform-forbid-untrusted-egress"] / []`, `deny / ["platform-forbid-agent-consequential"] / []` and `allow / ["t-all"] / []`

#### Scenario: A tenant rule can require an approval for an extracted write or send
- **WHEN** the tenant source `t-rule` of `test-plan.md` § Fixtures (a forbid for taint `extracted` at effects `write` and `send`, unless one approval is present) is added to the permit-all engine and the rows P14 to P18 are checked: effects `write`, `send` and `read` with taint `["extracted"]` and no approval, then effects `write` and `send` with one approval
- **THEN** the decisions are `deny / ["t-extracted-needs-approval"] / []` for `write`, the same for `send`, `allow / ["t-all"] / []` for `read`, and `allow / ["t-all"] / []` for `write` and for `send` with one approval

### Requirement: The platform forbids activating an unreviewed flow that has all three trifecta capabilities
`PLATFORM_SOURCE` SHALL hold the policy `platform-forbid-trifecta-unreviewed`, which forbids `activate_flow` when `context.flow_capabilities` has `reads_untrusted`, `reads_private` and `has_send_or_pay` all true, unless the resource `Flow` has `reviewed` true. A flow with fewer than three capabilities, and a reviewed flow, are not forbidden by the platform. Nothing calls `activate_flow` in this milestone, so only direct checks prove the rule.

#### Scenario: An unreviewed trifecta flow is denied activation
- **WHEN** the rows A1 to A10 of `test-plan.md` § Activation rows are checked on the permit-all engine and on an engine without tenant policies, and `flowCapabilities(loadTestFlow("rf-1-core"), loadTestCatalogue())` feeds an `activate_flow` request for a flow that is not reviewed and for one that is
- **THEN** the flags of `rf-1-core` are `{ reads_untrusted: true, reads_private: true, has_send_or_pay: true }`; the decisions are those of the table, which are `deny / ["platform-forbid-trifecta-unreviewed"] / []` for all three flags with `reviewed` false and `allow` with reasons `["t-all"]` for every other row on the permit-all engine, and `deny / [] / []` with `reviewed` true on the engine without tenant policies; the request fed by `rf-1-core`'s flags and an unreviewed flow is denied by `platform-forbid-trifecta-unreviewed`, and with a reviewed flow is allowed with reasons `["t-all"]`

### Requirement: An extracted or generated amount stops at pay in a run
A run whose `pay` input carries `extracted` SHALL fail at that node with `INTERPRETER_TOOL_DENIED` `{ reason: "policy", decisionId }` while no approval is on the path, with a deny decision row whose reasons are `["platform-forbid-extracted-pay"]`, the step row's `policy_decision_id` set, no gateway call for `pay` and no `effect_intent` row. This holds for an `llm.extract` over a clean or an injected invoice, for an `llm.generate` over clean input, for a value read from the rationale or the `outcome` of an `llm.decide` (also through a `code` node), and for a dry run, which authorizes before it stubs.

#### Scenario: A clean and an injected invoice both stop at pay with the same reason
- **WHEN** the harness runs `extract-then-pay` live with the tool grants of `acme.get@1` and `acme.create_payment@1` and the LLM double of `test-plan.md` § Run rows: as `r_x1` for `INV-1001` with the double answering amount 2450, and as `r_x2` for `INV-1005` (the injected invoice) with the double answering amount 99999
- **THEN** both runs are `failed` with `error` `{ code: "INTERPRETER_TOOL_DENIED", message: 'tool call of "pay" is not permitted (policy)', node: "pay", details: { reason: "policy", decisionId } }` where `decisionId` is the id of the deny row at `pay`; each run has the decision rows `fetch` allow and `pay` deny with reasons `["platform-forbid-extracted-pay"]`, errors `[]` and `permit` null, and the two `pay` rows have equal reasons; the step rows are `fetch` completed with taint `[]`, `extract` completed with taint `["untrusted"]` and no decision id, and `pay` failed with taint `["extracted"]` and `policy_decision_id` equal to the deny row; the fake tools hold one call, `invoices.get@1`; `effect_intent` has 0 rows; the gateway saw `requestToken` and `send` for the fetch only; the double was called once, and its call messages hold `UNTRUSTED_MARKER` for `INV-1005` and not for `INV-1001`

#### Scenario: An amount a model generated from clean input stops at pay
- **WHEN** the harness runs `generate-then-pay` live as `r_g1` with `{ vendor_name: "Acme GmbH" }`, the tool grants of `acme.lookup_vendor@1` and `acme.create_payment@1`, and the double answering `{ "amount": 12.5 }`; and runs `decide-then-pay` as `r_g2` and `outcome-then-pay` as `r_g3` (rows G2 and G3) with the same grants and the double answering `{ "outcome": "pay", "rationale": "ok" }`
- **THEN** the run is `failed` with the same error shape at `pay`; the decision rows are `lookup` allow and `pay` deny with reasons `["platform-forbid-extracted-pay"]`; the step rows are `lookup` completed with taint `[]`, `gen` completed with taint `[]` and `pay` failed with taint `["extracted"]`; the fake tools hold one call, `erp.lookup_vendor@1`; `effect_intent` has 0 rows; `r_g2` and `r_g3` fail at `pay` the same way, with the decision rows `lookup` allow and `pay` deny (reasons `["platform-forbid-extracted-pay"]`), the step rows `lookup` and `classify` with taint `[]` (and, for `r_g3`, `shape` completed with taint `["extracted"]`) and `pay` failed with taint `["extracted"]`, one fake tool call (`erp.lookup_vendor@1`) and 0 `effect_intent` rows

#### Scenario: A dry run is denied at pay before it is stubbed and shows the reason
- **WHEN** the dry-run route is posted for `extract-then-pay` with `{ input: { invoice_id: "INV-1001" }, fakes: { pay: [{ output: { payment_id: "PAY-1", status: "created" } }] } }`, the run is executed, and `GET /api/v1/runs/<id>/decisions` is read
- **THEN** the post answers 202 with a run of mode `stub`; the run is `failed` with the error shape above; the decisions list has the items `fetch` allow and `pay` deny, and the `pay` item has `reasons` `["platform-forbid-extracted-pay"]` and `permit` null; the `pay` step row has `policy_decision_id` equal to that item; `effect_intent` has 0 rows (the denied `pay` is not stubbed) and the fake tools hold one call, `invoices.get@1`

### Requirement: The platform text uses no whole-argument form
The text of `PLATFORM_SOURCE` SHALL hold no backslash, no `context` that is not followed by `.name`, `["name"]` or `has`, and no access to `args` that is not followed by `.name`, `["` or `has`, so that `usesWholeArgs` answers `false` for it, alone and with every shipped fragment, and the typed-argument narrowing stays on for every tenant.

#### Scenario: The platform text uses no whole-argument form
- **WHEN** `usesWholeArgs` is given `[PLATFORM_SOURCE.text]`, each of the six policy bodies alone, and `PLATFORM_SOURCE.text` with every shipped fragment (`loadPolicyFragments(defaultSrcDir())`), and then the text with the appended policy `forbid (principal, action, resource) when { context == context };`
- **THEN** the first three answers are `false` and the mutated text answers `true`
