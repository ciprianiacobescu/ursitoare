# Questions — add-web-llm-mocks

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
| Q-001 | answered | none | verdict | Criterion C-80295288 (web-runs › The panels show the form and the rows in a browser › The Test run panel shows LLM answer rows, their starting answers and the posted mocks): accept as satisfied? |
| Q-002 | answered | none | verdict | Criterion C-18241dca (web-runs › The panels show the form and the rows in a browser › The panel with LLM rows fits the screen and is accessible): accept as satisfied? |
| Q-003 | answered | none | verdict | Criterion C-4bbb1b4a (web-runs › The panels show the form and the rows in a browser › A document read after the panel opens is seeded once): accept as satisfied? |
| Q-004 | answered | none | verdict | Hold H-85c09dee: UI criterion C-80295288 has no end-to-end test; see the generated UI tests table |
| Q-005 | answered | none | verdict | Hold H-5df0df60: UI criterion C-05503a05 has no end-to-end test; see the generated UI tests table |
| Q-006 | answered | none | verdict | Hold H-3ed2ba31: UI criterion C-18241dca has no end-to-end test; see the generated UI tests table |
| Q-007 | answered | none | verdict | Hold H-efc46f3d: UI criterion C-4bbb1b4a has no end-to-end test; see the generated UI tests table |
<!-- l4:index:end -->

---

## Q-001: Criterion C-80295288 (web-runs › The panels show the form and the rows in a browser › The Test run panel shows LLM answer rows, their starting answers and the posted mocks): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 2, verifier
- **Criteria:** C-80295288 (web-runs › The panels show the form and the rows in a browser › The Test run panel shows LLM answer rows, their starting answers and the posted mocks)

### Context
Criterion C-80295288 (web-runs › The panels show the form and the rows in a browser › The Test run panel shows LLM answer rows, their starting answers and the posted mocks) is needs human after round 2.

