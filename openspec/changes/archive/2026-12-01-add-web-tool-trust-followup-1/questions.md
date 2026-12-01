# Questions — add-web-tool-trust-followup-1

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
| Q-001 | answered | none | verdict | Criterion C-9d536467 (web-tools › Trust table controls shrink until their values cannot be read — feedback FB-001 › Trust table controls shrink until their values cannot be read): accept as satisfied? |
<!-- l4:index:end -->

---

## Q-001: Criterion C-9d536467 (web-tools › Trust table controls shrink until their values cannot be read — feedback FB-001 › Trust table controls shrink until their values cannot be read): accept as satisfied?

- **Status:** answered
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-9d536467 (web-tools › Trust table controls shrink until their values cannot be read — feedback FB-001 › Trust table controls shrink until their values cannot be read)

### Context
Criterion C-9d536467 (web-tools › Trust table controls shrink until their values cannot be read — feedback FB-001 › Trust table controls shrink until their values cannot be read) is needs human after round 1.

Scenario:
\- **WHEN** the Register page's operations table is shown at 1366x860, or the operations table or the Tool settings table is shown at 390x844
\- **THEN** every Effect select, Data class select and Tool name input in that table is at least 128 px wide, so its chosen value (Not set, public, private, Proposed, Skip, a tool name) reads in full; the table may scroll sideways inside its own box, and the page itself still has no horizontal scroll

Why: uncovered: the tests that trace it are inadequate or did not pass
Judge: pass
Tracing tests: web.src.tools.trust-table-widths.test.ts::C-9d536467 trust table controls keep a readable minimum width (passed, red_assertion, inadequate)
Ignored tests: test_m8_tool_trust_widths::test_register_operation_controls_keep_a_readable_minimum_width[chromium] (no proof that it discriminates (no red, audit or generated record)); test_m8_tool_trust_widths::test_tool_settings_controls_keep_a_readable_minimum_width[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion holds as written. I checked it in a real browser on the fake e2e stack at the unit head 95383247. Both browser tests in e2e/test_m8_tool_trust_widths.py pass at the head. With only the four min-w-32 classes removed (RegisterPage.tsx, ReviewSections.tsx, TrustControls.tsx) and the web app rebuilt, both fail: the Register Effect select measures 88.8 px at 1366x860, and the Tool settings Tool name input measures 41.8 px at 390x844, each below 128 px. So the browser tests discriminate the fix even though no red record was kept. Screenshots at the head show the Effect and Data class selects reading Skip and Not set in full at 1366x860. At 390x844 the Operations and Tool settings tables scroll sideways inside their own box, the page has no horizontal scroll (assert_layout passes), and each control is at least 128 px wide, as the scenario allows.
