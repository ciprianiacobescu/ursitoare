# Test plan: add-llm-port (part 2: the failure table)

Part 1 is `test-plan.md`; its fixtures hold here. Test file `src/runtimes/llm/port-errors.db.test.ts`, one `rig` for the file, one run per row (`r_f<N>`, created by `rig.runOf`), the user message `U-F<N>` so that a fake rule selects the row. A row's call is `rig.callOf({ runId, lineageId, messages: [{ role: "user", content: "U-F<N>" }], ...over })` through `rig.port.call`. "Row" below means the `llm_call` row of the run; "decisions" means its `policy_decision` rows. Every rejection is checked for the class `InterpreterError`, `message` `llm call failed` (`llm call is not permitted` for a denial), `node` `extract` and the whole `details` by strict equality; no message, detail, `JSON.stringify` of the error, decision row or journal row holds `SECRET-7f3a`. `rig.events` is the order of `check`, `begin`, `sendStream`, `complete` and `fail` calls.

Overrides are functions of the real object (`PortRigOptions`): `call: (real) => ({ gateway: { ...real.gateway, sendStream } })` for a gateway double (its `requestToken` stays real, so a token is issued); `journal: (real) => ({ begin })`. `SSE_ERR` is the body of one Anthropic `error` event, `event: error` and `data: {"type":"error","error":{"type":"overloaded_error","message":"SECRET-7f3a"}}` and a blank line, served as the stream of status 200.

| Row | Setup (over `CALL`) | Result: details; journal row; other |
|---|---|---|
| F1 | fake rule `{ when: { userIncludes: "U-F1" }, reply: { status: 429 } }` | `{ reason: "llm_rate_limited", status: "429" }`; `failed`, `error_code` `LLM_RATE_LIMITED`, `decision_id` the allow row's; 1 allow decision; 1 fake call; events end `["sendStream", "fail"]` |
| F2 | the same with status 500 | `{ reason: "llm_provider_error", status: "500" }`; `failed`, `LLM_PROVIDER_ERROR` |
| F3 | the same with status 401 | `{ reason: "llm_provider_refused", status: "401" }`; `failed`, `LLM_PROVIDER_REFUSED` |
| F4 | `sendStream` rejecting `new Error("offline SECRET-7f3a")` | `{ reason: "llm_unavailable", stage: "send" }`; `failed`, `LLM_UNAVAILABLE`; 0 fake calls |
| F5 | `sendStream` answering status 200 and the body `SSE_ERR` (`cancel` a no-op) | `{ reason: "llm_stream_invalid", cause: "error_event" }`; `failed`, `LLM_STREAM_INVALID` |
| F6 | fake rule answering `{ text: "a\u0000b" }` | `{ reason: "payload_store" }`; `failed`, `RUN_DATA_INVALID`; the request payload is stored and the answer payload is not |
| F7 | `sendStream` answering status 302 and an empty body | `{ reason: "llm_provider_error", status: "302" }`; `failed`, `LLM_PROVIDER_ERROR` |
| F8 | `providers.get` answering null | `{ reason: "llm_provider_not_found" }`; no row; 0 decisions; events `[]` |
| F9 | `providers.get` answering `CLAUDE` with `state: "disabled"` | `{ reason: "llm_provider_refused", cause: "disabled" }`; no row; 0 decisions |
| F10 | `adapters: {}` | `{ reason: "llm_adapter_missing" }`; no row |
| F11 | `resolveProvider` answering null | `{ reason: "llm_credential_missing" }`; no row |
| F12 | `maxTokens: 0` | `{ reason: "llm_request_invalid", field: "maxTokens", cause: "bad_value" }`; no row; 0 decisions; events `[]` |
| F13 | `clock` reading `T0` + 60,001 ms from the moment `journal.begin` (real, wrapped) has returned | `{ reason: "llm_request_invalid", cause: "expired" }`; `failed`, `LLM_REQUEST_INVALID`; 0 fake calls; events `["check", "begin", "fail"]` |
| F14 | `adapters` with an `anthropic` entry whose `build` throws `new LlmError(code, "x", { status: "429", stage: "idle", field: "Bad Field", reason: "r", id: "SECRET-7f3a" })`, once for each of the 12 codes other than `LLM_DENIED` | `{ reason: <code lower-cased>, status: "429", stage: "idle", cause: "r" }` for every code; no row |
| F15 | `begin` rejecting `new JournalError(code, "x", details)` for `JOURNAL_INVALID` (`{ field: "lineageId" }`), `JOURNAL_MISMATCH` (`{ callId: "c" }`), `JOURNAL_SUPERSEDED` (`{ callId: "c" }`), `JOURNAL_NOT_FOUND` (`{ callId: "c" }`) and `JOURNAL_UNAVAILABLE` (`{ reason: "57P01" }`) | `{ reason: "journal_invalid", field: "lineageId" }`, `{ reason: "journal_mismatch" }`, `{ reason: "journal_superseded" }`, `{ reason: "journal_not_found" }`, `{ reason: "journal_unavailable" }`; no row; events `["check", "begin"]` each, so no `fail` call; one allow decision each |
| F16 | `complete` rejecting `new JournalError("JOURNAL_MISMATCH", "x", { callId: "c", field: "request_digest" })` | `{ reason: "journal_mismatch", field: "request_digest" }`; `failed`, `JOURNAL_MISMATCH`; events `["check", "begin", "sendStream", "complete", "fail"]` |
| F17 | `complete` as F16 and `fail` rejecting `new Error("db down SECRET-7f3a")` | the error of F16 unchanged; the row is still `sent` (one `pending` attempt); events end `["complete", "fail"]` |
| F18 | `begin` rejecting `new Error("db password=hunter2 SECRET-7f3a")` | `{ reason: "port_failed" }`; no row; no `hunter2` anywhere |
| F19 | the user message `a\u0000b` | `{ reason: "payload_store" }`; no row; 1 allow decision; events `["check"]`; 0 fake calls |
| F20 | `rig.port.text(a, outcome)` with `responseRef` 64 × `0`; then with the digest `rig.deps.store.putPayload(a, { nope: 1 })` answers | `{ reason: "response_missing" }` both times (`INTERPRETER_LLM_FAILED`, `node` null); no journal call |
| F21 | `schemaAttempt: 0`; then `stepAttempt: 0` (`generation` -1) | `{ reason: "journal_invalid", field: "attempt" }`; then `{ reason: "journal_invalid", field: "generation" }`; no row, no gateway call: `attempt` reaches the gateway tag only when at least 1; 1 allow decision each; events `["check", "begin"]` |

After F1 to F21 the fake has seen 4 calls in all, those of F1, F2, F3 and F6 (the other rows fail before the send or answer through a double), each with `callHeader` `r_f<N>:extract:0:0:1:0`.
