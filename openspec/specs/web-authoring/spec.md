# web-authoring Specification

## Purpose
The "Describe a flow" panel of the flow editor: a person describes a flow, the panel posts the author's rounds (`add-author-rounds`) one at a time, shows each and puts the draft the server saved into the editor, never other text. The journey `e2e/test_m10_assist.py` proves M10 in a browser.

## Requirements

### Requirement: A round view is parsed strictly and posted with its own key
`parseRound(raw)` SHALL give the `AuthorRoundView` of the author routes as an `AuthorRoundRow`, and `null` for a value that is not a record, lacks a member, has a member of the wrong type or outside its enumeration (`state`: `open`, `converged`, `exhausted`, `ended`; `outcome`: `clean`, `errors`, `denied`, `provider_error`, `abandoned`; a finding `layer`: `L1`, `L2`, `L3`, `H`, `LINT`), has a `round` outside 1 to `maxRounds` or a list over 200 items; unknown members are ignored. `postRequest(api, body, key)` SHALL post `{ flowId, description }` to `/author-requests` and `postRound(api, requestId, key)` SHALL post `{}` to `/author-requests/<requestId>/rounds`, each with the header `Idempotency-Key`; each SHALL reject with `RangeError` and no request for a blank key, a flow id outside `^[a-z][a-z0-9]*(-[a-z0-9]+)*$` or a request id outside `^author_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`, and with `ApiRequestError` 200 `INVALID_RESPONSE` for an answer `parseRound` refuses.

#### Scenario: Strict parsing
- **WHEN** `parseRound` gets `ROW1`, `ROW1` with an extra member `x: 1`, `ROW1` with `round` `"1"`, without `errors`, with `outcome` `maybe`, with an error whose `layer` is `L9`, with `capabilities.reads_private` `"yes"`, then `null` and `[]` (test-plan.md § Fixtures)
- **THEN** the results are `ROW1`, `ROW1` without `x`, and `null` seven times

#### Scenario: The posts use their routes, bodies and keys
- **WHEN** `postRequest(api, { flowId: "ap-limit-check", description: D1 }, "k1")` and `postRound(api, RID, "k2")` run over a recording api that answers `ROW1`, then with the flow id `Bad Id`, the key `" "`, the request id `author_x`, and an answer `{ junk: 1 }`
- **THEN** the calls are `{ path: "/author-requests", body: { flowId: "ap-limit-check", description: D1 }, opts: { headers: { "Idempotency-Key": "k1" } } }` and the same with the path `/author-requests/<RID>/rounds`, body `{}` and key `k2`, each resolving to `ROW1`; the three bad inputs each reject `RangeError` with no call; the junk answer rejects `ApiRequestError` 200 `INVALID_RESPONSE`

### Requirement: The loop posts the next round while errors remain, at most five, and Stop ends it
`nextStep(row, stopped)` SHALL be `continue` only when `outcome` is `errors`, `state` is `open`, `round` is below `maxRounds` and `stopped` is false. `runRounds(api, input, control)` SHALL post round 1, then each next round while `nextStep` says `continue`, call `control.onRound` with every row, take a fresh key from `control.newKey()` for each post, and repeat a post once with the same key after a failure that had no HTTP answer (`ApiRequestError` status 0, code `NETWORK_ERROR`); any other error, or a second failure, ends the loop and is returned with the rounds so far. `finalRound(rounds)` SHALL be the last round with `draft` set to the latest saved draft of the request, and `endText(row, stopped)` the closing sentence of that row.

#### Scenario: Rounds follow while errors remain
- **WHEN** `nextStep` gets `ROW(1)` (`errors`, `open`, round 1 of 5) with `stopped` false and true, `ROW(5)` (`exhausted`), `ROW2` (`clean`, `converged`), `DENIED` and `PROVIDER`; and `runRounds` runs over the answers `[ROW1, ROW2]`, over `ROW(1)` to `ROW(5)`, over `[ROW(1)]` with `stopped()` true after the first round, and over `[DENIED]` (test-plan.md § Loop rows)
- **THEN** the steps are `continue`, `stop`, `stop`, `stop`, `stop`, `stop`; the first run makes two posts, `/author-requests` then `/author-requests/<id>/rounds`, with the keys `k1` and `k2` and passes `[ROW1, ROW2]` to `onRound` in order; the second makes five posts and never a sixth; the third and fourth make one; each returns `error` `null`

