# Questions — add-llm-node-runtimes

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
| Q-001 | answered | 5.1 | harness | Task 5.1: the pre-satisfied check could not decide |
<!-- l4:index:end -->

---

## Q-001: Task 5.1: the pre-satisfied check could not decide

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 5.1
- **Kind:** harness
- **Asked:** 2026-12-09T12:29Z by claude-sonnet, run r-20261209T1011Z-c8da, task 5.1
- **Criteria:** C-d72ff0bf (node-llm › A failing LLM node names a code and a reason and never provider or model text › Failures carry codes and reasons only), C-f61fd05b (node-llm › A visit's calls are bounded by the node's budget › Call and cost budgets stop a visit)

### Context
L4 could not run the pre-satisfied check of task 5.1, so it does not count the failure against the agent: no attempt was used and no profile was escalated.
Why: the zero-value run varies Python files only, and src/interpreter/runtimes/llm.test.ts is not a Python file; the base run: its new tests fail against the unit base code only by an error, not by assertion
Runs: test-base-run
Kept real: nothing
Tests: src.interpreter.runtimes.llm.test.ts::C-d72ff0bf failures carry codes and reasons only, src.interpreter.runtimes.llm.test.ts::C-f61fd05b call and cost budgets stop a visit

Changes the replay applies (1 files):
    modified src/interpreter/runtimes/llm.test.ts

