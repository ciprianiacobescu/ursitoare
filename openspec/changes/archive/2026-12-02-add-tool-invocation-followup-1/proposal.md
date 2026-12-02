# Proposal: follow-up 1 for add-tool-invocation

## Why
Requested by CiprianSpot, 2026-12-01T20:04:05Z in FB-001 (behaviour, src/interpreter/runtimes/block.ts:95-201): Found by the crypto smoke on the real stack: Hyperliquid answered 500 for GRT; the run's failed step showed policyDecisionId null although its allow decision row exists. The requirement 'Rows carry the decision id' (openspec/specs/interpreter/spec.md:122) says the attempt's final row carries it, and no scenario covers an allowed call that then fails. Likely seam: record the decision right after authorize returns, before the call. Keep every existing test.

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

`add-tool-invocation` was merged, and a person asked for the changes above in its `feedback.md`. This change carries them out; each task names the finding it answers.

## What Changes
- F-addc2f8b: Feedback FB-001 (behaviour): A failed call keeps its allow decision on the step row

## Impact
The code and the tests of `add-tool-invocation`.
