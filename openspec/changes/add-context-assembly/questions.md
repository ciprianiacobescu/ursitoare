# Questions — add-context-assembly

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
| Q-001 | answered | 6.1 | technical | src/runtimes/context/crash.test.ts:260 test C-280f29fc depends on state moved by the first test |
<!-- l4:index:end -->

---

## Q-001: src/runtimes/context/crash.test.ts:260 test C-280f29fc depends on state moved by the first test

- **Status:** answered
- **Escalated by:** the delegate (claude-fable-5-1 via claude-code): The defect is real: both tests share one cluster started at module level (crash.test.ts:109) and the same tenant; test 1 adds version 2 of URI_LIMITS (lines 220-228) and nothing resets the database, while readContextFacts (context-store.ts:614) returns the newest version, so test 2's re-run of the step after the kill would render version 2, contradicting its line 307 assertion and spec row A16 ("the heads unmoved", same system as A15). Run alone, test 2 has no facts and the child never reaches after:ex:context. But the clarifier suggestion cannot be accepted as written: distinct uris (ap-limits2) contradict CTX_TWO, whose entries are fixed to URI_LIMITS and URI_REGION (rig.ts:84-85) and design decision 9, and dropping addContextVersionTx from test 1 contradicts spec row A15, which requires version 2 while dead and no AP-LIMIT-9000 in the system text. The correct fix (register facts once before both tests and run the A16 test before the A15 one, or give A16 a dedicated cluster) is a cha … [cut at 1000 of 1084 characters]
- **Blocking tasks:** 6.1
- **Kind:** technical
- **Asked:** 2026-12-16T03:29Z by claude-sonnet, run r-20261216T0057Z-c4de, task 6.1

### Context
Test 2 registers no facts and runs on the same crash cluster and tenant as test 1. Test 1 adds version 2 of URI_LIMITS (AP-LIMIT-9000) while the engine is dead. After test 1, the head read in test 2 is version 2, but test 2 asserts '[resource://policies/ap-limits@1]\nAP-LIMIT-7500' (line 307). Spec row A16 says 'the heads unmoved'. Run alone, test 2 fails earlier, because the sources are unknown and the child never dies. Inferred, not observed: I couldn't print the actual system text.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/runtimes/context/crash.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-context-assembly`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/runtimes/context/crash.test.ts`: in the second test, register its own facts under distinct uris (for example ap-limits2 and ap-region2), or move registerFacts into test setup that runs once before both tests and drop the addContextVersionTx from test 1 in favour of a source only test 1 uses. Then assert the matching uris.

### Clarifier suggestion
Edit `src/runtimes/context/crash.test.ts`: in the second test, register its own facts under distinct uris (for example ap-limits2 and ap-region2), or move registerFacts into test setup that runs once before both tests and drop the addContextVersionTx from test 1 in favour of a source only test 1 uses. Then assert the matching uris.

### Answer
<!-- write below this line -->
Edit `src/runtimes/context/crash.test.ts` (this answer unfreezes it; no other frozen file). Both tests share one crash cluster and one tenant, and CTX_TWO fixes the two uris, so register the facts once and run the test that moves a head last:
1. Register URI_LIMITS and URI_REGION once, in a `before` hook from node:test placed after `startCrashCluster`, and keep the limits source id in a module-level variable. Remove the `registerFacts` call from the A15 test body; A15 uses that id for `addContextVersionTx`.
2. Declare `C-280f29fc` (row A16) before `C-0b195e80` (row A15). A16 then runs with both heads at version 1 ("the heads unmoved"), and A15 registers version 2 of URI_LIMITS while its engine is dead, as its row says.
3. Keep both test names and every assertion unchanged. Add a one-line comment that A15 must stay last because it moves the head of URI_LIMITS.
Do not register other uris and do not drop `addContextVersionTx` from A15: CTX_TWO (rig.ts) and spec rows A15 and A16 fix both.
