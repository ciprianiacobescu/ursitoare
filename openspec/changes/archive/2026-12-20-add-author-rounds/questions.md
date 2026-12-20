# Questions — add-author-rounds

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
| Q-001 | answered | 1.1 | ambiguous | Task 1.1 (red) left a clause of C-feb24a8f unasserted: alice's author call and her `invokeLlmRequest` for node `extract` (`llm.extract`) are checked |
| Q-002 | answered | 1.1 | ambiguous | Task 1.1 (red) left a clause of C-eeff9479 unasserted: the lint's request for `a` is compared with `invokeLlmRequest` for the same inputs |
| Q-003 | accepted | 1.1 | technical | src/api/author-routes.db.test.ts:394: round 2 is posted to a request that round 1 already converged |
| Q-004 | answered | 1.1 | technical | src/api/author-routes.db.test.ts:484-485: a deployed forbid is named in the denial reasons, the test expects `[]` |
| Q-005 | accepted | 1.1 | technical | src/api/author-routes.db.test.ts:659: the region forbid also denies the author's own call |
| Q-006 | accepted | 1.2 | technical | src/api/author-report.db.test.ts:166: hidden system cannot exclude default@production |
<!-- l4:index:end -->

---

## Q-001: Task 1.1 (red) left a clause of C-feb24a8f unasserted: alice's author call and her `invokeLlmRequest` for node `extract` (`llm.extract`) are checked

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 1.1
- **Kind:** ambiguous
- **Asked:** 2026-12-16T16:34Z by claude-sonnet, run r-20261216T1619Z-ad42, task 1.1
- **Criteria:** C-feb24a8f (authoring-llm › A denial or a provider failure ends the loop; alias grants govern authoring and nodes › The same alias grant governs the author call and an llm node)

### Context
The red step of task 1.1 did not assert this clause of C-feb24a8f, and listed it in `unasserted`:

> alice's author call and her `invokeLlmRequest` for node `extract` (`llm.extract`) are checked

Its reason: The rig exposes no policy engine, so a test cannot run `policy.check(invokeLlmRequest(...))` for the llm node. The test asserts only the author call's decisions: allow with the grant id as reason, then deny with empty reasons.

The step was not kept. Answer with what the clause means for this task: the value or behaviour the code must have, or that it stays unasserted. The next step of the task reads the answer, and the judge checks the code against it.

