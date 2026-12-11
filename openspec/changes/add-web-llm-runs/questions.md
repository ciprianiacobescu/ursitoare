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
