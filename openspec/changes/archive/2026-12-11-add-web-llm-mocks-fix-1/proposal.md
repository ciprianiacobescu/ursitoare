# Proposal: fix 1 for add-web-llm-mocks

## Why
The verifier found problems in `add-web-llm-mocks` that this change fixes. The findings are listed below with their ids; each task of this change names the ones it answers.

## What Changes
- F-2813828d (blocker): a pre-existing test fails on the unit's code: web.src.runs.test-run.test.ts::C-c7363684: testRunFormErrors explains refusals of the engine (AssertionError: a problem without a node names the mocks)

      Failing tests as the verifier recorded them:
      web.src.runs.test-run.test.ts::C-c7363684: testRunFormErrors explains refusals of the engine (assertion, base-tests):
        AssertionError [ERR_ASSERTION]: a problem without a node names the mocks
        + actual - expected

## Impact
The code and the tests of `add-web-llm-mocks`.
