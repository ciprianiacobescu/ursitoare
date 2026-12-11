# Verification: openspec:add-web-llm-mocks: PASS (round 3)

traceability: 12/15 criteria covered by a discriminating test

- Base: `efbc124fe158ec2bf4e5ffa0dd52551121c93e70`
- Head: `dd1a9508a12ce3435ff1d156aae846ffd2d236bb`
- Implementer profiles: deepseek-free, claude-sonnet
- Judge: nemotron-judge-oc2, 1 call(s), prompt sha256 `31a993cff6c9ca19690b410d5754e355c12d7404daa74fcfb13bb12b31010ec4`
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 1, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), deepseek-free deepseek (declared), claude-sonnet anthropic (tool)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | reused | 0.0 | reused (round 2) |
| 1 | integrity | reused | 0.0 | reused (round 2) |
| 2 | build | reused | 0.0 | reused (round 2) |
| 3 | tests | reused | 0.0 | reused (round 2) |
| 4 | traceability | reused | 0.0 | reused (round 2) |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python (the changed Python files are tests or test support: e2e/test_m9_llm_mocks.py) |
| 5 | ui test generation | reused | 0.0 | reused (round 2) |
| 6 | quality | reused | 0.0 | reused (round 2) |
| 8 | s1 judge | reused | 0.0 | reused (round 2) |
| 9 | judge | reused | 0.0 | reused (round 2) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261211T1206Z-ea81/015-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261211T1206Z-ea81/016-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261211T1206Z-ea81/017-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261211T1206Z-ea81/018-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261211T1206Z-ea81/019-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261211T1206Z-ea81/020-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261211T1206Z-ea81/021-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | ok | 1 test file(s) compared with the base; 3 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 5 task(s): red and green compared |
| test path freeze | ok | 6 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: test/journeys/m4-runs.test.ts, test/journeys/m5-code-hooks.test.ts, web/src/runs/TestRunPanel.tsx, web/src/runs/llm-mock-panels.test.ts, web/src/runs/messages.ts (+5 more) |
| tdd history | ok | 5 task(s); red tests passing at head: step 3 |
| python encoding | ok | 1 Python file(s) added or changed, each read, none declares another encoding |
| pre-existing tests still pass | ok | 4164 of 4164 base tests pass on the unit's code with its 7 test and support files at the base (base: evidence) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- test.journeys.m4-runs.test.ts::C-e75f18dc alice, bob and mallory use the engine (named by the task text, plan:m9@0db43ba46c5d12b4)
- test.journeys.m5-code-hooks.test.ts::C-1f095289 alice and bob run demo-hooks and alice meets the X3 rule (named by the task text, plan:m9@0db43ba46c5d12b4)
- web.src.runs.test-run.test.ts::C-c7363684: testRunFormErrors explains missing and invalid mocks (named by the task text, plan:m9@0db43ba46c5d12b4)

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p | Evidence links |
|---|---|---|---|---|---|---|
| C-c8c4677c | web-runs › Answer rows list the block nodes and read and write the answers › Block nodes, labels and the text of the answers | covered | web.src.runs.mock-rows.test.ts::C-c8c4677c 201 nodes come back sorted (passed, pass_to_pass); web.src.runs.mock-rows.test.ts::C-c8c4677c an empty map gives an empty row per node (passed, pass_to_pass); web.src.runs.mock-rows.test.ts::C-c8c4677c an unreachable block comes last (passed, pass_to_pass);... | - | - | - |
| C-7ee42a00 | web-runs › Answer rows list the block nodes and read and write the answers › LLM nodes are listed only on request and in the order of the blocks | covered | web.src.runs.mock-rows-llm.test.ts::C-7ee42a00 LLM nodes are listed only on request and in the order of the blocks (passed, red_assertion) | - | - | - |
| C-94b40ff0 | web-runs › Answer rows list the block nodes and read and write the answers › A starting answer is seeded once into an untouched text | covered | web.src.runs.mock-rows-llm.test.ts::C-94b40ff0 A starting answer is seeded once into an untouched text (passed, red_assertion) | - | 0.85 | - |
| C-9d92e3e9 | web-runs › Answer rows list the block nodes and read and write the answers › LLM answers write and read the same text as block answers | covered | web.src.runs.mock-rows-llm.test.ts::C-9d92e3e9 LLM answers write and read the same text as block answers (passed, red_assertion) | - | 0.85 | - |
| C-6d1d5895 | web-runs › Answer rows list the block nodes and read and write the answers › A refusal of the engine is noted on the rows it names | covered | web.src.runs.mock-rows-llm.test.ts::C-6d1d5895 A refusal of the engine is noted on the rows it names (passed, red_assertion) | - | 0.73 | - |
| C-03355f62 | web-runs › Answer rows list the block nodes and read and write the answers › The Test run panel asks for LLM rows, a seed and notes and the Dry run panel does not | covered | web.src.runs.llm-mock-panels.test.ts::C-03355f62 The Test run panel asks for LLM rows, a seed and notes and the Dry run panel does not (passed, red_assertion) | - | 0.93 | - |
| C-92bb8bdc | web-runs › The panels show the form and the rows in a browser › Form and JSON stay in step and the text is used as written | covered | test_m6b_run_inputs::test_the_form_and_the_input_json_stay_in_step[chromium] (passed, pass_to_pass) | - | 0.81 | - |
| C-e9b281b6 | web-runs › The panels show the form and the rows in a browser › A missing required field holds the start and names the field | covered | test_m6b_run_inputs::test_a_missing_required_field_blocks_the_start[chromium] (passed, pass_to_pass) | - | 0.86 | - |
| C-6bc1b603 | web-runs › The panels show the form and the rows in a browser › Answer rows write the mocks and the fakes | covered | test_m6b_run_inputs::test_answer_rows_write_the_mocks_and_the_fakes[chromium] (passed, pass_to_pass) | - | 0.85 | - |
| C-eba3df1e | web-runs › The panels show the form and the rows in a browser › Validate reads the document, and an unsupported schema shows only the JSON | covered | test_m6b_run_inputs::test_validate_makes_the_panels_read_the_document[chromium] (passed, pass_to_pass) | - | 0.55 | - |
| C-41245171 | web-runs › The panels show the form and the rows in a browser › The panels fit the screen and the journeys fill the JSON as before | covered | test_m6b_run_inputs::test_the_panels_fit_the_screen[chromium-1024-860] (passed, pass_to_pass); test_m6b_run_inputs::test_the_panels_fit_the_screen[chromium-1366-860] (passed, pass_to_pass); test_m6b_run_inputs::test_the_panels_fit_the_screen[chromium-390-800] (passed, pass_to_pass) | - | 0.87 | - |
| C-80295288 | web-runs › The panels show the form and the rows in a browser › The Test run panel shows LLM answer rows, their starting answers and the posted mocks | uncovered | - | test_m9_llm_mocks::test_llm_nodes_get_answer_rows_in_the_test_run_panel_only[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.18 | `e2e/test_l4_c_80295288.py`, `test-results/test-l4-c-80295288-py-test-llm-nodes-get-answer-rows-in-the-test-run-panel-only-chromium/test-failed-1.png`, `test-results/test-l4-c-80295288-py-test-llm-nodes-get-answer-rows-in-the-test-run-panel-only-chromium/trace.zip`, `.l4-out/e2e/page.html` |
| C-05503a05 | web-runs › The panels show the form and the rows in a browser › Refusals of LLM answers are noted on their rows and the run starts when they fit | covered | web.src.runs.mock-missing-text.test.ts::C-05503a05 the missing-mock text names every node (passed, red_assertion) | test_m9_llm_mocks::test_refusals_of_llm_answers_are_noted_on_their_rows[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.84 | `e2e/test_l4_c_05503a05.py`, `test-results/test-l4-c-05503a05-py-test-refusals-of-llm-answers-are-noted-on-their-rows-chromium/test-failed-1.png`, `test-results/test-l4-c-05503a05-py-test-refusals-of-llm-answers-are-noted-on-their-rows-chromium/trace.zip`, `.l4-out/e2e/page.html` |
| C-18241dca | web-runs › The panels show the form and the rows in a browser › The panel with LLM rows fits the screen and is accessible | uncovered | - | test_m9_llm_mocks::test_the_panel_with_llm_rows_fits_the_screen[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.10 | `e2e/test_l4_c_18241dca.py`, `test-results/test-l4-c-18241dca-py-test-the-panel-with-llm-rows-fits-the-screen-chromium/test-failed-1.png`, `test-results/test-l4-c-18241dca-py-test-the-panel-with-llm-rows-fits-the-screen-chromium/trace.zip`, `.l4-out/e2e/page.html` |
| C-4bbb1b4a | web-runs › The panels show the form and the rows in a browser › A document read after the panel opens is seeded once | uncovered | - | test_m9_llm_mocks::test_a_document_read_after_the_panel_opens_is_seeded_once[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.14 | - |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `e2e/test_m9_llm_mocks.py` |  | relevant | new test file |
| `openspec/changes/add-web-llm-mocks-fix-1/.l4/fix.json` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-mocks-fix-1/.openspec.yaml` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-mocks-fix-1/proposal.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-mocks-fix-1/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-mocks/.l4/evidence/round-1/evidence.json` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-mocks/.l4/evidence/round-1/verdict.json` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-mocks/.l4/evidence/round-1/verification.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-mocks/.l4/ledger/r-20261211T0700Z-243f.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-mocks/.l4/ledger/r-20261211T1206Z-ea81.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-mocks/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-mocks/verification.md` |  | none | exempt: harness, spec or documentation path |
| `test/journeys/m4-runs.test.ts` |  | relevant | named in the spec |
| `test/journeys/m5-code-hooks.test.ts` |  | relevant | named in the spec |
| `web/src/runs/TestRunPanel.tsx` | web | relevant | named in the spec |
| `web/src/runs/llm-mock-panels.test.ts` |  | relevant | new test file |
| `web/src/runs/messages.ts` | web | relevant | named in the spec |
| `web/src/runs/mock-missing-text.test.ts` |  | relevant | new test file |
| `web/src/runs/mock-rows-llm.test.ts` |  | relevant | new test file |
| `web/src/runs/mock-rows.ts` | web | relevant | named in the spec |
| `web/src/runs/test-run.test.ts` |  | relevant | named in the spec |
| `web/src/runs/test-run.ts` | web | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: web/src/runs/TestRunPanel.tsx, web/src/runs/messages.ts, web/src/runs/mock-rows.ts, web/src/runs/test-run.ts

### Tests

4353 of 4353 passed, 0 failed, 0 errored, 0 skipped.
10 of 10 new tests passed.

## Generated UI tests

| Criterion | Status | Test | Base | Head | Attempts | Reason | Artefacts |
|---|---|---|---|---|---|---|---|
| C-c8c4677c | carried | - | - | - | 0 | carried from the base: web.src.runs.mock-rows.test.ts::C-c8c4677c 201 nodes come back sorted, web.src.runs.mock-rows.test.ts::C-c8c4677c an empty map gives an empty row per node, web.src.runs.mock-rows.test.ts::C-c8c4677c an unreachable block comes last (+10 more) (the scenario and these tests are t... | - |
| C-7ee42a00 | not_testable | - | - | - | 1 | C-7ee42a00 asserts the exact return values of the internal mockableNodes TypeScript function (which nodes appear, with/without kind, and their order) for inputs such as RF1, D, ODD, UNR, null and {}. The supplied page snapshot is an empty SPA shell with no test-run panel, no answer rows, and no way ... | - |
| C-94b40ff0 | not_testable | - | - | - | 1 | The criterion specifies the return values of the internal TypeScript functions seedMockText, rowSyncStart and rowSyncView; these are not exposed through any browser UI observable outcome and can only be checked by importing the module, which a pytest-playwright page fixture cannot do.; covered by st... | - |
| C-9d92e3e9 | not_testable | - | - | - | 1 | The criterion is exercised through the TestRunPanel answer-rows UI (rows, text, answerErrors, blocked, hints), but the sources give no route to that panel and no DOM roles or selectors for its rows, answer inputs, error messages, or hints; the page snapshot is an empty app shell and conftest defines... | - |
| C-6d1d5895 | not_testable | - | - | - | 1 | The criterion asserts the return values of the module-level mockNotes function for fabricated ApiRequestError inputs (odd details, __proto__ key, plain Error, null). That behavior is not exposed through the page's UI at L4_E2E_BASE_URL and cannot be driven from the browser without backend cooperatio... | - |
| C-03355f62 | not_testable | - | - | - | 1 | The criterion asserts string contents of server-side source files (TestRunPanel.tsx, DryRunPanel.tsx); they are not served over the L4_E2E_BASE_URL origin and nothing a user sees in the browser exposes them, so a Playwright e2e test cannot verify inclusion in those files.; covered by step 4: web.src... | - |
| C-80295288 | fails_at_head | e2e/test_l4_c_80295288.py | fail | fail | 2 | the test fails at the head: test_l4_c_80295288::test_llm_nodes_get_answer_rows_in_the_test_run_panel_only[chromium] | test-results/test-l4-c-80295288-py-test-llm-nodes-get-answer-rows-in-the-test-run-panel-only-chromium/test-failed-1.png, test-results/test-l4-c-80295288-py-test-llm-nodes-get-answer-rows-in-the-test-run-panel-only-chromium/trace.zip |
| C-05503a05 | fails_at_head | e2e/test_l4_c_05503a05.py | fail | fail | 2 | the test fails at the head: test_l4_c_05503a05::test_refusals_of_llm_answers_are_noted_on_their_rows[chromium] | test-results/test-l4-c-05503a05-py-test-refusals-of-llm-answers-are-noted-on-their-rows-chromium/test-failed-1.png, test-results/test-l4-c-05503a05-py-test-refusals-of-llm-answers-are-noted-on-their-rows-chromium/trace.zip |
| C-18241dca | fails_at_head | e2e/test_l4_c_18241dca.py | fail | fail | 2 | the test fails at the head: test_l4_c_18241dca::test_the_panel_with_llm_rows_fits_the_screen[chromium] | test-results/test-l4-c-18241dca-py-test-the-panel-with-llm-rows-fits-the-screen-chromium/test-failed-1.png, test-results/test-l4-c-18241dca-py-test-the-panel-with-llm-rows-fits-the-screen-chromium/trace.zip |
| C-4bbb1b4a | not_testable | - | - | - | 1 | The test-plan-browser.md scenario and the panel's public UI (the route to open the test-run panel and the selectors/labels for the rows, the Mocks (JSON) field and the Validate button) are not provided, so the browser interaction cannot be automated against the public interface from this prompt alon... | - |

## Generated UI tests that were not accepted

- C-80295288 (fails_at_head after 2 attempt(s)): `e2e/test_l4_c_80295288.py`

      Failure at the head:
        test_l4_c_80295288::test_llm_nodes_get_answer_rows_in_the_test_run_panel_only[chromium]:
          >       page.get_by_role("link", name=re.compile("invoice", re.I)).first.click()
          E           playwright._impl._errors.TimeoutError: Locator.click: Timeout 30000ms exceeded.
          E           Call log:
          E             - waiting for get_by_role("link", name=re.compile(r"invoice", re.IGNORECASE)).first
          e2e/test_l4_c_80295288.py:43:
          e2e/.venv/lib/python3.12/site-packages/playwright/_impl/_connection.py:632: TimeoutError
      The test (at most 200 lines and 6,000 characters):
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

- C-05503a05 (fails_at_head after 2 attempt(s)): `e2e/test_l4_c_05503a05.py`

      Failure at the head:
        test_l4_c_05503a05::test_refusals_of_llm_answers_are_noted_on_their_rows[chromium]:
          >       page.get_by_role("button", name="Start test run", exact=True).click()
          E           playwright._impl._errors.TimeoutError: Locator.click: Timeout 30000ms exceeded.
          E           Call log:
          E             - waiting for get_by_role("button", name="Start test run", exact=True)
          e2e/test_l4_c_05503a05.py:19:
          e2e/.venv/lib/python3.12/site-packages/playwright/_impl/_connection.py:632: TimeoutError
      The test (at most 200 lines and 6,000 characters):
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

- C-18241dca (fails_at_head after 2 attempt(s)): `e2e/test_l4_c_18241dca.py`

      Failure at the head:
        test_l4_c_18241dca::test_the_panel_with_llm_rows_fits_the_screen[chromium]:
          >       page.get_by_role("button", name="Test run", exact=True).click()
          E           playwright._impl._errors.TimeoutError: Locator.click: Timeout 30000ms exceeded.
          E           Call log:
          E             - waiting for get_by_role("button", name="Test run", exact=True)
          e2e/test_l4_c_18241dca.py:53:
          e2e/.venv/lib/python3.12/site-packages/playwright/_impl/_connection.py:632: TimeoutError
      The test (at most 200 lines and 6,000 characters):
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

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-c8c4677c | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-7ee42a00 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-94b40ff0 | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9d92e3e9 | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6d1d5895 | ok | 0.730 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-03355f62 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-92bb8bdc | ok | 0.810 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e9b281b6 | ok | 0.860 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6bc1b603 | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-eba3df1e | ok | 0.550 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-41245171 | ok | 0.870 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-80295288 | ok | 0.180 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-05503a05 | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-18241dca | ok | 0.100 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-4bbb1b4a | ok | 0.140 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Answers to verdict questions

- Q-001 accept C-80295288 by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied as it stands. The unit's own browser test test_llm_nodes_get_answer_rows_in_the_test_run_panel_only in e2e/test_m9_llm_mocks.py asserts every part of the scenario: the six Test run rows in order, the four Dry run rows, Mocks (JSON) starting as S1 and Fakes (JSON) as {}, th...
- Q-002 accept C-18241dca by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied as it stands. The unit's browser test test_the_panel_with_llm_rows_fits_the_screen in e2e/test_m9_llm_mocks.py opens the extract and classify rows and asserts, at 1366 by 860 and at 390 by 844, that each answer box lies inside the Test run region within 1 px, that assert_l...
- Q-003 accept C-4bbb1b4a by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied as it stands. The unit's browser test test_a_document_read_after_the_panel_opens_is_seeded_once in e2e/test_m9_llm_mocks.py serves canonical null on the first read and RF1 afterwards, then asserts the six rows appear with Mocks (JSON) equal to S1, that typing the extract a...
- Q-004 accept H-85c09dee by the delegate (claude-fable-5-1 via claude-code): The hold may be waived. The test the verifier generated failed at the head because it navigated wrongly, not because the code is wrong: it went to the flows list and waited for a link named invoice, then for links named 1.0.0 and test run, but the flows list links by flow id to /flows/<flowId>, the ...
- Q-005 accept H-5df0df60 by the delegate (claude-fable-5-1 via claude-code): The hold may be waived. The test the verifier generated failed at the head because it opened /flows/rf-1-core/versions/1.0.0/test-run, a route the application does not have (the flow page is /flows/:flowId), so the Start test run button it waited for was never rendered; this is a wrong test, not wro...
- Q-006 accept H-3ed2ba31 by the delegate (claude-fable-5-1 via claude-code): The hold may be waived. The test the verifier generated failed at the head because of a wrong test, not wrong code: after signing in it went to /runs, which is the Runs list page (a table of runs with links to each run), and waited for a button named Test run that no page has. The Test run panel is ...
- Q-007 accept H-efc46f3d by the delegate (claude-fable-5-1 via claude-code): The hold may be waived. The verifier's generator stopped because it did not have the route and the names of the controls, not because the behaviour is untestable or wrong. The unit has its own end-to-end test for this criterion, test_a_document_read_after_the_panel_opens_is_seeded_once in e2e/test_m...

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-c8c4677c | web-runs › Answer rows list the block nodes and read and write the answers › Block nodes, labels and the text of the answers | pass | pass | the judge passed it and a discriminating test passes |
| C-7ee42a00 | web-runs › Answer rows list the block nodes and read and write the answers › LLM nodes are listed only on request and in the order of the blocks | pass | pass | the judge passed it and a discriminating test passes |
| C-94b40ff0 | web-runs › Answer rows list the block nodes and read and write the answers › A starting answer is seeded once into an untouched text | pass | pass | the judge passed it and a discriminating test passes |
| C-9d92e3e9 | web-runs › Answer rows list the block nodes and read and write the answers › LLM answers write and read the same text as block answers | pass | pass | the judge passed it and a discriminating test passes |
| C-6d1d5895 | web-runs › Answer rows list the block nodes and read and write the answers › A refusal of the engine is noted on the rows it names | pass | pass | the judge passed it and a discriminating test passes |
| C-03355f62 | web-runs › Answer rows list the block nodes and read and write the answers › The Test run panel asks for LLM rows, a seed and notes and the Dry run panel does not | pass | pass | the judge passed it and a discriminating test passes |
| C-92bb8bdc | web-runs › The panels show the form and the rows in a browser › Form and JSON stay in step and the text is used as written | pass | pass | the judge passed it and a discriminating test passes |
| C-e9b281b6 | web-runs › The panels show the form and the rows in a browser › A missing required field holds the start and names the field | pass | pass | the judge passed it and a discriminating test passes |
| C-6bc1b603 | web-runs › The panels show the form and the rows in a browser › Answer rows write the mocks and the fakes | pass | pass | the judge passed it and a discriminating test passes |
| C-eba3df1e | web-runs › The panels show the form and the rows in a browser › Validate reads the document, and an unsupported schema shows only the JSON | pass | pass | the judge passed it and a discriminating test passes |
| C-41245171 | web-runs › The panels show the form and the rows in a browser › The panels fit the screen and the journeys fill the JSON as before | pass | pass | the judge passed it and a discriminating test passes |
| C-80295288 | web-runs › The panels show the form and the rows in a browser › The Test run panel shows LLM answer rows, their starting answers and the posted mocks | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied as it stands. The unit's own browser test test_llm_nodes_get_answer_rows_in_the_test_run_panel_only in e2e/test_m9_llm_mocks.py asserts every part of the scenario: the six Test run rows in order, the four Dry run... |
| C-05503a05 | web-runs › The panels show the form and the rows in a browser › Refusals of LLM answers are noted on their rows and the run starts when they fit | pass | pass | the judge passed it and a discriminating test passes |
| C-18241dca | web-runs › The panels show the form and the rows in a browser › The panel with LLM rows fits the screen and is accessible | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied as it stands. The unit's browser test test_the_panel_with_llm_rows_fits_the_screen in e2e/test_m9_llm_mocks.py opens the extract and classify rows and asserts, at 1366 by 860 and at 390 by 844, that each answer b... |
| C-4bbb1b4a | web-runs › The panels show the form and the rows in a browser › A document read after the panel opens is seeded once | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied as it stands. The unit's browser test test_a_document_read_after_the_panel_opens_is_seeded_once in e2e/test_m9_llm_mocks.py serves canonical null on the first read and RF1 afterwards, then asserts the six rows ap... |

## Findings

- [minor, deterministic] a test is ignored as evidence (criterion C-80295288): test_m9_llm_mocks::test_llm_nodes_get_answer_rows_in_the_test_run_panel_only[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-05503a05): test_m9_llm_mocks::test_refusals_of_llm_answers_are_noted_on_their_rows[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-18241dca): test_m9_llm_mocks::test_the_panel_with_llm_rows_fits_the_screen[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-4bbb1b4a): test_m9_llm_mocks::test_a_document_read_after_the_panel_opens_is_seeded_once[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-c8c4677c): No end-to-end test traces criterion C-c8c4677c (web-runs › Answer rows list the block nodes and read and write the answers › Block nodes, labels and the text of the answers); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-7ee42a00): No end-to-end test traces criterion C-7ee42a00 (web-runs › Answer rows list the block nodes and read and write the answers › LLM nodes are listed only on request and in the order of the blocks); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-94b40ff0): No end-to-end test traces criterion C-94b40ff0 (web-runs › Answer rows list the block nodes and read and write the answers › A starting answer is seeded once into an untouched text); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-9d92e3e9): No end-to-end test traces criterion C-9d92e3e9 (web-runs › Answer rows list the block nodes and read and write the answers › LLM answers write and read the same text as block answers); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-6d1d5895): No end-to-end test traces criterion C-6d1d5895 (web-runs › Answer rows list the block nodes and read and write the answers › A refusal of the engine is noted on the rows it names); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-03355f62): No end-to-end test traces criterion C-03355f62 (web-runs › Answer rows list the block nodes and read and write the answers › The Test run panel asks for LLM rows, a seed and notes and the Dry run panel does not); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-80295288): The end-to-end test test_m9_llm_mocks::test_llm_nodes_get_answer_rows_in_the_test_run_panel_only[chromium] traces criterion C-80295288 (web-runs › The panels show the form and the rows in a browser › The Test run panel shows LLM answer rows, their starting answers and the posted mocks), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-05503a05): The end-to-end test test_m9_llm_mocks::test_refusals_of_llm_answers_are_noted_on_their_rows[chromium] traces criterion C-05503a05 (web-runs › The panels show the form and the rows in a browser › Refusals of LLM answers are noted on their rows and the run starts when they fit), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-18241dca): The end-to-end test test_m9_llm_mocks::test_the_panel_with_llm_rows_fits_the_screen[chromium] traces criterion C-18241dca (web-runs › The panels show the form and the rows in a browser › The panel with LLM rows fits the screen and is accessible), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-4bbb1b4a): The end-to-end test test_m9_llm_mocks::test_a_document_read_after_the_panel_opens_is_seeded_once[chromium] traces criterion C-4bbb1b4a (web-runs › The panels show the form and the rows in a browser › A document read after the panel opens is seeded once), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, judge] task 5.1: TEST_MOCK_INVALID wording not updated in messages.ts (criterion C-05503a05): design 8 and task 5.1 require both TEST_MOCK_MISSING and TEST_MOCK_INVALID in web/src/runs/messages.ts to change to node wording ("...the node's output."), but the diff only changes TEST_MOCK_MISSING; TEST_MOCK_INVALID still reads "A mock does not fit its node. Check the mocks against the block's output.". No criterion's observable output fails because web/src/runs/test-run.ts invalidMocks uses INVALID_NODE_TEXT for the with-node case and the frozen test self-references RUN_MESSAGES.TEST_MOCK_INVALID.

