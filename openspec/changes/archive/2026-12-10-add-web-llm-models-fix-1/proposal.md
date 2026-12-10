# Proposal: fix 1 for add-web-llm-models

## Why
The verifier found problems in `add-web-llm-models` that this change fixes. The findings are listed below with their ids; each task of this change names the ones it answers.

## What Changes
- F-22a9abae (blocker): e2e gate failed: `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` failed: exit code 1; failing: test_l4_c_3f0f69a0::test_models_follows_capabilities(chromium)

      Failing tests as the verifier recorded them:
      test_l4_c_3f0f69a0::test_models_follows_capabilities[chromium] (assertion, e2e):
        >       expect(page.get_by_role("table")).to_be_visible()
        E       AssertionError: Locator expected to be visible
        E       Actual value: None
        E       Error: strict mode violation: get_by_role("table") resolved to 2 elements:
        E           1) <table class="ui-table">…</table> aka get_by_role("table", name="Provider list")
        E           2) <table class="ui-table">…</table> aka get_by_role("table", name="Model alias list")
        E       Call log:
        e2e/test_l4_c_3f0f69a0.py:51: AssertionError

## Impact
The code and the tests of `add-web-llm-models`.
