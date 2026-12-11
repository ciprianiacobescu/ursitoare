# Questions — add-web-llm-runs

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
| Q-001 | accepted | 5.1 | technical | e2e/test_m9_llm.py:344-345 |
| Q-002 | accepted | 5.1 | technical | e2e/test_m9_llm_calls.py:200 the block-only run cannot find a hits key that is only set on a request |
<!-- l4:index:end -->

---

## Q-001: e2e/test_m9_llm.py:344-345

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 5.1
- **Kind:** technical
- **Asked:** 2026-12-11T16:54Z by hy4, run r-20261211T1404Z-ff16, task 5.1

### Context
The frozen journey test asserts a single `[data-slot="badge"][data-tone="warning"]` with text `extracted` and exactly one listitem in the region "LLM calls". In this stub dry run both `extract` (`llm.extract`, src/interpreter/runtimes/llm.ts:258) and `classify` (`llm.decide`, :260) run through the journaling port (src/runtimes/llm/port.ts:173-230) and both receive the `extracted` output label (port.ts:101-106), so the region renders two items and two warning badges (a strict-mode violation at line 344 and a count failure at 345). The web-llm spec requires one LlmCallRow per call, the sibling mocked browser test e2e/test_m9_llm_calls.py:171-172 expects two items for these same two calls, and criterion C-06cd74c6 states no count for the region.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `e2e/test_m9_llm.py`, `e2e/test_m9_llm_calls.py`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-web-llm-runs`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `e2e/test_m9_llm.py`: at line 344 change `.to_have_text("extracted")` to `.to_have_text(["extracted", "extracted"])`, and at line 345 change `to_have_count(1)` to `to_have_count(2)`.
2. Keep the test and change the product to filter or deduplicate LLM call rows by node, which contradicts the spec's 'one LlmCallRow per call' and the mocked browser test.

### Clarifier suggestion
Edit `e2e/test_m9_llm.py`: at line 344 change `.to_have_text("extracted")` to `.to_have_text(["extracted", "extracted"])`, and at line 345 change `to_have_count(1)` to `to_have_count(2)`.

### Answer
<!-- write below this line -->

---

## Q-002: e2e/test_m9_llm_calls.py:200 the block-only run cannot find a hits key that is only set on a request

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 5.1
- **Kind:** technical
- **Asked:** 2026-12-11T17:53Z by deepseek-free, run r-20261211T1658Z-c41c, task 5.1

### Context
The criterion C-6fd6c518 requires that a run of block steps only never requests GET /runs/run_1/llm-calls, and the app now does exactly that. In install_answers, hits[path] is created only inside the route handler (hits.setdefault), so when no request is made the key does not exist. Line 200 `assert hits["runs/run_1/llm-calls"] == []` therefore raises KeyError; it could only pass if the app wrongly requested the route, which contradicts the same test's `to_have_count(0)` for the region and the criterion. The file is frozen and I cannot change it.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `e2e/test_m9_llm_calls.py`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-web-llm-runs`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `e2e/test_m9_llm_calls.py`: change `assert hits["runs/run_1/llm-calls"] == []` to `assert hits.get("runs/run_1/llm-calls", []) == []`.

### Harness notes
Harness note: the previous attempt of this task was rejected: the task's browser tests do not pass: test_m9_llm::test_a_clean_and_an_injected_invoice_are_refused_at_pay[chromium], test_m9_llm_calls::test_a_run_of_blocks_never_asks_for_calls[chromium]
E               AssertionError: Locator expected to be visible
E               Actual value: None
E               Error: element(s) not found
E               Call log:
E                 - Expect "to_be_visible" get_by_role("link", name="invoices", exact=True) with timeout 5000ms
E                 - waiting for get_by_role("link", name="invoices", exact=True)
E       KeyError: 'runs/run_1/llm-calls'
e2e/test_m9_llm_calls.py:200

### Clarifier suggestion
Edit `e2e/test_m9_llm_calls.py`: change `assert hits["runs/run_1/llm-calls"] == []` to `assert hits.get("runs/run_1/llm-calls", []) == []`.

### Answer
<!-- write below this line -->
