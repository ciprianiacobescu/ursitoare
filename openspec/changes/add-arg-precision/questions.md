# Questions — add-arg-precision

<!-- l4:questions v1
How to answer: write under "### Answer" and set **Status** to `answered`.
To accept the clarifier's suggestion as-is, set **Status** to `accepted`.
Status values: open · answered · accepted · answered-by-clarifier · dismissed · superseded
Kind values: technical · product · ambiguous · verdict · harness. For a `verdict` question, start the answer with `accept` or
`reject`, then give your reason; for a `harness` question, with `accept` or `retry`.
Do not change question IDs. Commit and push to the l4/… branch to resume the run. -->

<!-- l4:index:start -->
| ID | Status | Blocking | Kind | Question |
|----|--------|----------|------|----------|
| Q-001 | answered | none | verdict | Criterion C-69aa2085 (policy-deploy › deployPolicySet stores the set, audits it and swaps the tenant's engine › A deploy stores, audits and swaps the tenant's engine): accept as satisfied? |
| Q-002 | answered | none | verdict | Criterion C-c43f4f58 (policy-deploy › A tenant's set loads lazily and a failed load denies with an error without being cached › Load failures deny with an error and are not cached): accept as satisfie |
| Q-003 | answered | none | verdict | Criterion C-7d079efc (policy-deploy › The policy routes require deploy_policy and answer with the module's results › The policy routes): accept as satisfied? |
| Q-004 | answered | none | verdict | Criterion C-40162b00 (tool-invocation › A refusal before the policy point records and sends nothing › A call binding without its adapter is refused and a build failure sends nothing): accept as satisf |
<!-- l4:index:end -->

---

## Q-001: Criterion C-69aa2085 (policy-deploy › deployPolicySet stores the set, audits it and swaps the tenant's engine › A deploy stores, audits and swaps the tenant's engine): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-69aa2085 (policy-deploy › deployPolicySet stores the set, audits it and swaps the tenant's engine › A deploy stores, audits and swaps the tenant's engine)

### Context
Criterion C-69aa2085 (policy-deploy › deployPolicySet stores the set, audits it and swaps the tenant's engine › A deploy stores, audits and swaps the tenant's engine) is needs human after round 1.

Scenario:
\- **WHEN** `SRC_A1` is validated and deployed as `CAROL` at `CLOCK` in the base test plan § Deploy decisions (archived `add-policy-deploy`; held by the frozen test `src/grants/policy-deploy.test.ts::C-69aa2085`), and its five requests are checked before and after
\- **THEN** the record `R1`, the one row, the one audit event, `toolArgs("tenant_a")` and the five decisions are those listed there, each carrying the validated version `V1`, while `rt.engine.policySetVersion` stays `VBASE`

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: src.grants.policy-deploy.test.ts::C-69aa2085: a deploy stores, audits and swaps the tenant's engine (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The scenario is explicitly held by the frozen test src/grants/policy-deploy.test.ts::C-69aa2085, which this unit only edited in place to compute VBASE with policySetVersionOf (task 1.2), so no red record exists by design. The test asserts everything the scenario lists: the record R1 deep-equals the expected record carrying the validated version v1, exactly one policy_set row with the stored tool_args and tenant_sources, exactly one policy.deployed audit event with payload { version, grantIds }, toolArgs(tenant_a) equal to ARGT after the deploy, the five decisions each carrying v1, and rt.engine.policySetVersion staying VBASE. The judge passed it; the only gap is the missing red proof, which a frozen held test cannot have.
---

## Q-002: Criterion C-c43f4f58 (policy-deploy › A tenant's set loads lazily and a failed load denies with an error without being cached › Load failures deny with an error and are not cached): accept as satisfie

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-c43f4f58 (policy-deploy › A tenant's set loads lazily and a failed load denies with an error without being cached › Load failures deny with an error and are not cached)

### Context
Criterion C-c43f4f58 (policy-deploy › A tenant's set loads lazily and a failed load denies with an error without being cached › Load failures deny with an error and are not cached) is needs human after round 1.

Scenario:
\- **WHEN** the five steps of the base test plan § Lazy load and failing store (archived `add-policy-deploy`; held by the frozen test `src/grants/policy-runtime.test.ts::C-c43f4f58`) run over a counting pool, a store that throws `store down`, a corrupt stored row and a null pool
\- **THEN** the reads, the denials with `POLICY_SET_UNAVAILABLE` after a failed reload, the recovery, the corrupt row rejecting `PDP_DUPLICATE_ID` for tenant B only and the null-pool runtime (the base engine) are those listed there

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: src.grants.policy-runtime.test.ts::C-c43f4f58: load failures deny with an error and are not cached (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The scenario is held by the frozen test src/grants/policy-runtime.test.ts::C-c43f4f58, edited in place by task 1.2 only to compute VBASE and VA, so no red record exists by design. The test runs the five steps over a counting pool (reads asserted once per tenant and not for cached checks), a store that throws store down (reload rejects, the next check denies with POLICY_SET_UNAVAILABLE and VBASE, toolArgs rejects, allowedActions answers nothing from the base engine), recovery once the store returns, a corrupt row that rejects PDP_DUPLICATE_ID on reload and denies tenant B only while tenant A is untouched, and a null-pool runtime deciding on the base engine with empty toolArgs. The judge passed it.
---

## Q-003: Criterion C-7d079efc (policy-deploy › The policy routes require deploy_policy and answer with the module's results › The policy routes): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-7d079efc (policy-deploy › The policy routes require deploy_policy and answer with the module's results › The policy routes)

### Context
Criterion C-7d079efc (policy-deploy › The policy routes require deploy_policy and answer with the module's results › The policy routes) is needs human after round 1.

Scenario:
\- **WHEN** the calls of the base test plan § Routes (archived `add-policy-deploy`; held by the four frozen tests `src/api/policy-routes.test.ts::C-7d079efc`) run in order on a server with the PEP, `/me` and the routes over a runtime on the real fragments
\- **THEN** each answers its row: alice 403; the list's `pendingGrants` 2, then 0 after a deploy and 1 after a confirm; deploy 201 and its replay, a changed body 422 `IDEMPOTENCY_KEY_REUSED`, an invalid source 422 with no idempotency row; four 400s; mallory's own list; a failing reload 500 then a retry 201; a failing store 500; 503 for a null pool or runtime

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: src.api.policy-routes.test.ts::C-7d079efc: a failing reload, store or grant read answers INTERNAL and the retry deploys (no proof that it discriminates (no red, audit or generated record)); src.api.policy-routes.test.ts::C-7d079efc: a null pool or runtime answers AUTHZ_UNAVAILABLE (no proof that it discriminates (no red, audit or generated record)); src.api.policy-routes.test.ts::C-7d079efc: the policy routes require deploy_policy and store an idempotent deploy (no proof that it discriminates (no red, audit or generated record)); src.api.policy-routes.test.ts::C-7d079efc: the policy routes validate bodies and scope each tenant's list (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The scenario is held by the four frozen tests src/api/policy-routes.test.ts::C-7d079efc, which the proposal lists as held and not edited by this unit, so no red record exists by design. Together the four tests assert every row: alice 403 on the three routes, the list's pendingGrants 2 then 0 after a deploy and 1 after a confirmed fingerprint, deploy 201 and its idempotent replay, a changed body 422 IDEMPOTENCY_KEY_REUSED, an invalid source 422 OPERATION_REFUSED with only the done key remaining, four 400 VALIDATION_FAILED bodies, mallory's own tenant list, a failing reload 500 INTERNAL with the committed row and event staying and the retry 201, a failing store 500, and 503 AUTHZ_UNAVAILABLE for a null pool or runtime. The judge passed them, and the production route still passes the stored results of the module.
---

## Q-004: Criterion C-40162b00 (tool-invocation › A refusal before the policy point records and sends nothing › A call binding without its adapter is refused and a build failure sends nothing): accept as satisf

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-40162b00 (tool-invocation › A refusal before the policy point records and sends nothing › A call binding without its adapter is refused and a build failure sends nothing)

### Context
Criterion C-40162b00 (tool-invocation › A refusal before the policy point records and sends nothing › A call binding without its adapter is refused and a build failure sends nothing) is needs human after round 1.

Scenario:
\- **WHEN** `authorize` runs on rows Q1 to Q6 of the base `test-plan.md` § Dispatch rows (held by the frozen tests `src/runtimes/invoke/adapter-authorize.test.ts::C-40162b00`)
\- **THEN** Q1 to Q3 throw `adapter_unavailable` with `check` 0 and the gateway 0; Q4 (a `code` call, `services` null) reaches the check and ends `decision_unrecorded` with 0 `services` calls; Q5 and Q6 throw `INTERPRETER_TOOL_FAILED` `{ stage: "request", reason }` with `refused_args`, `adapter_reason` and `adapter_error` and no `secret_text` in the error JSON

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: src.runtimes.invoke.adapter-authorize.test.ts::C-40162b00 a call binding without its adapter is refused before the check, rows Q1 to Q3 (no proof that it discriminates (no red, audit or generated record)); src.runtimes.invoke.adapter-authorize.test.ts::C-40162b00 a code call skips the service lookup and reaches the check, row Q4 (no proof that it discriminates (no red, audit or generated record)); src.runtimes.invoke.adapter-authorize.test.ts::C-40162b00 a refused build is a request failure that sends nothing, rows Q5 and Q6 (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The scenario is held by the three frozen tests src/runtimes/invoke/adapter-authorize.test.ts::C-40162b00, which this unit does not edit, so no red record exists by design. They assert rows Q1 to Q3 throw INTERPRETER_TOOL_DENIED adapter_unavailable with check 0 and gateway 0 for an http, mcp and code binding without its adapter; row Q4, a code call with services null, reaches the check once and ends decision_unrecorded with 0 services calls and 0 gateway calls; rows Q5 and Q6 throw INTERPRETER_TOOL_FAILED with details { stage: request, reason } for refused_args, adapter_reason and adapter_error, with no secret_text in the error JSON and 0 check and gateway calls. The judge passed them.
