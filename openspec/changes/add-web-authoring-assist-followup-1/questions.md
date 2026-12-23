# Questions — add-web-authoring-assist-followup-1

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
| Q-001 | answered | none | verdict | Criterion C-e7dfdd48 (web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey runs on the stack profile against the real broker, vault and proxy): accept as |
| Q-002 | answered | none | verdict | Hold H-df5d62b3: UI criterion C-49bdf4a3 has no end-to-end test; see the generated UI tests table |
| Q-003 | answered | none | verdict | Hold H-578a33e5: UI criterion C-e7dfdd48 has no end-to-end test; see the generated UI tests table |
<!-- l4:index:end -->

---

## Q-001: Criterion C-e7dfdd48 (web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey runs on the stack profile against the real broker, vault and proxy): accept as

- **Status:** answered
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-e7dfdd48 (web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey runs on the stack profile against the real broker, vault and proxy)

### Context
Criterion C-e7dfdd48 (web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey runs on the stack profile against the real broker, vault and proxy) is needs human after round 1.

Scenario:
\- **WHEN** the delegate's stack run runs `e2e/test_m10_assist.py` on the stack profile, where `ensure_models(page, e2e_profile, key)` creates the provider, key, alias, `default@production` and the alias grant through the pages and the author's and the dry run's calls travel through the real broker, vault and proxy to `llm.fake.test`
\- **THEN** steps 1 to 8 pass as on the fake profile, each author round finishes within the gateway's 45 s header and 150 s stream budgets, no page, screenshot name or printed line holds a provider key, and the last statement prints `m10-assist: ok`; **STACK-ONLY:** the proof is the delegate's run (test-plan.md § STACK-ONLY)

Why: uncovered: no adequate discriminating test traces it
Judge: insufficient_evidence
Tracing tests: none
Ignored tests: none

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept: stack run 20 on this unit's head 8e8226e9e, 2026-12-23 10:37 to 10:42 UTC, ran e2e/test_m10_assist.py on the stack profile through the real broker, vault and proxy: it passed and printed m10-assist: ok. The whole browser suite passed (197 passed, 0 failed), contracts 24 rows with 0 not ok, no restart and no OOM kill.
---

## Q-002: Hold H-df5d62b3: UI criterion C-49bdf4a3 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-49bdf4a3 has no end-to-end test; see the generated UI tests table

Step 5 for C-49bdf4a3: fails_at_head after 2 attempt(s); the test fails at the head: test_l4_c_49bdf4a3::test_short_description_is_fully_shown[chromium-size0], test_l4_c_49bdf4a3::test_short_description_is_fully_shown[chromium-size1].
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_49bdf4a3::test_short_description_is_fully_shown[chromium-size0]:
      >       expect(box).to_be_visible() (same for 2 tests)
      E       AssertionError: Locator expected to be visible (same for 2 tests)
      E       Actual value: None (same for 2 tests)
      E       Error: element(s) not found (same for 2 tests)
      E       Call log: (same for 2 tests)
      E         - Expect "to_be_visible" get_by_label("Flow description").first with timeout 5000ms (same for 2 tests)
      E         - waiting for get_by_label("Flow description").first (same for 2 tests)
      e2e/test_l4_c_49bdf4a3.py:46: AssertionError (same for 2 tests)
    test_l4_c_49bdf4a3::test_short_description_is_fully_shown[chromium-size1]:

Harness note: the last test step 5 wrote, e2e/test_l4_c_49bdf4a3.py (step 5 ended fails_at_head; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import os
       2  import re
       3
       4  import pytest
       5  from playwright.sync_api import Page, expect
       6
       7  from conftest import login
       8
       9  BASE = os.environ["L4_E2E_BASE_URL"]
      10  TEXT = (
      11      "Check each accounts payable invoice against the vendor limit, ask a manager to approve "
      12      "anything above it, and record the decision in the ledger before paying the vendor today."
      13  )[:200]
      14
      15
      16  def open_description_box(page: Page):
      17      box = page.get_by_label("Flow description").first
      18      if box.count() == 0:
      19          page.goto(BASE + "/flows")
      20          links = page.get_by_role("link")
      21          for name in ("ap-limit-check",):
      22              target = page.get_by_role("link", name=re.compile(name))
      23              if target.count():
      24                  target.first.click()
      25                  break
      26          box = page.get_by_label("Flow description").first
      27      if box.count() == 0:
      28          for pattern in (r"describe", r"assist", r"draft"):
      29              trigger = page.get_by_role("button", name=re.compile(pattern, re.I))
      30              if trigger.count():
      31                  trigger.first.click()
      32                  if page.get_by_label("Flow description").count():
      33                      break
      34          box = page.get_by_label("Flow description").first
      35      return box
      36
      37
      38  @pytest.mark.l4("C-49bdf4a3")
      39  @pytest.mark.parametrize("size", [(1366, 800), (390, 800)])
      40  def test_short_description_is_fully_shown(page: Page, users, size):
      41      page.set_viewport_size({"width": size[0], "height": size[1]})
      42      user = users.get("alice") or next(iter(users.values()))
      43      login(page, user)
      44      box = open_description_box(page)
      45      expect(box).to_be_visible()
      46      empty_height = box.evaluate("e => e.clientHeight")
      47      box.fill(TEXT)
      48      metrics = box.evaluate("e => ({s: e.scrollHeight, c: e.clientHeight})")
      49      assert metrics["s"] <= metrics["c"], metrics
      50      assert metrics["c"] >= empty_height
      51      box.fill("")
      52      assert box.evaluate("e => e.clientHeight") <= empty_height + 2

### Answer
<!-- write below this line -->
accept: the generated test is wrong, not the code. It looked for a box labelled Flow description, which is the form's label; the text box is named Describe the flow, so it never reached the box. The unit's own browser test for C-49bdf4a3 measures the box empty, filled and cleared at 1366 px and 390 px and passed in the e2e gate and in stack run 20. The screenshots at both widths show the whole description.
---

## Q-003: Hold H-578a33e5: UI criterion C-e7dfdd48 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-e7dfdd48 has no end-to-end test; see the generated UI tests table

Step 5 for C-e7dfdd48: not_testable after 1 attempt(s); STACK-ONLY: proof is the delegate's run of e2e/test_m10_assist.py against the real broker, vault and proxy; it can't be checked by a standalone browser test..
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Answer
<!-- write below this line -->
accept: this journey is stack-only, and stack run 20 on this unit's head proves it (m10-assist: ok, see Q-001).
