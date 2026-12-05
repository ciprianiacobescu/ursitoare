# Questions — add-fake-llm-cassettes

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
| Q-001 | answered | 2.1 | technical | test/support/fake-llm/sanitise.test.ts:47 |
| Q-002 | answered | 3.1 | ambiguous | Task 3.1 (red) left a clause of C-412aa765 unasserted: the recorded file loads and gives a `recorded` cassette entry |
| Q-003 | accepted | 4.1 | technical | test/support/fake-llm/fake-cassette.test.ts:336 |
| Q-004 | answered | 6.1 | harness | Task 6.1: the pre-satisfied check could not decide |
<!-- l4:index:end -->

---

## Q-001: test/support/fake-llm/sanitise.test.ts:47

- **Status:** answered
- **Escalated by:** the delegate (claude-fable-5-1 via claude-code): The implementer is right that line 47 (sanitise(S1, []) === S1) contradicts the requirement and Z2: S1 holds string values of id/request_id/organization/account and msg_/req_/chatcmpl-/resp_ tokens, which sanitise replaces whatever the secrets list. But the clarifier suggestion (expect S1_SANITISED) is also wrong: S1_SANITISED has "note":"echo REDACTED", and the key "k-rec-6d2f41a7" is only removed as a secret; it matches none of the four token prefixes, so with [] it stays and the corrected assertion would still fail on note. The right fix is option 2 or 3 (a plain text with nothing to redact, as the plan's Z3 "sanitise(text, [])" means), which changes a frozen test file; an answer from me cannot open it and I cannot accept an incorrect suggestion, so a person must apply option 2 or 3.
- **Blocking tasks:** 2.1
- **Kind:** technical
- **Asked:** 2026-12-04T21:56Z by deepseek-free, run r-20261204T2050Z-22ab, task 2.1

### Context
Line 47 asserts sanitise(S1, []) === S1, but S1 contains id/request_id/organization/account keys with string values and msg_/req_/chatcmpl-/resp_ tokens. The requirement says sanitise replaces those string values and id-shaped tokens regardless of secrets, and Z2 in the same file asserts that sanitise('{"id" : 5, "id":null, "id": "x\\"y", "account":{"id":"z"}}', []) does redact ids with empty secrets. The plan's Z3 says sanitise(text, []) (an undefined plain text), not sanitise(S1, []). So a spec-compliant implementation returns S1_SANITISED here, not S1, and line 47 can never pass alongside Z1/Z2.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `test/support/fake-llm/sanitise.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-fake-llm-cassettes`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `test/support/fake-llm/sanitise.test.ts`: replace line 47 `assert.equal(sanitised(S1, []), S1);` with `assert.equal(sanitised(S1, []), S1_SANITISED);`
2. Edit `test/support/fake-llm/sanitise.test.ts`: replace line 47 `assert.equal(sanitised(S1, []), S1);` with `assert.equal(sanitised('{"a":"b"}', []), '{"a":"b"}');`
3. Edit `test/support/fake-llm/sanitise.test.ts`: delete line 47 `assert.equal(sanitised(S1, []), S1);`

### Clarifier suggestion
Edit `test/support/fake-llm/sanitise.test.ts`: replace line 47 `assert.equal(sanitised(S1, []), S1);` with `assert.equal(sanitised(S1, []), S1_SANITISED);`

### Answer
<!-- write below this line -->
Take option 2. Edit `test/support/fake-llm/sanitise.test.ts`: replace line 47 `assert.equal(sanitised(S1, []), S1);` with `assert.equal(sanitised('{"a":"b"}', []), '{"a":"b"}');` and change nothing else in that file.

Why (verified against the spec on this branch): the sanitiser requirement replaces the string values of id, request_id, organization and account and the msg_/chatcmpl-/resp_/req_ tokens whatever the secrets list, and Z2 asserts that with an empty list, so sanitise(S1, []) can never equal S1. test-plan-recorder.md Z3 says sanitise(text, []) of a text with nothing to redact returns it unchanged; option 2 is that row. Option 1 (the clarifier's suggestion) is also wrong: with no secrets the key in "note" is not removed (it matches none of the four token prefixes), so the result is not S1_SANITISED. Option 3 drops the Z3 empty-list check altogether. Z1, Z2, Z4 and Z5/L1 keep the id and token coverage.

---

## Q-002: Task 3.1 (red) left a clause of C-412aa765 unasserted: the recorded file loads and gives a `recorded` cassette entry

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 3.1
- **Kind:** ambiguous
- **Asked:** 2026-12-04T22:51Z by hy4, run r-20261204T2206Z-a724, task 3.1
- **Criteria:** C-412aa765 (test-fake-llm › The loader names the member it rejects › A malformed file is rejected by member)

### Context
The red step of task 3.1 did not assert this clause of C-412aa765, and listed it in `unasserted`:

> the recorded file loads and gives a `recorded` cassette entry

Its reason: The loaded transcript's provenance is asserted, but the cassette entry comes from cassetteOf, which stays a signature stub until task 3.2; asserting it here would fail at task 3.1's green.

The step was not kept. Answer with what the clause means for this task: the value or behaviour the code must have, or that it stays unasserted. The next step of the task reads the answer, and the judge checks the code against it.

### Answer
<!-- write below this line -->
For task 3.1 the clause means only its loader half: loadTranscriptsFrom accepts "recorded" as a valid provenance (the provenance check rejects a value that is neither "documented" nor "recorded", and nothing else), and the returned Transcript carries provenance "recorded" unchanged, so that the file loads to one transcript whose provenance is "recorded". That half is what the red step asserts, and the green of task 3.1 must make it true. The second half, that cassetteOf of that transcript has an entry with provenance "recorded", stays unasserted in task 3.1: tasks.md says cassetteOf stays a stub until task 3.2, and that task replaces the stub with the implementation that copies the transcript's shape and provenance into the entry (spec requirement "A cassette is built from transcripts, one entry each"). Task 3.2's new cassette-of test asserts the cassetteOf half of row L3 beside rows O1 and O2, so the whole clause is proved once task 3.2 is green. Task 3.1 changes nothing in cassette.ts.

---

## Q-003: test/support/fake-llm/fake-cassette.test.ts:336

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 4.1
- **Kind:** technical
- **Asked:** 2026-12-05T02:20Z by hy4, run r-20261205T0038Z-3941, task 4.1

### Context
F3 posts the rule-miss request with `BODY_A` (line 333), whose body has `"stream":true`, then asserts `anthropicText(miss.body) === "from-rule"` (line 336); `anthropicText` (line 156) JSON.parses a buffered Anthropic message. The same test asserts a cassette hit to the same `stream:true` body is SSE via `anthropicDeltas` (line 327). Per the spec a miss without `cassetteOnly` goes on to the rules, and add-fake-llm-provider answers rules in the request's stream mode (see `anthropic.test.ts:199-206`), so this response must be `text/event-stream`. Two bodies differing only in the prompt text cannot be answered in different modes by any conformant implementation; the observed failure is a SyntaxError on `event: mes...`.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `test/support/fake-llm/fake-cassette.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-fake-llm-cassettes`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `test/support/fake-llm/fake-cassette.test.ts`: replace line 336 `assert.equal(anthropicText(miss.body), "from-rule");` with `assert.deepEqual(anthropicDeltas(miss.body).join(""), "from-rule");`
2. Edit `test/support/fake-llm/fake-cassette.test.ts`: change line 333 to `BODY_A.replace("Say hello.", "Say bye.").replace('"stream":true', '"stream":false'),` so the miss is a buffered request that `anthropicText` can parse.

### Clarifier suggestion
Edit `test/support/fake-llm/fake-cassette.test.ts`: replace line 336 `assert.equal(anthropicText(miss.body), "from-rule");` with `assert.deepEqual(anthropicDeltas(miss.body).join(""), "from-rule");`

### Answer
<!-- write below this line -->

---

## Q-004: Task 6.1: the pre-satisfied check could not decide

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 6.1
- **Kind:** harness
- **Asked:** 2026-12-05T04:05Z by deepseek-free, run r-20261205T0223Z-8bdd, task 6.1
- **Criteria:** C-ede0c325 (test-fake-llm › No gate reads a key from the environment › A text scan finds no environment read)

### Context
L4 could not run the pre-satisfied check of task 6.1, so it does not count the failure against the agent: no attempt was used and no profile was escalated.
Why: the zero-value run varies Python files only, and test/support/fake-llm/record-start.test.ts is not a Python file; the base run: its new tests fail against the unit base code only by an error, not by assertion
Runs: test-base-run
Kept real: nothing
Tests: test.support.fake-llm.record-start.test.ts::C-ede0c325 N1 the fake files hold no environment read or API_KEY, test.support.fake-llm.record-start.test.ts::C-ede0c325 N2 the scan names a process env read and an API_KEY

Changes the replay applies (1 files):
    added test/support/fake-llm/record-start.test.ts

Source of the tests (redacted; at most 40 lines each):
test.support.fake-llm.record-start.test.ts::C-ede0c325 N1 the fake files hold no environment read or API_KEY:
    test("C-ede0c325 N1 the fake files hold no environment read or API_KEY", () => {
      assert.deepEqual(envProblems(allSources()), []);
    });
test.support.fake-llm.record-start.test.ts::C-ede0c325 N2 the scan names a process env read and an API_KEY:
    test("C-ede0c325 N2 the scan names a process env read and an API_KEY", () => {
      const files = allSources();
      const cassetteText = `${files["cassette.ts"] ?? ""}\nconst k = process.env.ANTHROPIC_API_KEY;\n`;
      const recordText = `${files["record.ts"] ?? ""}\nconst z = process.env.HOME;\n`;
    
      assert.deepEqual(envProblems({ ...files, "cassette.ts": cassetteText }), [
        "cassette.ts: process.env",
        "cassette.ts: API_KEY",
      ]);
      assert.deepEqual(envProblems({ ...files, "record.ts": recordText }), [
        "record.ts: process.env",
      ]);
    });

Diff of test/support/fake-llm/record-start.test.ts (redacted; at most 40 lines of at most 400 characters shown; a cut says so):
    diff --git a/test/support/fake-llm/record-start.test.ts b/test/support/fake-llm/record-start.test.ts
    new file mode 100644
    index 00000000..8e73da03
    --- /dev/null
    +++ b/test/support/fake-llm/record-start.test.ts
    @@ -0,0 +1,253 @@
    +import assert from "node:assert/strict";
    +import { spawnSync } from "node:child_process";
    +import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
    +import http from "node:http";
    +import { tmpdir } from "node:os";
    +import { join } from "node:path";
    +import { test } from "node:test";
    +import { fileURLToPath } from "node:url";
    +
    +import { recordMain } from "./record.ts";
    +
    +const FOLDER = fileURLToPath(new URL("./", import.meta.url));
    +const RECORD_PATH = fileURLToPath(new URL("./record.ts", import.meta.url));
    +const ENTRY_GUARD = "process.argv[1] === fileURLToPath(import.meta.url)";
    +const KEY = "k-" + "rec-" + "6d2f41a7";
    +
    +const FILES = [
    +  "index.ts",
    +  "server.ts",
    +  "contract.ts",
    +  "cassette.ts",
    +  "transcripts.ts",
    +  "events.ts",
    +  "record.ts",
    +] as const;
    +
    +interface RunResult {
    +  code: number;
    +  stdout: string;
    +  stderr: string;
    +}
    +
    +interface Case {
    +  label: string;
    [cut: 219 more lines; the cut lines are replayed too: the whole change is in `openspec/changes/add-fake-llm-cassettes/.l4/held/6.1-pre_satisfied.patch` on the unit branch]

`accept: <why>` replays exactly the saved change of 1 files (the whole patch is in `openspec/changes/add-fake-llm-cassettes/.l4/held/6.1-pre_satisfied.patch` on the unit branch): the next run applies it, with every guard and gate an agent's changes get, instead of starting an agent. The accept takes effect only through that replay: if the replay fails a gate or the check refutes a criterion, the accept is used up, and a later step that meets the same inconclusive check is held again with a new question. When the check cannot decide again during the replay, the claim is taken (the verifier and the judge see that it was accepted). A criterion that the check shows not to discriminate still fails the attempt.
`retry: <note>` runs the check again, for example after an L4 upgrade; the note reaches the agent.
A person answers; an agent only where `clarifier.answer_by_agents` is true on the base branch.

### Options
1. accept: count these on the evidence of the real run
2. retry: run the check again (after an L4 upgrade or a fix)

### Answer
<!-- write below this line -->
accept: Count N1 and N2 on the evidence of the real run. The criterion they trace, "No gate reads a key from the environment", is a static text requirement over the seven files of test/support/fake-llm/, and the repository already meets it before task 6.1: a grep of the folder finds process.env only on line 14 of record.ts, inside the scaffold's entry block in the form recordMain(process.argv.slice(2), process.env, that the N rows require, and the text API_KEY in none of the seven files. The scaffold stub of record.ts carried that entry block from the milestone scaffold, so no green of this unit can make N1 true that was not already true, which is exactly the pre-satisfied case the exemption describes. N2 keeps the scan honest by asserting that mutated copies of cassette.ts and record.ts are named, so the test is not vacuous. The base run errors rather than asserts because events.ts and the other files of this unit do not exist on the unit base, so the scan's readFileSync throws before any assertion; that is structural and a retry would end the same way. The replay still goes through every red gate at head, where all seven files exist and the R1 to R3 tests of the same file fail by assertion against the recordMain stub.