## New tests (red then green, `task.red_ok` in the ledger)

- `web.src.runs.llm-mock-panels.test.ts::C-03355f62 The Test run panel asks for LLM rows, a seed and notes and the Dry run panel does not` (task 4.1): passed
- `web.src.runs.mock-missing-text.test.ts::C-05503a05 the missing-mock text names every node` (task 5.1): passed
- `web.src.runs.mock-rows-llm.test.ts::C-6d1d5895 A refusal of the engine is noted on the rows it names` (task 3.1): passed
- `web.src.runs.mock-rows-llm.test.ts::C-7ee42a00 LLM nodes are listed only on request and in the order of the blocks` (task 1.1): passed
- `web.src.runs.mock-rows-llm.test.ts::C-94b40ff0 A starting answer is seeded once into an untouched text` (task 2.1): passed
- `web.src.runs.mock-rows-llm.test.ts::C-9d92e3e9 LLM answers write and read the same text as block answers` (task 1.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.support.e2e-stack.models-part.test.ts::C-7f74b022 P6 the models part starts with an empty env and closes (task 1.1 green attempt 1)
- src.api.profile-editing-race.db.test.ts::C-f49e63ab X2 a confirmation and a move sent together end in one serial order five times (task 2.1 green attempt 1)
- src.cli.setup.bootstrap-chain.test.ts::C-d5ac552b five steps twice on a fresh cluster (task 2.1 green attempt 1)
- src.sandbox.deadline.test.ts::C-8bb9cb9b: the watchdog message names a custom grace (task 3.1 red attempt 1)
- test.journeys.m4-runs.test.ts::C-e75f18dc alice, bob and mallory use the engine (task 4.1 red attempt 1)
