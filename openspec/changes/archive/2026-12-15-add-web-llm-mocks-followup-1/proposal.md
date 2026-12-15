# Proposal: follow-up 1 for add-web-llm-mocks

## Why
Requested by CiprianSpot, 2026-12-15T09:52:41Z in FB-001 (behaviour, web/src/runs/messages.ts:5-9, web/src/runs/test-run.ts:32-33, web/src/runs/test-run.ts:144-157, web/src/runs/TestRunPanel.tsx:31-48): F-abf6f81d (judge, minor, round 2 of add-web-llm-mocks): put the node text in the message catalogue and delete the two workarounds that fix-1 added. Design 8 and task 5.1 of add-web-llm-mocks say the invalid-mock text ends "Check the mocks against the node's output." Fix-1 left `RUN_MESSAGES.TEST_MOCK_INVALID` (web/src/runs/messages.ts:8) on "the block's output" and added two copies that patch it: - `INVALID_NODE_TEXT` in web/src/runs/test-run.ts:32-33, used by `invalidMocks` only when the first problem names a node (test-run.ts:155); - `MOCK_TEXT_REWRITES` and `llmMockErrors` in web/src/runs/TestRunPanel.tsx:31-48 (called at :143), which replace the old texts with the new ones on the page. Do: 1. messages.ts: `TEST_MOCK_INVALID` becomes "A mock does not fit its node. Check the mocks against the node's output.". 2. test-run.ts: delete `INVALID_NODE_TEXT`; `invalidMocks` uses the catalogue text for both a named node and an empty node id. 3. TestRunPanel.tsx: delete `MOCK_TEXT_REWRITES` and `llmMockErrors`; call `setSubmitErrors(testRunFormErrors(error))`. The first rewrite ("A block node has no mock...") is already dead: the catalogue's TEST_MOCK_MISSING is the node text. What th...

    export const RUN_MESSAGES: StringMap = {
      RUNS_UNAVAILABLE: "Runs are unavailable right now. Try again in a moment.",
      TEST_MOCK_MISSING: "A node has no mock. Add a list of mocks for every node.",
      TEST_MOCK_INVALID: "A mock does not fit its node. Check the mocks against the block's output.",
    };
    const INVALID_NODE_TEXT =
      "A mock does not fit its node. Check the mocks against the node's output.";
    function invalidMocks(details: unknown): FormErrors {
      const text = messageFor("TEST_MOCK_INVALID");
      if (!isRecord(details)) return { mocks: text };
      const problems = details["problems"];
      if (!Array.isArray(problems) || problems.length === 0) return { mocks: text };
      const first: unknown = problems[0];
      if (!isRecord(first)) return { mocks: text };
      const nodeId = typeof first["nodeId"] === "string" ? first["nodeId"] : "";
      const reason = typeof first["reason"] === "string" ? first["reason"] : "";
      const detail = typeof first["detail"] === "string" ? first["detail"] : "";
      const node = nodeId.length === 0 ? "mocks" : nodeId;
      const message = nodeId.length === 0 ? text : INVALID_NODE_TEXT;
      return { mocks: `${message} First problem: ${node} (${reason} ${detail}).` };
    }
    const MOCK_TEXT_REWRITES: ReadonlyArray<readonly [string, string]> = [
      [
        "A block node has no mock. Add a list of mocks for every block node.",
        "A node has no mock. Add a list of mocks for every node.",
      ],
      [
        "A mock does not fit its node. Check the mocks against the block's output.",
        "A mock does not fit its node. Check the mocks against the node's output.",
      ],
    ];

    function llmMockErrors(errors: FormErrors): FormErrors {
      const mocks = errors["mocks"];
      if (mocks === undefined) return errors;
      let text = mocks;
      for (const [from, to] of MOCK_TEXT_REWRITES) text = text.replace(from, to);
      return { ...errors, mocks: text };
    }

`add-web-llm-mocks` was merged, and a person asked for the changes above in its `feedback.md`. This change carries them out; each task names the finding it answers.

## What Changes
- F-0742f381: Feedback FB-001 (behaviour): The invalid-mock text is the node text in the catalogue, with no sec...

## Impact
The code and the tests of `add-web-llm-mocks`.