### Answer
<!-- write below this line -->
The clause is asserted, not left unasserted: the rig needs no policy engine for it, because a test can build its own policy runtime over the rig's database and ask it the llm node's decision. Row R7 of the unit's test plan says exactly that: the author call and policy.check(invokeLlmRequest(...)) for node extract, then revoke and rig.deploy(), expected allow, allow, then deny, deny. The test calls createPolicyRuntime from src/grants/policy-runtime.ts with pool rig.db.appPool, srcDir defaultSrcDir(), a clock, sequentialIds, a silent logger and extraSources aliasGrantSources(); that runtime reads the tenant's current deployed policy set from the policy_set table (readCurrentSet), so it sees what the rig deployed. Because the runtime caches the tenant entry, the test calls rt.reload(rig.a.tenantId) after each rig.deploy() (or builds a fresh runtime) before checking again. The request is invokeLlmRequest({ ctx: rig.a, principal: alice's PrincipalEntity ({ tenantId, userId: rig.users.alice, kind: "human", roles: ["author"], teams: ["finance"] }), flow: { id: "ap-limit-check", ownerTeam: "finance" }, nodeId: "extract", nodeKind: "llm.extract", providerId: "claude", region: "eu", modelAlias: "haiku-fast", modelProfile: null, taint: [], egress: null }), the same shape the alias-grant policy test in src/llm and the model-grant routes test in src/api already use. With the default grant deployed, the test asserts that the author call's invoke_llm decision row and this check both say allow with reasons equal to the alias grant's id (read from the alias grant table or from the author call's decision row); after the grant is revoked and rig.deploy() runs again, a new author post's decision and the reloaded check both say deny with reasons []. No production change follows from this clause: the behaviour it pins is that the author call's invoke_llm check goes through the call path's policy check, so the same deployed alias grant decides it and an llm node alike.
---

## Q-002: Task 1.1 (red) left a clause of C-eeff9479 unasserted: the lint's request for `a` is compared with `invokeLlmRequest` for the same inputs

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 1.1
- **Kind:** ambiguous
- **Asked:** 2026-12-16T16:34Z by claude-sonnet, run r-20261216T1619Z-ad42, task 1.1
- **Criteria:** C-eeff9479 (authoring-llm › Each round reports capabilities and a lint of the deployed policy › The lint builds the run's request)

### Context
The red step of task 1.1 did not assert this clause of C-eeff9479, and listed it in `unasserted`:

> the lint's request for `a` is compared with `invokeLlmRequest` for the same inputs

Its reason: The same gap: no engine or request builder is reachable from the rig. The test asserts the LINT_LLM_DENIED findings, their messages and the `errors` outcome, but not the deep-equality of the two requests.

The step was not kept. Answer with what the clause means for this task: the value or behaviour the code must have, or that it stays unasserted. The next step of the task reads the answer, and the judge checks the code against it.

### Answer
<!-- write below this line -->
The clause names a behaviour of the code, and its deep-equality half stays unasserted in the test of task 1.1; the judge checks it against the code. The behaviour is design decision 6: the lint inputs in src/api/author-lint.ts fill invokable by giving policy.check, for every llm node that resolves to an alias, the request returned by invokeLlmRequest imported from src/llm/index.ts, never a hand-built PolicyRequest. The inputs are ctx the tenant context, principal the human's own PrincipalEntity, flow the target flow's id and ownerTeam, nodeId the node's id (a for node a), nodeKind the node's kind (llm.extract), providerId, region and modelAlias from the pinned profile that resolveProfile returned for the node's effective profile ref, modelProfile the effective profile ref's key, taint an empty array and egress null; the returned object is passed to policy.check unchanged. Because invokeLlmRequest omits the egress member when it is null and the run's call path in prepareCall builds its request with the same function, the lint's request for a and invokeLlmRequest called with those same inputs are deep-equal, and they differ from the run's own request only in egress. The test cannot observe the request itself: the engine's check records no decision row, the AuthorRig interface exposes no engine or request hook, and a red test may import only names of the unit's Interfaces, which do not include a builder in author-lint.ts. So the test asserts the observable consequence of the clause, as it already does: under the deployed forbid on invoke_llm where context.region equals eu, lint holds LINT_LLM_DENIED at /nodes/a and /nodes/b with the message of the scenario and the round is errors, which holds only when the lint's request carries the pin's region in its context as a run's request does. No production change beyond decision 6 follows, and the red step records the deep-equality as unasserted with this reason.

---

## Q-003: src/api/author-routes.db.test.ts:394: round 2 is posted to a request that round 1 already converged

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 1.1
- **Kind:** technical
- **Asked:** 2026-12-16T17:32Z by claude-sonnet, run r-20261216T1640Z-8187, task 1.1

### Context
Test C-14c35e57 sends a reply equal to the human version (HUMAN). Round 1 has no validator error and no lint finding, so it is `clean`, the request is `converged`, and `draft.state` is `validated` (line 380 passes). Line 394 then posts `next(rig, "alice", r1.requestId, "k2")` and expects 201. The spec says a post to a `converged` request is 422 `request_ended` (R4, test C-37050fe0, which passes). The two tests contradict each other.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/api/author-routes.db.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-author-rounds`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/api/author-routes.db.test.ts`: line 394, replace `view(await next(rig, "alice", r1.requestId, "k2"))` with `view(await first(rig, "alice", D1, "k2"))`, so the published-version case runs on a new request
2. Edit `src/api/author-routes.db.test.ts`: make the first reply an erroring draft so round 1 stays open, then keep the `next` call

### Clarifier suggestion
Edit `src/api/author-routes.db.test.ts`: line 394, replace `view(await next(rig, "alice", r1.requestId, "k2"))` with `view(await first(rig, "alice", D1, "k2"))`, so the published-version case runs on a new request

### Answer
<!-- write below this line -->
---

## Q-004: src/api/author-routes.db.test.ts:484-485: a deployed forbid is named in the denial reasons, the test expects `[]`

- **Status:** answered
- **Escalated by:** the delegate: delegate answer limit of task 1.1 reached (3)
- **Blocking tasks:** 1.1
- **Kind:** technical
- **Asked:** 2026-12-16T17:32Z by claude-sonnet, run r-20261216T1640Z-8187, task 1.1

### Context
Test C-feb24a8f deploys `forbid (principal, action == Action::"invoke_llm", resource);` and then asserts `["deny", []]` for the author call's decision row and for the node check. Cedar's `diagnostics.reason` lists the forbid policy that denied (`src/pdp/check.ts:49`). A tenant policy also needs an `@id` (`src/pdp/load.ts:164`), so the actual reasons are `["rig-policy-1"]`. Reasons `[]` only occur when no permit matches and no forbid fires, as in R7's revoke-and-redeploy. The test never revokes the alias grant.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/api/author-routes.db.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-author-rounds`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/api/author-routes.db.test.ts`: lines 484-485, assert only the decision, `assert.equal((await authorDecision())[0], "deny")` and `assert.equal((await nodeCheck())[0], "deny")`
2. Edit `src/api/author-routes.db.test.ts`: assert the forbid's id in both reasons, `["deny", ["rig-policy-1"]]`

### Clarifier suggestion
Edit `src/api/author-routes.db.test.ts`: lines 484-485, assert only the decision, `assert.equal((await authorDecision())[0], "deny")` and `assert.equal((await nodeCheck())[0], "deny")`

### Answer
<!-- write below this line -->
Edit `src/api/author-routes.db.test.ts` (this answer unfreezes it). Spec C-feb24a8f and test-plan row R7 revoke the alias grant and redeploy; the test deploys a forbid instead, and a forbid is named in the reasons. Follow the row, and keep both `["deny", []]` assertions:
1. Replace the `rig.deploy(...)` line that deploys the forbid with a revoke of the default grant: take its id from the allow (`const grantId = (allowed[1] as string[])[0]`, the one reason), then `await withTenantTx(rig.db.appPool, rig.a, (tx) => revokeAliasGrantTx(tx, rig.a, grantId, { kind: "user", id: rig.users.carol }, { clock: systemClock }))`. Import `revokeAliasGrantTx` from `../llm/alias-grants.ts` (the module the test already imports `aliasGrantSources` from) and `systemClock` from `../core/index.ts`.
2. Then `await rig.deploy()` (no text) and `await rt.reload(rig.a.tenantId)`, as now.
3. Keep the second post and both `assert.deepEqual(..., ["deny", []])` unchanged: with the grant revoked and redeployed no permit matches and no forbid fires, so the reasons are empty, as in src/llm/alias-grants-policy.db.test.ts P4.
Do not reduce the assertions to the decision alone, and do not assert a forbid id: the row is a revoke.
---

## Q-005: src/api/author-routes.db.test.ts:659: the region forbid also denies the author's own call

- **Status:** accepted
- **Escalated by:** the delegate: delegate answer limit of task 1.1 reached (3)
- **Blocking tasks:** 1.1
- **Kind:** technical
- **Asked:** 2026-12-16T17:32Z by claude-sonnet, run r-20261216T1640Z-8187, task 1.1

### Context
Test C-eeff9479 deploys `forbid (principal, action == Action::"invoke_llm", resource) when { context.region == "eu" };` and expects round 1 to run the model call and report `LINT_LLM_DENIED` at /nodes/a and /nodes/b. The author alias `haiku-fast` and the nodes' profile `default@production` resolve to the same provider, and that provider is in region eu. The author call is an `invoke_llm` check through `prepareCall` and carries the same `region`, so the forbid denies the call itself. The round ends `denied` with no draft and no lint, and the test sees `[]`. Nothing in the spec makes the author call's region differ from the nodes'.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/api/author-routes.db.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-author-rounds`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/api/author-routes.db.test.ts`: line 659, narrow the forbid to node requests: `when { context.region == "eu" && context.args has "model_profile" }`. The author call has `modelProfile` null, so it carries no `model_profile` and is allowed
2. Edit `src/api/author-routes.db.test.ts`: the rig registers the provider in a second region for the author alias, which is only possible if the author alias is not `haiku-fast`

### Clarifier suggestion
Edit `src/api/author-routes.db.test.ts`: line 659, narrow the forbid to node requests: `when { context.region == "eu" && context.args has "model_profile" }`. The author call has `modelProfile` null, so it carries no `model_profile` and is allowed

### Answer
<!-- write below this line -->

---

## Q-006: src/api/author-report.db.test.ts:166: hidden system cannot exclude default@production

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 1.2
- **Kind:** technical
- **Asked:** 2026-12-20T21:44Z by claude-sonnet, run r-20261220T1957Z-8805, task 1.2

### Context
The test asserts the second system (after the read_registry/read_context forbid) does not include "default@production". The static AUTHOR_GUIDE (src/assist/guide.ts:49, in every system prompt, pinned equal to a docs file by guide.test.ts) always contains "default@production" in its prose. The spec only requires `none` under Blocks, Model profiles and Context sources. The `none` assertions at lines 163-165 and the resource://policies/ap-limits exclusion at line 167 pass.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/api/author-report.db.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-author-rounds`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/api/author-report.db.test.ts`: delete line 166 (`assert.ok(!hidden.includes("default@production"));`), or replace it with an assertion on the `## Model profiles\nnone` section only

### Clarifier suggestion
Edit `src/api/author-report.db.test.ts`: delete line 166 (`assert.ok(!hidden.includes("default@production"));`), or replace it with an assertion on the `## Model profiles\nnone` section only

### Answer
<!-- write below this line -->
