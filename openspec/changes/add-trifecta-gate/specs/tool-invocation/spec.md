## MODIFIED Requirements

### Requirement: Untrusted data reaches the policy as untrusted
The taint in the policy context SHALL be the effective input taint after the pre-hooks for a node call, the taint of the hook's arguments for a hook call and `["untrusted"]` when none is supplied; a `write`, `send` or `pay` call with the label `untrusted` SHALL be denied by `platform-forbid-untrusted-egress`, and a `pay` call with the label `extracted` SHALL be denied by `platform-forbid-extracted-pay` unless an approval is on the path.

#### Scenario: A missing taint, an untrusted read and a rewriting pre-hook
- **WHEN** with `G_ALL`, `authorize` runs for `PAY` (amount 12.5) with `ctx.taint` absent, `[]` and `["extracted"]`; `untrusted-into-write` runs live as `r_1` with `{ invoice_id: "INV-1001" }`; the variant `pre-taint-pay` of `test-plan-runs.md` runs as `r_2` with `{ vendor_name: "Acme GmbH", amount: 12.5 }`
- **THEN** the authorizations deny (reasons `["platform-forbid-untrusted-egress"]`), allow and deny (reasons `["platform-forbid-extracted-pay"]`); `r_1` fails at `flag` with `INTERPRETER_TOOL_DENIED` `{ reason: "policy", decisionId }` and a deny row with the same reasons, the fake tools hold one call (`invoices.get@1`) and `effect_intent` has 0 rows; `r_2` fails at `pay` the same way, its `pay` row has `taint` `["untrusted"]` and the fake tools hold the calls of `invoices.get@1` and `erp.lookup_vendor@1` only

#### Scenario: An extracted pay needs an approval on the path
- **WHEN** with `G_ALL`, `authorize` runs for `PAY` (amount 2450) with `ctx.taint` and `ctx.approvals` of the rows T1 to T8 of `test-plan.md` § Approval rows: `["extracted"]` with no approvals and with `approvals` absent, `["extracted"]` with an approved approval of bob, with a `rejected` one of bob and with an approved one of alice, `[]` with no approvals, `["extracted", "untrusted"]` with an approved approval of bob, and `["extracted"]` with an approved approval of mallory, who is not a user of the tenant
- **THEN** the authorizations are deny (reasons `["platform-forbid-extracted-pay"]`), deny (the same reasons), allow (reasons `[G_PAY.id]`), deny (`["platform-forbid-extracted-pay"]`), allow (`[G_PAY.id]`), allow (`[G_PAY.id]`), deny (`["platform-forbid-untrusted-egress"]`) and deny with `INTERPRETER_TOOL_DENIED` `{ reason: "principal_unknown" }` and no decision row
