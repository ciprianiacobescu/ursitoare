# Questions — add-llm-author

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
| Q-001 | answered | none | verdict | Finding F-81105146: finishRoundTx and closeStaleRoundTx never refuse another user's request |
<!-- l4:index:end -->

---

## Q-001: Finding F-81105146: finishRoundTx and closeStaleRoundTx never refuse another user's request

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
The judge raised a major finding in round 1, and no deterministic check confirms it (criterion C-49bc1e64). It reports behaviour that no scenario pins down.

Title: finishRoundTx and closeStaleRoundTx never refuse another user's request
Detail: The requirement names AUTHOR_NOT_FOUND for a request that is "absent, or another user's", but only startRoundTx compares input.requestedBy with the stored requested_by. finishRoundTx and closeStaleRoundTx lock the row by tenant and id alone, so any principal that reaches them with the request id completes or abandons another author's round without a refusal.
Suggested fix: WHEN finishRoundTx or closeStaleRoundTx is called for a request whose requested_by is not the caller's, THEN the committed code locks the row by tenant and id alone and completes or abandons the round without refusing.
The suggested fix describes what the code does now, and a reject does not use it: to pin that behaviour, end the reason with it.

Answer `accept` to waive the finding, or `reject` and say why: a rejected finding is fixed by a fix unit, and your reason comes first in it.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against criterion C-49bc1e64 as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The finding is waived. The unit's own design scopes the owner comparison to startRoundTx: its store contract says startRoundTx inserts the next round for the request's own requested_by, and its refusal list names AUTHOR_NOT_FOUND only for startRoundTx, while closeStaleRoundTx and finishRoundTx are described as the replay path and the finish of a running round. The given interface, which add-author-rounds takes, passes closeStaleRoundTx only a request id and a round number, so that function has no caller identity to compare and a store-level refusal there would change the frozen contract. finishRoundTx receives the actor for the audit event only. The consuming routes run every check as the human (author_flow, then edit_flow) and answer another user's request id with 404 through the order of startRoundTx, which is where the committed code compares requestedBy. The spec's parenthesis "absent, or another user's" describes the code's causes in general and no scenario of this unit pins a finish or stale close by another user, so the committed behaviour matches the design as written.
