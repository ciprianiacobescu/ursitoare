# Questions — add-llm-decide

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
| Q-001 | accepted | 1.1 | technical | src/authoring/validate/l1-llm-tuning.test.ts:67 contradicts L2_DECIDE_ABSTAIN_UNKNOWN |
| Q-002 | answered | none | verdict | Criterion C-9dec3a38 (taint › Produced taint follows one per-kind rule for the validator and the runtime › The frozen taint tests stay green unchanged): accept as satisfied? |
| Q-003 | answered | none | verdict | Finding F-7eff91d1: the frozen test file src/authoring/taint/analyze.test.ts was edited although the criterion keeps it unchanged |
<!-- l4:index:end -->

---

## Q-001: src/authoring/validate/l1-llm-tuning.test.ts:67 contradicts L2_DECIDE_ABSTAIN_UNKNOWN

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 1.1
- **Kind:** technical
- **Asked:** 2026-12-10T00:37Z by claude-sonnet, run r-20261209T2348Z-ccd1, task 1.1

### Context
Row L7 expects no errors for rf-1-core's classify patched with abstain_outcome "x". The classify node's outcomes do not include "x", so the node-llm requirement gives one L2_DECIDE_ABSTAIN_UNKNOWN error. This test is not in design.md's frozen-test edit list.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/authoring/validate/l1-llm-tuning.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-llm-decide`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/authoring/validate/l1-llm-tuning.test.ts`: in row L7 replace abstain_outcome "x" with an actual outcome of classify (for example the first outcome of rf-1-core's classify node)

### Clarifier suggestion
Edit `src/authoring/validate/l1-llm-tuning.test.ts`: in row L7 replace abstain_outcome "x" with an actual outcome of classify (for example the first outcome of rf-1-core's classify node)

### Answer
<!-- write below this line -->

---

## Q-002: Criterion C-9dec3a38 (taint › Produced taint follows one per-kind rule for the validator and the runtime › The frozen taint tests stay green unchanged): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-9dec3a38 (taint › Produced taint follows one per-kind rule for the validator and the runtime › The frozen taint tests stay green unchanged)

### Context
Criterion C-9dec3a38 (taint › Produced taint follows one per-kind rule for the validator and the runtime › The frozen taint tests stay green unchanged) is needs human after round 1.

Scenario:
\- **WHEN** the 16 tests listed in `FROZEN_TAINT_TESTS` of `src/authoring/taint/runtime.test.ts` (the seven files `src/authoring/taint/{analyze,capabilities,closed,hooks,labels,sources,surface}.test.ts`) run on the implemented change
\- **THEN** all 16 pass; `analyze.test.ts`, `capabilities.test.ts`, `closed.test.ts`, `labels.test.ts` and `surface.test.ts` are not edited by this change, and the edits to `sources.test.ts` (C-9543ab61 and C-6b3829ee) and `hooks.test.ts` (C-218f2fa6) are the rows `design.md` § Frozen tests lists

Why: uncovered: no adequate discriminating test traces it
Judge: fail
Tracing tests: none
Ignored tests: src.authoring.taint.runtime.test.ts::C-9dec3a38 the frozen taint tests are present and unchanged (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion holds in substance and its one unmet clause is a drafting error of the specification. The 16 frozen titles are present and the frozen tests passed in the latest report. The edits to sources.test.ts and hooks.test.ts are exactly the rows design.md § Frozen tests lists (dec output extracted and untrusted with fields outcome extracted, edges o and p extracted and r extracted and untrusted, context b and d extracted and untrusted and c extracted; hook node c output extracted and untrusted with fields outcome extracted). The clause that analyze.test.ts is not edited cannot be met together with the sibling scenario RF-1 labels and edges of the same spec, which requires classify fields { outcome: ["extracted"] }, and with the production rule in analyze.ts that gives a decide outcome EXTRACTED: the frozen assertion of an empty outcome would fail. design.md § Frozen tests and tasks.md 4.1 both name the analyze.test.ts line 170 edit, and a new test with the C-feb77bd3 id was added beside it as AGENTS.md requires for an in-place frozen edit. The criterion is accepted with that clause waived.
---

## Q-003: Finding F-7eff91d1: the frozen test file src/authoring/taint/analyze.test.ts was edited although the criterion keeps it unchanged

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
The judge raised a major finding in round 1, and no deterministic check confirms it (criterion C-9dec3a38).

Title: the frozen test file src/authoring/taint/analyze.test.ts was edited although the criterion keeps it unchanged
Detail: C-9dec3a38 requires that analyze.test.ts, capabilities.test.ts, closed.test.ts, labels.test.ts and surface.test.ts are not edited by this change, with edits limited to the sources.test.ts (C-9543ab61, C-6b3829ee) and hooks.test.ts (C-218f2fa6) rows that design.md § Frozen tests names. The diff changes the C-feb77bd3 assertion in analyze.test.ts (classify fields { outcome: [] } becomes { outcome: ["extracted"] }) and adds a second test 'RF-1 labels and edges with the extracted outcome' in that file. design.md § Frozen tests and tasks.md 4.1 both name this edit, so the implementation follows the design while the specification forbids it; nothing in the gate catches it, since the test named ...

Answer `accept` to waive the finding, or `reject` and say why: a rejected finding is fixed by a fix unit, and your reason comes first in it.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against criterion C-9dec3a38 as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The finding is waived. The edit of analyze.test.ts is required by the specification itself: the scenario RF-1 labels and edges in the same taint spec requires classify fields { outcome: ["extracted"] }, the production rule in analyze.ts gives a decide outcome EXTRACTED, and the frozen test asserting an empty outcome could not pass unchanged. design.md § Frozen tests and tasks.md 4.1 both name the line 170 edit, and the new test C-feb77bd3 RF-1 labels and edges with the extracted outcome was added beside it as the project rules require for an in-place frozen edit. The clause of C-9dec3a38 that lists analyze.test.ts among the unedited files contradicts the sibling criterion and the design, so reverting the edit would break C-feb77bd3; no fix can satisfy both.