Scenario:
\- **WHEN** `test_llm_nodes_get_answer_rows_in_the_test_run_panel_only` of test-plan-browser.md runs
\- **THEN** the Test run panel lists the rows `Answers for fetch_invoice`, `extract`, `lookup_vendor`, `classify`, `notify_rejection`, `pay` in that order and the Dry run panel the four block rows; "Mocks (JSON)" starts as S1 and "Fakes (JSON)" as `{}`; "Output 1 for extract" holds `{}` and "Output 1 for classify" the indented decide answer; after the extract answer is typed and `inv-1` entered, the one POST is `{ input: { invoice_id: "inv-1" }, mocks: { extract: [{ output: { vendor_name: "Acme", amount: 120.5, currency: "USD" } }], classify: [{ output: { outcome: "auto_approve", rationale: "ok" } }] } }`

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test_m9_llm_mocks::test_llm_nodes_get_answer_rows_in_the_test_run_panel_only[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion is satisfied as it stands. The unit's own browser test test_llm_nodes_get_answer_rows_in_the_test_run_panel_only in e2e/test_m9_llm_mocks.py asserts every part of the scenario: the six Test run rows in order, the four Dry run rows, Mocks (JSON) starting as S1 and Fakes (JSON) as {}, the extract and classify output values, and the single POST body with the typed extract answer beside the classify seed. The code it exercises does what the scenario says: TestRunPanel builds its rows with the llm option and seeds the text, DryRunPanel builds block rows only and starts its text at {}, and the Node tests in mock-rows-llm.test.ts pin the six-node order for RF1 and the S1 seed. The verifier's generated test failed only because it navigated through links that the application does not have.
---

## Q-002: Criterion C-18241dca (web-runs › The panels show the form and the rows in a browser › The panel with LLM rows fits the screen and is accessible): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 2, verifier
- **Criteria:** C-18241dca (web-runs › The panels show the form and the rows in a browser › The panel with LLM rows fits the screen and is accessible)

### Context
Criterion C-18241dca (web-runs › The panels show the form and the rows in a browser › The panel with LLM rows fits the screen and is accessible) is needs human after round 2.

Scenario:
\- **WHEN** `test_the_panel_with_llm_rows_fits_the_screen` of test-plan-browser.md runs at 1366 by 860 and then at 390 by 844 with the `extract` and `classify` rows open
\- **THEN** each of the two answer boxes lies inside the Test run region within 1 px at both sizes, `assert_layout` passes at both sizes (banner at most 72 px, no sideways scroll) and `assert_accessible` finds no serious or critical result

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test_m9_llm_mocks::test_the_panel_with_llm_rows_fits_the_screen[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion is satisfied as it stands. The unit's browser test test_the_panel_with_llm_rows_fits_the_screen in e2e/test_m9_llm_mocks.py opens the extract and classify rows and asserts, at 1366 by 860 and at 390 by 844, that each answer box lies inside the Test run region within 1 px, that assert_layout passes with a 72 px banner cap and that assert_accessible passes. The LLM rows render through the unchanged MockRows component with exactly the markup the block rows use, and that markup is already pinned at 390 px with rows open by the frozen m6b run-inputs test (no sideways scroll, accessible), while the banner height at 390 px is pinned by the m8 widths test on the same shell. Nothing this unit adds is rendered in this scenario except the text of the answers.
---

## Q-003: Criterion C-4bbb1b4a (web-runs › The panels show the form and the rows in a browser › A document read after the panel opens is seeded once): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 2, verifier
- **Criteria:** C-4bbb1b4a (web-runs › The panels show the form and the rows in a browser › A document read after the panel opens is seeded once)

### Context
Criterion C-4bbb1b4a (web-runs › The panels show the form and the rows in a browser › A document read after the panel opens is seeded once) is needs human after round 2.

Scenario:
\- **WHEN** `test_a_document_read_after_the_panel_opens_is_seeded_once` of test-plan-browser.md runs (the first version read answers `canonical` `null`, so the panel reads the document itself; the next reads answer `RF1`)
\- **THEN** once the document arrives the six rows appear and "Mocks (JSON)" is S1; after the extract answer is typed it holds the text of that answer beside the `classify` seed, and after "Validate" (the panel reads the document again) the rows are back and the typed text is unchanged

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test_m9_llm_mocks::test_a_document_read_after_the_panel_opens_is_seeded_once[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion is satisfied as it stands. The unit's browser test test_a_document_read_after_the_panel_opens_is_seeded_once in e2e/test_m9_llm_mocks.py serves canonical null on the first read and RF1 afterwards, then asserts the six rows appear with Mocks (JSON) equal to S1, that typing the extract answer puts that answer beside the classify seed, and that after Validate the rows are back and the typed text is unchanged. The code matches: when the nodes arrive after none, TestRunPanel seeds the text through seedMockText, which returns any text that is not exactly {} unchanged, and on a later arrival with nodes already present it keeps the text and rebuilds the rows from it.
---

## Q-004: Hold H-85c09dee: UI criterion C-80295288 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 2, verifier

### Context
After round 2 the verifier cannot decide on its own: UI criterion C-80295288 has no end-to-end test; see the generated UI tests table

Step 5 for C-80295288: fails_at_head after 2 attempt(s); the test fails at the head: test_l4_c_80295288::test_llm_nodes_get_answer_rows_in_the_test_run_panel_only[chromium].
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_80295288::test_llm_nodes_get_answer_rows_in_the_test_run_panel_only[chromium]:
      >       page.get_by_role("link", name=re.compile("invoice", re.I)).first.click()
      E           playwright._impl._errors.TimeoutError: Locator.click: Timeout 30000ms exceeded.
      E           Call log:
      E             - waiting for get_by_role("link", name=re.compile(r"invoice", re.IGNORECASE)).first
      e2e/test_l4_c_80295288.py:43:
      e2e/.venv/lib/python3.12/site-packages/playwright/_impl/_connection.py:632: TimeoutError

Harness note: the last test step 5 wrote, e2e/test_l4_c_80295288.py (step 5 ended fails_at_head; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import json
       2  import re
       3  import pytest
       4  from playwright.sync_api import Page, expect
       5
       6  from conftest import login
       7
       8  S1 = json.dumps(
       9      {
      10          "extract": [{"output": {}}],
      11          "classify": [{"output": {"outcome": "auto_approve", "rationale": "ok"}}],
      12      },
      13      indent=2,
      14  )
      15
      16  EXPECTED_POST_BODY = {
      17      "input": {"invoice_id": "inv-1"},
      18      "mocks": {
      19          "extract": [{"output": {"vendor_name": "Acme", "amount": 120.5, "currency": "USD"}}],
      20          "classify": [{"output": {"outcome": "auto_approve", "rationale": "ok"}}],
      21      },
      22  }
      23
      24  DECIDE_ANSWER = json.dumps(
      25      {"outcome": "auto_approve", "rationale": "ok"},
      26      indent=2,
      27  )
      28
      29  EXTRACT_ANSWER = json.dumps(
      30      {"vendor_name": "Acme", "amount": 120.5, "currency": "USD"},
      31  )
      32
      33
      34  @pytest.mark.l4("C-80295288")
      35  def test_llm_nodes_get_answer_rows_in_the_test_run_panel_only(
      36      page: Page, base_url: str, users: dict, fresh_state: None
      37  ):
      38      user = users["alice"]
      39      login(page, user)
      40
      41      page.goto(f"{base_url}/flows")
      42      page.get_by_role("link", name=re.compile("invoice", re.I)).first.click()
      43      page.get_by_role("link", name=re.compile(r"1\.0\.0")).first.click()
      44      page.get_by_role("link", name=re.compile("test run", re.I)).first.click()
      45
      46      test_run_panel = page.get_by_role("region", name=re.compile("test run", re.I))
      47      rows = test_run_panel.get_by_role("row")
      48      expect(rows.nth(0)).to_contain_text("Answers for fetch_invoice")
      49      expect(rows.nth(1)).to_contain_text("extract")
      50      expect(rows.nth(2)).to_contain_text("lookup_vendor")
      51      expect(rows.nth(3)).to_contain_text("classify")
      52      expect(rows.nth(4)).to_contain_text("notify_rejection")
      53      expect(rows.nth(5)).to_contain_text("pay")
      54
      55      dry_run_panel = page.get_by_role("region", name=re.compile("dry run", re.I))
      56      dry_rows = dry_run_panel.get_by_role("row")
      57      expect(dry_rows.nth(0)).to_contain_text("fetch_invoice")
      58      expect(dry_rows.nth(1)).to_contain_text("lookup_vendor")
      59      expect(dry_rows.nth(2)).to_contain_text("notify_rejection")
      60      expect(dry_rows.nth(3)).to_contain_text("pay")
      61
      62      expect(page.get_by_label("Mocks (JSON)")).to_have_value(S1)
      63      expect(page.get_by_label("Fakes (JSON)")).to_have_value("{}")
      64
      65      expect(page.get_by_label("Output 1 for extract")).to_have_value("{}")
      66      expect(page.get_by_label("Output 1 for classify")).to_have_value(DECIDE_ANSWER)
      67
      68      page.get_by_label("Output 1 for extract").fill(EXTRACT_ANSWER)
      69      page.get_by_label("Input").fill(json.dumps({"invoice_id": "inv-1"}))
      70
      71      with page.expect_request(
      72          lambda req: req.method == "POST" and "/runs" in req.url
      73      ) as request_info:
      74          page.get_by_role("button", name=re.compile("start", re.I)).click()
      75
      76      request = request_info.value
      77      assert request.post_data_json() == EXPECTED_POST_BODY

### Answer
<!-- write below this line -->
accept The hold may be waived. The test the verifier generated failed at the head because it navigated wrongly, not because the code is wrong: it went to the flows list and waited for a link named invoice, then for links named 1.0.0 and test run, but the flows list links by flow id to /flows/<flowId>, the only flow page route is /flows/:flowId, and the Test run panel is a region of that page, not a link. The unit has its own end-to-end test for this criterion, test_llm_nodes_get_answer_rows_in_the_test_run_panel_only in e2e/test_m9_llm_mocks.py, which opens /flows/rf-1-core directly, finds the Test run region and asserts the rows, the seed, the output values and the posted body of the scenario.
---

## Q-005: Hold H-5df0df60: UI criterion C-05503a05 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 2, verifier

### Context
After round 2 the verifier cannot decide on its own: UI criterion C-05503a05 has no end-to-end test; see the generated UI tests table

Step 5 for C-05503a05: fails_at_head after 2 attempt(s); the test fails at the head: test_l4_c_05503a05::test_refusals_of_llm_answers_are_noted_on_their_rows[chromium].
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_05503a05::test_refusals_of_llm_answers_are_noted_on_their_rows[chromium]:
      >       page.get_by_role("button", name="Start test run", exact=True).click()
      E           playwright._impl._errors.TimeoutError: Locator.click: Timeout 30000ms exceeded.
      E           Call log:
      E             - waiting for get_by_role("button", name="Start test run", exact=True)
      e2e/test_l4_c_05503a05.py:19:
      e2e/.venv/lib/python3.12/site-packages/playwright/_impl/_connection.py:632: TimeoutError

Harness note: the last test step 5 wrote, e2e/test_l4_c_05503a05.py (step 5 ended fails_at_head; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import pytest
       2  from playwright.sync_api import Page, expect
       3
       4  from conftest import login
       5
       6
       7  @pytest.mark.l4("C-05503a05")
       8  def test_refusals_of_llm_answers_are_noted_on_their_rows(
       9      page: Page, base_url: str, users: dict
      10  ) -> None:
      11      base = base_url.rstrip("/")
      12      user = users.get("alice") or next(iter(users.values()))
      13      login(page, user, base + "/sign-in")
      14      expect(page.get_by_role("banner")).to_contain_text(user["displayName"])
      15
      16      page.goto(base + "/flows/rf-1-core/versions/1.0.0/test-run")
      17
      18      page.get_by_role("button", name="Start test run", exact=True).click()
      19
      20      missing = (
      21          "A node has no mock. Add a list of mocks for every node. "
      22          "Missing: fetch_invoice, lookup_vendor, notify_rejection, pay."
      23      )
      24      expect(page.get_by_text(missing)).to_be_visible()
      25      expect(page.get_by_text("Add an answer for this node.")).to_have_count(4)
      26
      27      for node_id in ("fetch_invoice", "lookup_vendor", "notify_rejection", "pay"):
      28          page.get_by_role("textbox").near(
      29              page.get_by_text(node_id, exact=True)
      30          ).fill("{}")
      31
      32      page.get_by_role("button", name="Start test run", exact=True).click()
      33
      34      no_fit = "The answer does not fit the node's output (schema / required)."
      35      expect(page.get_by_text(no_fit)).to_be_visible()
      36      expect(page.get_by_text("Add an answer for this node.")).to_have_count(0)
      37
      38      page.get_by_role("textbox").near(
      39          page.get_by_text("extract", exact=True)
      40      ).fill('{"vendor_name":"Acme","amount":120.5,"currency":"USD"}')
      41
      42      page.get_by_role("button", name="Start test run", exact=True).click()
      43      expect(page.get_by_text("Started test run run_1.")).to_be_visible()
      44      expect(page.get_by_text("Add an answer for this node.")).to_have_count(0)
      45      expect(page.get_by_text(no_fit)).not_to_be_visible()

### Answer
<!-- write below this line -->
accept The hold may be waived. The test the verifier generated failed at the head because it opened /flows/rf-1-core/versions/1.0.0/test-run, a route the application does not have (the flow page is /flows/:flowId), so the Start test run button it waited for was never rendered; this is a wrong test, not wrong code. The unit has its own end-to-end test for this criterion, test_refusals_of_llm_answers_are_noted_on_their_rows in e2e/test_m9_llm_mocks.py, which asserts the four open block rows with the note, the two closed LLM rows, the missing-mock field error, the no-fit note on the open extract row, the started status and the third POST with six lists. The code matches: the panel sets the notes and the rewritten field error in its catch, opens the noted rows, and MockRows shows each note in its row; the missing and invalid texts are the new node wording and are also pinned by the Node test mock-missing-text.test.ts.
---

## Q-006: Hold H-3ed2ba31: UI criterion C-18241dca has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 2, verifier

### Context
After round 2 the verifier cannot decide on its own: UI criterion C-18241dca has no end-to-end test; see the generated UI tests table

Step 5 for C-18241dca: fails_at_head after 2 attempt(s); the test fails at the head: test_l4_c_18241dca::test_the_panel_with_llm_rows_fits_the_screen[chromium].
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_18241dca::test_the_panel_with_llm_rows_fits_the_screen[chromium]:
      >       page.get_by_role("button", name="Test run", exact=True).click()
      E           playwright._impl._errors.TimeoutError: Locator.click: Timeout 30000ms exceeded.
      E           Call log:
      E             - waiting for get_by_role("button", name="Test run", exact=True)
      e2e/test_l4_c_18241dca.py:53:
      e2e/.venv/lib/python3.12/site-packages/playwright/_impl/_connection.py:632: TimeoutError

Harness note: the last test step 5 wrote, e2e/test_l4_c_18241dca.py (step 5 ended fails_at_head; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import os
       2  import re
       3
       4  import pytest
       5  from playwright.sync_api import Page, expect
       6
       7  from conftest import assert_accessible
       8
       9  VIEWPORTS = [(1366, 860), (390, 844)]
      10  BANNER_MAX_HEIGHT = 72
      11
      12
      13  def _answer_box_within_region(region_box, box):
      14      return (
      15          box["x"] >= region_box["x"] - 1
      16          and box["y"] >= region_box["y"] - 1
      17          and box["x"] + box["width"] <= region_box["x"] + region_box["width"] + 1
      18          and box["y"] + box["height"] <= region_box["y"] + region_box["height"] + 1
      19      )
      20
      21
      22  def assert_layout(page: Page) -> None:
      23      banner = page.get_by_role("banner")
      24      expect(banner).to_be_visible()
      25      banner_box = banner.bounding_box()
      26      assert banner_box is not None and banner_box["height"] <= BANNER_MAX_HEIGHT
      27      sideways = page.evaluate(
      28          "() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1"
      29      )
      30      assert not sideways
      31
      32
      33  @pytest.mark.l4("C-18241dca")
      34  def test_the_panel_with_llm_rows_fits_the_screen(
      35      page: Page, base_url: str, fresh_state: None, users: dict
      36  ) -> None:
      37      user = next(iter(users.values()))
      38      page.goto(base_url + "/sign-in")
      39      expect(page.get_by_role("button", name="Sign in", exact=True)).to_be_visible()
      40      page.get_by_role("button", name="Sign in", exact=True).click()
      41      page.get_by_label("Username or email").fill(user["username"])
      42      page.get_by_label("Password", exact=True).fill(user["password"])
      43      with page.expect_response(
      44          lambda response: response.request.method == "GET"
      45          and response.status == 200
      46          and "/api/v1/me" in response.url
      47      ):
      48          page.get_by_role("button", name="Sign In", exact=True).click()
      49      expect(page.get_by_role("banner")).to_contain_text(user["displayName"])
      50
      51      page.goto(base_url + "/runs")
      52      page.get_by_role("button", name="Test run", exact=True).click()
      53      page.get_by_role("region", name="extract").scroll_into_view_if_needed()
      54      page.get_by_role("region", name="classify").scroll_into_view_if_needed()
      55
      56      for width, height in VIEWPORTS:
      57          page.set_viewport_size({"width": width, "height": height})
      58          page.wait_for_load_state("networkidle")
      59
      60          region = page.get_by_role("region", name=re.compile("test run", re.I))
      61          expect(region).to_be_visible()
      62          region_box = region.bounding_box()
      63          assert region_box is not None
      64
      65          answer_boxes = region.locator("textarea")
      66          expect(answer_boxes).to_have_count(2)
      67          for answer_box in answer_boxes.all():
      68              box = answer_box.bounding_box()
      69              assert box is not None
      70              assert _answer_box_within_region(region_box, box)
      71
      72          assert_layout(page)
      73          assert_accessible(page)

### Answer
<!-- write below this line -->
accept The hold may be waived. The test the verifier generated failed at the head because of a wrong test, not wrong code: after signing in it went to /runs, which is the Runs list page (a table of runs with links to each run), and waited for a button named Test run that no page has. The Test run panel is an editor panel registered on the flow page at /flows/:flowId, rendered as a section labelled by its heading, so it is a region named Test run on that page, never a button. The unit has its own end-to-end test for this criterion, test_the_panel_with_llm_rows_fits_the_screen in e2e/test_m9_llm_mocks.py, which opens /flows/rf-1-core, opens the extract and classify rows, and at 1366 by 860 and then at 390 by 844 asserts that each answer box lies inside the Test run region within 1 px, that assert_layout passes with a 72 px banner cap and that assert_accessible passes. The LLM rows render through the unchanged MockRows component with the openIds and notes props, the same markup the block rows already use.
---

## Q-007: Hold H-efc46f3d: UI criterion C-4bbb1b4a has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 2, verifier

### Context
After round 2 the verifier cannot decide on its own: UI criterion C-4bbb1b4a has no end-to-end test; see the generated UI tests table

Step 5 for C-4bbb1b4a: not_testable after 1 attempt(s); The test-plan-browser.md scenario and the panel's public UI (the route to open the test-run panel and the selectors/labels for the rows, the Mocks (JSON) field and the Validate button) are not provided, so the browser interaction cannot be automated against the public interface from this prompt a....
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Answer
<!-- write below this line -->
accept The hold may be waived. The verifier's generator stopped because it did not have the route and the names of the controls, not because the behaviour is untestable or wrong. The unit has its own end-to-end test for this criterion, test_a_document_read_after_the_panel_opens_is_seeded_once in e2e/test_m9_llm_mocks.py, which answers canonical null on the first read and RF1 afterwards, then asserts the six rows appear with Mocks (JSON) equal to the seed S1, that typing the extract answer puts that answer beside the classify seed, and that after Validate the rows are back and the typed text is unchanged. The code matches: when the nodes arrive after none, TestRunPanel seeds the text through seedMockText, which returns any text other than exactly {} unchanged, and a later arrival with nodes already present keeps the text and rebuilds the rows from it.
