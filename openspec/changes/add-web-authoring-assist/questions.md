# Questions — add-web-authoring-assist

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
| Q-001 | accepted | 3.1 | technical | e2e/test_m10_assist_panel.py:242-243 version detail routes use an unencoded hash |
<!-- l4:index:end -->

---

## Q-001: e2e/test_m10_assist_panel.py:242-243 version detail routes use an unencoded hash

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 3.1
- **Kind:** technical
- **Asked:** 2026-12-22T16:31Z by hy4, run r-20261222T1518Z-89d8, task 3.1

### Context
loadVersion (web/src/flows/versions.ts:187) requests `/flows/${flowId}/versions/${encodeURIComponent(hash)}`, so the URL carries `sha256%3A...`. Playwright's urlMatches tests route regexes against the raw request.url(), which is why the other e2e tests encode the colon (e.g. test_m6b_workspace.py:12 `HASH_PATH = HASH.replace(":", "%3A")`). The frozen test's `answer(page, f"flows/{FLOW_ID}/versions/{H1}", ...)` and `{H2}` use literal `sha256:`, so those routes never intercept the detail reads; all four mocked panel tests fail on `hits["v1"]`/`hits["v2"]` and the editor status. The spec requires reading the saved draft through loadVersion, and web/src/flows/versions.test.ts::C-94bf935b requires the encoded hash path.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `e2e/test_m10_assist_panel.py`, `web/src/flows/versions.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-web-authoring-assist`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `e2e/test_m10_assist_panel.py`: on lines 242 and 243 replace `{H1}` with `{H1.replace(':', '%3A')}` and `{H2}` with `{H2.replace(':', '%3A')}` in the two `answer(page, f"flows/{FLOW_ID}/versions/...", ...)` calls, unfreezing only that file for this task.
2. Change production code to request version details with an unencoded colon (contradicts C-94bf935b and the loadVersion interface, so not recommended).

### Clarifier suggestion
Edit `e2e/test_m10_assist_panel.py`: on lines 242 and 243 replace `{H1}` with `{H1.replace(':', '%3A')}` and `{H2}` with `{H2.replace(':', '%3A')}` in the two `answer(page, f"flows/{FLOW_ID}/versions/...", ...)` calls, unfreezing only that file for this task.

### Answer
<!-- write below this line -->