#### Scenario: A network failure repeats the same key once
- **WHEN** `runRounds` runs over a first post that throws `ApiRequestError(0, "NETWORK_ERROR", "m")` and then answers `ROW2`; over two such throws; and over `ApiRequestError(500, "INTERNAL", "m")`
- **THEN** the first makes two posts with the same key `k1` and returns `[ROW2]`; the second makes two posts with `k1` and returns no rounds and the second error; the third makes one post and returns that error

#### Scenario: Each ending has its sentence
- **WHEN** `endText` runs on `ROW2` (version 2, `validated`), on a round 5 `exhausted` with a draft and with `draft` null, on `DENIED` (decision `dec_1`), on `PROVIDER` (`errorCode` `LLM_PROVIDER_ERROR`), on `ROW(1)` with `stopped` true and with `draft` null, and on `ABANDONED` (round 2, `open`); and `finalRound` on `[ROW(1), { ...ROW(2), draft: null }]` and on `[]`
- **THEN** the texts are `Draft ready: version 2 (validated). It is in the editor.`; `No clean draft after 5 rounds. The last draft is in the editor with its problems.`; `No clean draft after 5 rounds. No draft was saved.`; `The model call was refused. Policy decision dec_1.`; `The model call failed (LLM_PROVIDER_ERROR). Try again later.`; `Stopped after round 1. The latest draft is saved as version 1.`; `Stopped after round 1. No draft was saved.`; `Round 2 did not finish. Describe the flow again to start a new request.`; `finalRound` is round 2 with the draft of round 1, then `null`

### Requirement: Rounds read as lines, errors as fixed texts and the description is checked first
`roundLines(row)` SHALL give `Round <n> of <max>: <summary>` (`no problems`; `<e> error(s), <l> lint finding(s)`; `the model call was refused`; `the model call failed`; `the round did not finish`), one line `<code> <where>: <message>` per error (`where` is the path, `(document)` for an empty one), the line `Policy lint` and one such line per lint finding when there are any, `<n> warning(s): <codes>` for warnings, one line `<Label>: <sites>` per true capability (`Reads untrusted data`, `Reads private data`, `Can send or pay`; the `at` of each evidence site joined by `, `) and `Some findings are not shown.` when `truncated`. `assistErrorMessage(error)` SHALL give a fixed text per code and refusal reason and never the server's message. `checkDescription(text)` SHALL refuse a text with no non-blank character, one over 8,000 code points and one holding U+0000.

#### Scenario: A round reads as lines
- **WHEN** `roundLines` runs on `ROW1`, `ROW2` and `{ ...ROW1, outcome: "denied", errors: [], lint: [], capabilities: null, warnings: [W1], truncated: true }`
- **THEN** the first is `Round 1 of 5: 1 error, 1 lint finding`, `L2_UNKNOWN_BLOCK /nodes/lookup/uses: block "crm.lookup_account@1" is not in the catalogue`, `Policy lint`, `LINT_NO_GRANT /nodes/lookup/uses: block "crm.lookup_account@1" has no grant for your roles or your user; ask an administrator for a grant`, then `Reads untrusted data: /nodes/lookup/uses`, `Reads private data: /nodes/lookup/uses, /nodes/check/context/0` and `Can send or pay: /nodes/lookup/uses`; the second is `Round 2 of 5: no problems` and `Reads private data: /nodes/check/context/0`; the third is `Round 1 of 5: the model call was refused`, `1 warning: W_LETHAL_TRIFECTA` and `Some findings are not shown.`