Source of the tests (redacted; at most 40 lines each):
src.interpreter.runtimes.llm.test.ts::C-d72ff0bf failures carry codes and reasons only:
    test("C-d72ff0bf failures carry codes and reasons only", async () => {
      const f1 = await failure(llmExtractRuntime, EX, "llm.extract", [OK], {}, EXTRACT_INPUT);
      assert.equal(f1.error.code, "INTERPRETER_NO_LLM");
      assert.deepEqual(f1.error.details, { reason: "pin_missing", ref: "default@production" });
      assert.equal(f1.port.calls.length, 0);
    
      const noPort = llmServices({ pins: PINS.profiles, inputs: EXTRACT_INPUT });
      await assert.rejects(llmExtractRuntime.execute(EX, stepCtx("llm.extract", "stub"), noPort.services), (e: unknown) => {
        assert.ok(e instanceof InterpreterError);
        assert.equal(e.code, "INTERPRETER_NO_LLM");
        assert.deepEqual(e.details, { reason: "port_missing" });
        return true;
      });
    
      const failing = (base: ScriptedPort, callError: Error | null, textError: Error | null): ScriptedPort => ({
        calls: base.calls,
        call: async (call) => {
          if (callError !== null) throw callError;
          return base.call(call);
        },
        text: async (tenant, outcome) => {
          if (textError !== null) throw textError;
          return base.text(tenant, outcome);
        },
      });
      const exec = async (port: ScriptedPort): Promise<InterpreterError> => {
        const built = llmServices({ port, pins: PINS.profiles, inputs: EXTRACT_INPUT });
        let caught: InterpreterError | undefined = undefined;
        await assert.rejects(llmExtractRuntime.execute(EX, stepCtx("llm.extract", "stub"), built.services), (e: unknown) => {
          assert.ok(e instanceof InterpreterError);
          caught = e;
          return true;
        });
        assert.ok(caught !== undefined);
        return caught;
      };
    
      const f3 = await exec(failing(scriptedPort([OK]), new Error("provider said secret-text"), null));
      assert.equal(f3.code, "INTERPRETER_LLM_FAILED");
      assert.deepEqual(f3.details, { reason: "port_failed" });
    [cut: 19 more lines]
src.interpreter.runtimes.llm.test.ts::C-f61fd05b call and cost budgets stop a visit:
    test("C-f61fd05b call and cost budgets stop a visit", async () => {
      const b1 = await failure(llmExtractRuntime, withBudget({ max_calls: 1 }), "llm.extract", [BAD], PINS.profiles, EXTRACT_INPUT);
      assert.equal(b1.error.code, "INTERPRETER_LLM_BUDGET");
      assert.deepEqual(b1.error.details, { limit: "max_calls" });
      assert.equal(b1.port.calls.length, 1);
    
      const b2 = await failure(
        llmExtractRuntime,
        withBudget({ max_cost_micros: 100 }),
        "llm.extract",
        [{ ...OK, costMicros: 300 }],
        PINS.profiles,
        EXTRACT_INPUT,
      );
      assert.equal(b2.error.code, "INTERPRETER_LLM_BUDGET");
      assert.deepEqual(b2.error.details, { limit: "max_cost_micros", reason: "exceeded" });
      assert.equal(b2.port.calls.length, 1);
    
      const b3 = await failure(
        llmExtractRuntime,
        withBudget({ max_cost_micros: 300 }),
        "llm.extract",
        [{ ...BAD, costMicros: 300 }],
        PINS.profiles,
        EXTRACT_INPUT,
      );
      assert.deepEqual(b3.error.details, { limit: "max_cost_micros", reason: "reached" });
      assert.equal(b3.port.calls.length, 1);
    
      const b4 = await failure(llmExtractRuntime, withBudget({ max_cost_micros: 0 }), "llm.extract", [OK], PINS.profiles, EXTRACT_INPUT);
      assert.equal(b4.error.code, "INTERPRETER_LLM_BUDGET");
      assert.deepEqual(b4.error.details, { limit: "max_cost_micros", reason: "reached" });
      assert.equal(b4.port.calls.length, 0);
    
      const b5 = await run(llmExtractRuntime, withBudget({ max_cost_micros: 100 }), "llm.extract", "stub", [BAD, OK], {
        inputs: EXTRACT_INPUT,
      });
      assert.deepEqual(b5.outcome.output, { vendor: "Acme" });
      assert.equal(b5.port.calls.length, 2);
      assert.equal(b5.outcome.llm?.costMicros, null);
    [cut: 2 more lines]

Diff of src/interpreter/runtimes/llm.test.ts (redacted; at most 40 lines of at most 400 characters shown; a cut says so):
    diff --git a/src/interpreter/runtimes/llm.test.ts b/src/interpreter/runtimes/llm.test.ts
    index 584ffbbe..aedb6c5a 100644
    --- a/src/interpreter/runtimes/llm.test.ts
    +++ b/src/interpreter/runtimes/llm.test.ts
    @@ -362,3 +362,114 @@ test("C-1eb3fd5d a fenced or invalid answer is retried with the error text and t
       assert.deepEqual(r8.error.details, { attempts: "1", path: "/", keyword: "type" });
       assert.equal(r8.port.calls.length, 1);
     });
    +
    +function withBudget(budget: { max_calls?: number; max_cost_micros?: number }): FlowNode {
    +  return { ...(EX as LlmExtractNode), budget } as FlowNode;
    +}
    +
    +const BAD: ScriptedAnswer = { text: '{"vendor":5}' };
    +const OK: ScriptedAnswer = { text: '{"vendor":"Acme"}' };
    +const EXTRACT_INPUT = { text: "Acme invoice" };
    +
    +test("C-f61fd05b call and cost budgets stop a visit", async () => {
    +  const b1 = await failure(llmExtractRuntime, withBudget({ max_calls: 1 }), "llm.extract", [BAD], PINS.profiles, EXTRACT_INPUT);
    +  assert.equal(b1.error.code, "INTERPRETER_LLM_BUDGET");
    +  assert.deepEqual(b1.error.details, { limit: "max_calls" });
    +  assert.equal(b1.port.calls.length, 1);
    +
    +  const b2 = await failure(
    +    llmExtractRuntime,
    +    withBudget({ max_cost_micros: 100 }),
    +    "llm.extract",
    +    [{ ...OK, costMicros: 300 }],
    +    PINS.profiles,
    +    EXTRACT_INPUT,
    +  );
    +  assert.equal(b2.error.code, "INTERPRETER_LLM_BUDGET");
    +  assert.deepEqual(b2.error.details, { limit: "max_cost_micros", reason: "exceeded" });
    +  assert.equal(b2.port.calls.length, 1);
    +
    +  const b3 = await failure(
    +    llmExtractRuntime,
    +    withBudget({ max_cost_micros: 300 }),
    +    "llm.extract",
    +    [{ ...BAD, costMicros: 300 }],
    [cut: 79 more lines; the cut lines are replayed too: the whole change is in `openspec/changes/add-llm-node-runtimes/.l4/held/5.1-pre_satisfied.patch` on the unit branch]

`accept: <why>` replays exactly the saved change of 1 files (the whole patch is in `openspec/changes/add-llm-node-runtimes/.l4/held/5.1-pre_satisfied.patch` on the unit branch): the next run applies it, with every guard and gate an agent's changes get, instead of starting an agent. The accept takes effect only through that replay: if the replay fails a gate or the check refutes a criterion, the accept is used up, and a later step that meets the same inconclusive check is held again with a new question. When the check cannot decide again during the replay, the claim is taken (the verifier and the judge see that it was accepted). A criterion that the check shows not to discriminate still fails the attempt.
`retry: <note>` runs the check again, for example after an L4 upgrade; the note reaches the agent.
A person answers; an agent only where `clarifier.answer_by_agents` is true on the base branch.

### Options
1. accept: count these on the evidence of the real run
2. retry: run the check again (after an L4 upgrade or a fix)

### Answer
<!-- write below this line -->
accept: Count the two tests on the evidence of the real run. The base run cannot fail by assertion for any test of this file: on the unit base the fixture helpers scriptedPort and llmServices are scaffold stubs that throw Error("not implemented"), and the failure helper calls scriptedPort outside any assertion wrapper, so the throw escapes as a plain error before the first assert; the base scaffold of llm.ts also fails lint on an unused import. Neither says anything about the tests. The tests themselves follow rows B1 to B5 and F1 to F6 of the test plan and each assertion is satisfied by a distinct branch of the runtime that task 4.1 already wrote under design decision 1: the max_calls check before a call, the reached check before a call, the exceeded check after a call, unknown cost counting as 0 with a null cost in the outcome, pin_missing with its ref, port_missing, the mapping of a foreign port rejection to port_failed with a fixed message, the pass-through of an InterpreterError from call and from text, and the decided callback. The already-satisfied claim is legitimate because task 4.1 names the whole of design decision 1, which includes the budget checks and failure codes. A retry would be inconclusive again for the same reasons.
