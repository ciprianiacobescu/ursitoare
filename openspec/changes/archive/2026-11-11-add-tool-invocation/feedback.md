# Feedback — add-tool-invocation

<!-- l4:feedback v1
Ask for changes here while the unit's branch is open. The easy way is `l4 feedback add` (see `l4 feedback --help`).
An item is read only when its **Status** is `submitted`; `draft` items wait and `withdrawn` items are ignored.
Kinds: refactor · duplication · tests · config · behaviour (see docs/feedback.md).
Do not change item IDs. Commit and push to the l4/… branch: the harness takes submitted items at its next
verification round, turns them into a fix unit and checks that each one was addressed. -->

<!-- l4:feedback-index:start -->
| ID | Status | Kind | Where | Feedback |
|----|--------|------|-------|----------|
| FB-001 | addressed | behaviour | src/interpreter/runtimes/block.ts:95 | A failed call keeps its allow decision on the step row |
<!-- l4:feedback-index:end -->

---

## FB-001: A failed call keeps its allow decision on the step row

- **Status:** addressed
- **Kind:** behaviour
- **Where:** `src/interpreter/runtimes/block.ts:95-201`
- **Lesson:** no
- **By:** CiprianSpot, 2026-12-01T20:04:05Z

### Code
```typescript
      const answer = await authorizeOf(call);
      const invokeCtx: StepContext =
        answer === undefined ? ctx : { ...ctx, authorization: answer };
      let result;
      try {
        result = await services.invoker.invoke(call, invokeCtx);
      } catch (error) {
        throw mapFailure(error, nodeId, "invoke");
      }
      return answer === undefined
        ? { output: result.output }
        : { output: result.output, decisionId: answer.decisionId };
    };

    if (def.effect === "read") {
      const authorized = services.invoker.authorize !== undefined;
      const step = await services.ops.runStep<JsonValue>(nodeId, async () => {
        let produced: JsonValue;
        let decisionId: string | null = null;
        if (hooks === undefined) {
          const read = await readCall(prepare());
          produced = read.output;
          decisionId = read.decisionId ?? null;
        } else {
          const pre = await hooks.pre(resolveArgs());
          if (pre.action === "skip") {
            produced = pre.output;
          } else {
            const read = await readCall(build(pre.input as JsonValue));
            produced = read.output;
            decisionId = read.decisionId ?? null;
          }
        }
        checkOutput(produced);
        let value = produced;
        if (hooks !== undefined) {
          const posted = (await hooks.post({ output: produced, outcome: null, next: node.next ?? null }))
            .output as JsonValue;
          checkOutput(posted);
          value = posted;
…
```

### Feedback
Found by the crypto smoke on the real stack: Hyperliquid answered 500 for GRT; the run's failed step showed policyDecisionId null although its allow decision row exists. The requirement 'Rows carry the decision id' (openspec/specs/interpreter/spec.md:122) says the attempt's final row carries it, and no scenario covers an allowed call that then fails. Likely seam: record the decision right after authorize returns, before the call. Keep every existing test.

### When / Then
- **When:** a block node's call is authorized (an allow decision row is written for it) and the call then fails before the node's step returns: an upstream HTTP 5xx, a not_json body, a token or send failure, or an output that fails the block's schema
- **Then:** the node's final failed step row carries that node's allow decision id as policyDecisionId, as a completed row and a denied row do; the INTERPRETER_TOOL_FAILED error details stay { stage, reason?, status? } with no decisionId added; a hook decision never becomes the row's id; a replay writes the same id

### Outcome
<!-- written by the harness -->
Addressed in round 1 at e9bc0ebed7: src/interpreter/runtimes/block.ts adds rememberDecision(answer?.decisionId) immediately after authorizeOf (readCall hunk + effect authorize hunk) so the decision is recorded before the call, and src.interpreter.failed-decision-rows.test.ts::C-197127ad tests all passed on the gate report.