#### Scenario: Errors are fixed texts
- **WHEN** `assistErrorMessage` gets each error of test-plan.md § Error rows (every message in them is `sk-secret`)
- **THEN** each text is its row's: the six reasons of 422 `OPERATION_REFUSED` (`author_alias_unconfigured` names `details.alias`, or `author` when it is absent or not `^[a-z][a-z0-9_-]{0,63}$`; an unknown reason or `__proto__` gives `The engine refused this operation.`), 403 `FORBIDDEN` ending `Decision id: dec_1`, 503 `EGRESS_UNAVAILABLE`, 409 `IDEMPOTENCY_IN_PROGRESS`, 422 `IDEMPOTENCY_KEY_REUSED`, and the kit texts for 404, 400, 503 `AUTHZ_UNAVAILABLE` and a plain `Error`; no text holds `sk-secret`

#### Scenario: The description is checked first
- **WHEN** `checkDescription` gets `""`, `"   "`, a text of 8,000 code points, one of 8,001, `"a\u0000b"` and `D1`
- **THEN** the results are `Describe the flow first.` twice, `{ ok: true }`, `The description is over 8,000 characters. Shorten it.`, `The description cannot hold a null character.` and `{ ok: true }`

### Requirement: The panel loads only text the server saved and never over unsaved edits
After the loop the panel SHALL read the text of the draft through `loadVersion` by the `draft.hash` of `finalRound` and hand it to the seam's `setText` with that version. `draftPlacement(row, dirty)` SHALL be `none` when the row has no draft, `load` when the editor is not dirty and `hold` when it is; on `load` the panel calls `setText` at once, on `hold` it shows `heldText(row)` (`The draft is saved as version <n>. Your editor has unsaved changes.`) and a button `Load the draft` that alone calls `setText`. After every loop it calls the seam's `refreshVersions`.

#### Scenario: The placement follows the draft and the editor
- **WHEN** `draftPlacement` runs on `ROW2` and on `{ ...ROW2, draft: null }` with `dirty` false and true, and `heldText` on `ROW2`
- **THEN** the results are `load`, `hold`, `none`, `none` and `The draft is saved as version 2. Your editor has unsaved changes.`

#### Scenario: The mocked panel loops, stops and keeps unsaved edits
- **WHEN** `e2e/test_m10_assist_panel.py` runs its four tests with mocked answers (test-plan-browser.md § Panel): two rounds into a clean editor; Stop pressed while round 1 is in flight; an editor with unsaved edits; a refused round after a network failure
- **THEN** the first shows round 1, then with no click round 2, `Draft ready: version 2 (validated). It is in the editor.` and the editor status `Version 2 saved and validated.` after exactly two posts with different keys; the second makes one post and shows `Stopped after round 1. The latest draft is saved as version 1.`; the third shows the held text and the button, and pressing it gives that editor status; the fourth sends the first post twice with the same key, then shows the fixed text of the refusal and no `sk-secret`

### Requirement: The Describe panel is a side panel for readers who hold author_flow
`web/src/features/71-flow-editor.tsx` SHALL register the panel above its `feature` marker with `id` `describe`, `title` `Describe a flow`, `capability` `author_flow` and `placement` `side`, from the constants of `DESCRIBE_PANEL`, so it comes first in the side column; the panel files SHALL hold no inline style, raw HTML or storage use. A reader without `author_flow` SHALL see neither the section nor its jump link (the gate is that of `add-editor-panel-seam`; the journey shows it for the approver).

#### Scenario: The sources hold the registration and the rules
- **WHEN** `assist-sources.test.ts` reads `71-flow-editor.tsx`, `DescribePanel.tsx` and the `.ts` files of `web/src/assist/`
- **THEN** the registration holds `DESCRIBE_PANEL.id`, `DESCRIBE_PANEL.title`, `DESCRIBE_PANEL.capability` and `placement: "side"` before `export const feature`, `DESCRIBE_PANEL` is `{ id: "describe", title: "Describe a flow", capability: "author_flow" }`, `DescribePanel.tsx` holds `runRounds(`, `loadVersion(`, `crypto.randomUUID()` and `<Form`, and no file holds `style=`, `dangerouslySetInnerHTML`, `innerHTML`, `localStorage`, `sessionStorage` or `console.`; the five scanners of `web/src/ui/rules.ts` and `web/src/kit/contrast.ts` give `[]` on the `.tsx`

