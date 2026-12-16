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
