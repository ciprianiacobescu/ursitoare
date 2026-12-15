# Feedback — add-web-llm-mocks

<!-- l4:feedback v1
Ask for changes here while the unit's branch is open. The easy way is `l4 feedback add` (see `l4 feedback --help`).
An item is read only when its **Status** is `submitted`; `draft` items wait and `withdrawn` items are ignored.
Kinds: refactor · duplication · tests · config · behaviour (see docs/feedback.md).
Do not change item IDs. Commit and push to the l4/… branch: the harness takes submitted items at its next
verification round, turns them into a fix unit and checks that each one was addressed. -->

<!-- l4:feedback-index:start -->
| ID | Status | Kind | Where | Feedback |
|----|--------|------|-------|----------|
| FB-001 | addressed | behaviour | web/src/runs/messages.ts:5 | The invalid-mock text is the node text in the catalogue, with no second copy or page rewrite |
<!-- l4:feedback-index:end -->

---

## FB-001: The invalid-mock text is the node text in the catalogue, with no second copy or page rewrite

- **Status:** addressed
- **Kind:** behaviour
- **Where:** `web/src/runs/messages.ts:5-9`
- **Where:** `web/src/runs/test-run.ts:32-33`
- **Where:** `web/src/runs/test-run.ts:144-157`
- **Where:** `web/src/runs/TestRunPanel.tsx:31-48`
- **Lesson:** no
- **By:** CiprianSpot, 2026-12-15T09:52:41Z

### Code
`web/src/runs/messages.ts:5-9`
```typescript
export const RUN_MESSAGES: StringMap = {
  RUNS_UNAVAILABLE: "Runs are unavailable right now. Try again in a moment.",
  TEST_MOCK_MISSING: "A node has no mock. Add a list of mocks for every node.",
  TEST_MOCK_INVALID: "A mock does not fit its node. Check the mocks against the block's output.",
};
```
`web/src/runs/test-run.ts:32-33`
```typescript
const INVALID_NODE_TEXT =
  "A mock does not fit its node. Check the mocks against the node's output.";
```
`web/src/runs/test-run.ts:144-157`
```typescript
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
```
`web/src/runs/TestRunPanel.tsx:31-48`
```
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
```

### Feedback
F-abf6f81d (judge, minor, round 2 of add-web-llm-mocks): put the node text in the message catalogue and delete the two workarounds that fix-1 added.

Design 8 and task 5.1 of add-web-llm-mocks say the invalid-mock text ends "Check the mocks against the node's output." Fix-1 left `RUN_MESSAGES.TEST_MOCK_INVALID` (web/src/runs/messages.ts:8) on "the block's output" and added two copies that patch it:
- `INVALID_NODE_TEXT` in web/src/runs/test-run.ts:32-33, used by `invalidMocks` only when the first problem names a node (test-run.ts:155);
- `MOCK_TEXT_REWRITES` and `llmMockErrors` in web/src/runs/TestRunPanel.tsx:31-48 (called at :143), which replace the old texts with the new ones on the page.

Do:
1. messages.ts: `TEST_MOCK_INVALID` becomes "A mock does not fit its node. Check the mocks against the node's output.".
2. test-run.ts: delete `INVALID_NODE_TEXT`; `invalidMocks` uses the catalogue text for both a named node and an empty node id.
3. TestRunPanel.tsx: delete `MOCK_TEXT_REWRITES` and `llmMockErrors`; call `setSubmitErrors(testRunFormErrors(error))`. The first rewrite ("A block node has no mock...") is already dead: the catalogue's TEST_MOCK_MISSING is the node text.

What the page shows does not change. Existing tests that read this text, and that must keep passing unchanged: web/src/runs/test-run.test.ts "C-c7363684: testRunFormErrors explains missing and invalid mocks" (literal INVALID) and "C-c7363684: testRunFormErrors explains refusals of the engine" (reads RUN_MESSAGES.TEST_MOCK_INVALID, so it follows the catalogue), web/src/runs/mock-missing-text.test.ts, web/src/runs/mock-rows-llm.test.ts and e2e/test_m9_llm_mocks.py. Write the new test against the literal text, not against RUN_MESSAGES.

### When / Then
- **When:** the engine refuses a test run with 422 TEST_MOCK_INVALID and the first problem has an empty node id (nodeId "", reason "schema", detail "/status enum")
- **Then:** testRunFormErrors returns { mocks: "A mock does not fit its node. Check the mocks against the node's output. First problem: mocks (schema /status enum)." }, RUN_MESSAGES.TEST_MOCK_INVALID is "A mock does not fit its node. Check the mocks against the node's output.", and TestRunPanel shows testRunFormErrors' text without rewriting it

### Outcome
<!-- written by the harness -->
Addressed in round 1 at 2bf79f8ee1: web/src/runs/messages.ts:8 sets TEST_MOCK_INVALID to the node text; web/src/runs/test-run.ts deletes INVALID_NODE_TEXT (lines 32-33) and invalidMocks (line ~153) uses the catalogue text for both named and empty node ids; web/src/runs/TestRunPanel.tsx deletes MOCK_TEXT_REWRITES and llmMockErrors (...