### Requirement: The author alias is set on both stack profiles
Part `67-author` SHALL give the fake profile's engine `URSITOARE_AUTHOR_MODEL_ALIAS` `haiku-fast`, and `deploy/compose.e2e.yaml` the stack profile's `ursitoare` service, the alias that part `66-models` and `ensure_models` create.

#### Scenario: The author part names the alias
- **WHEN** `author-part.test.ts` starts `authorPart`, reads `loadAuthorConfig(handle.env)`, runs `discoverParts()` and reads `parts/67-author.ts`
- **THEN** `handle.env` is `{ URSITOARE_AUTHOR_MODEL_ALIAS: "haiku-fast" }`, the config is `{ modelAlias: "haiku-fast" }`, `author` is listed after `models` and before `internal`, and the trimmed file is `export { authorPart as part } from "../author-part.ts";`

### Requirement: The M10 journey proves describe, draft, fact and refusal in a browser
`e2e/test_m10_assist.py` SHALL run on both profiles: the admin registers the private fact `resource://policies/ap-limits` through the Context sources page; an author describes a flow with the marker `M10-JOURNEY-ASSIST`; round 1 fails `L2_UNKNOWN_BLOCK`, round 2 is clean with a `context` entry; the draft is saved with `requested_by` the author, state `validated`, never `published`; a dry run (mode `stub`, which reaches the real LLM port) shows the fake LLM matched on the fact's text; the approver sees no panel. It SHALL write ten screenshots at 1366x860 and 390x844 to a directory it prints, then print `m10-assist: ok`.

#### Scenario: The journey text is the shipped data
- **WHEN** `test/support/m10-journey-text.test.ts` reads `e2e/test_m10_assist.py` with `pythonStringConstant`
- **THEN** `DESCRIPTION`, `FACT_URI`, `FACT_TEXT` and `FLOW_ID` equal `AUTHOR_DESCRIPTION`, `AP_LIMIT_URI`, `AP_LIMIT_FACT_TEXT` and `AUTHOR_FLOW_ID`; a source defining one twice gives `null`; the source holds no `time.sleep`, no `wait_for_timeout`, no `networkidle` and no `pytest.skip`

#### Scenario: The journey passes on the fake profile
- **WHEN** steps 1 to 8 of test-plan-browser.md § Journey run on the fake profile (parts `65`, `66` and `67`)
- **THEN** the Policies page reads `1 grant change is not deployed.`, then `All grant changes are deployed.`; the source panel shows `Tokens` `15`; the panel shows round 1 (`L2_UNKNOWN_BLOCK` and `LINT_NO_GRANT` at `/nodes/lookup/uses`), then round 2 (no finding, `Reads private data: /nodes/check/context/0`) and `Draft ready: version 2 (validated). It is in the editor.`; versions 1 (`draft`) and 2 (`validated`) both have `requestedBy` alice and none is `published`; the dry run ends `completed` with `"limit": 7500` in the Output of `check`, which only rule `extract-fact-ap-limit` answers; bob has no section "Describe a flow"; every page passes `assert_accessible` and `assert_layout` at both widths, `watch_csp` finds nothing and ten screenshots exist

#### Scenario: The journey runs on the stack profile against the real broker, vault and proxy
- **WHEN** the delegate's stack run runs `e2e/test_m10_assist.py` on the stack profile, where `ensure_models(page, e2e_profile, key)` creates the provider, key, alias, `default@production` and the alias grant through the pages and the author's and the dry run's calls travel through the real broker, vault and proxy to `llm.fake.test`
- **THEN** steps 1 to 8 pass as on the fake profile, each author round finishes within the gateway's 45 s header and 150 s stream budgets, no page, screenshot name or printed line holds a provider key, and the last statement prints `m10-assist: ok`; **STACK-ONLY:** the proof is the delegate's run (test-plan.md § STACK-ONLY)
