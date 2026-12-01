# Verification: openspec:add-web-tool-trust-followup-1: NEEDS_HUMAN (round 1)

traceability: 18/18 criteria covered by a discriminating test

- Base: `323146c243ff3c8625f7d3e90a3891e81f0c132d`
- Head: `4c8293f5e94402c79f7425cd3b30f8d9af570b64`
- Implementer profiles: deepseek-free
- Judge: beam-judge, 1 call(s), prompt sha256 `4276b60c0248bc061234f233e6ebed9304e1dd103047175e548ea422b8e3ea1f`
- Judge replies of beam-judge (this unit, all rounds): valid 1, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): beam-judge reflection (declared), deepseek-free deepseek (declared)
- Cost: $0.0380

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base merged: main@323146c243 as 4c8293f5e9 (22 commits) |
| 1 | integrity | ok | 340.0 | 11 sub-checks; scope: 13 changed file(s) |
| 2 | build | ok | 35.9 |  |
| 3 | tests | ok | 536.6 |  |
| 4 | traceability | ok | 0.3 | 18/18 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python (the changed Python files are tests or test support: e2e/test_m8_tool_trust_widths.py) |
| 5 | ui test generation | ok | 15.9 | 1 not_testable; 1 not_testable covered by step 4: notes, no hold (L4-VER-067); 11 carried from the base (L4-VER-086); e2e support files shown to the writer: 1 |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: web/src/tools/RegisterPage.tsx, web/src/tools/ReviewSections.tsx, web/src/tools/TrustControls.tsx |
| 8 | s1 judge | ok | 1.3 | 16/18 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 155.8 | 1 call(s) |
| 10 | aggregation | ok | 0.0 | NEEDS_HUMAN |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261130T2003Z-11d3/004-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261130T2003Z-11d3/005-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261130T2003Z-11d3/006-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261130T2003Z-11d3/007-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261130T2003Z-11d3/008-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261130T2003Z-11d3/009-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261130T2003Z-11d3/010-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | ok | 1 test file(s) compared with the base |
| red-green freeze | ok | 1 task(s): red and green compared |
| test path freeze | ok | 1 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: web/src/tools/RegisterPage.tsx, web/src/tools/ReviewSections.tsx, web/src/tools/TrustControls.tsx, web/src/tools/trust-table-widths.test.ts |
| tdd history | ok | 1 task(s); red tests passing at head: step 3 |
| python encoding | ok | 1 Python file(s) added or changed, each read, none declares another encoding |
| pre-existing tests still pass | ok | 3319 of 3319 base tests pass on the unit's code with its 2 test and support files at the base (base: not needed) |

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p | Evidence links |
|---|---|---|---|---|---|---|
| C-9d536467 | web-tools › Trust table controls shrink until their values cannot be read — feedback FB-001 › Trust table controls shrink until their values cannot be read | covered | web.src.tools.trust-table-widths.test.ts::C-9d536467 trust table controls keep a readable minimum width (passed, red_assertion, inadequate) | test_m8_tool_trust_widths::test_register_operation_controls_keep_a_readable_minimum_width[chromium] (no proof that it discriminates (no red, audit or generated record)); test_m8_tool_trust_widths::test_tool_settings_controls_keep_a_readable_minimum_width[chromium] (no proof that it discriminates (no... | 0.91 | - |
| C-03790492 | web-tools › A stored surface is read for trust and the fields a replacement carries › A stored surface gives each tool's trust with the engine's defaults and a malformed one is refused | covered | web.src.tools.trust.test.ts::C-03790492 storedTools gives an empty map and refuses malformed surfaces (ST3, ST4, ST5) (passed, pass_to_pass); web.src.tools.trust.test.ts::C-03790492 storedTools reads MCP tools with the server name (ST2) (passed, pass_to_pass); web.src.tools.trust.test.ts::C-03790492... | - | 0.91 | - |
| C-199d4e64 | web-tools › A stored surface is read for trust and the fields a replacement carries › A retry flag is carried only when the effect is unchanged | covered | web.src.tools.trust.test.ts::C-199d4e64 carriedAfterEffect treats Proposed as write and carries nothing for a changed effect (CA1 to CA10) (passed, pass_to_pass); web.src.tools.trust.test.ts::C-199d4e64 carriedFields carries a retry flag only when the OpenAPI effect is unchanged (CF1 to CF8) (passed... | - | 0.79 | - |
| C-75b3f1d2 | web-tools › An overlay entry holds only the values that differ from the engine's defaults › Overlay entries are built from trust and carried fields, and Replace and Discover prefill them | covered | web.src.tools.trust-overlay.test.ts::C-75b3f1d2 discoverSettings reads the server tool names (DS1 to DS3) (passed, pass_to_pass); web.src.tools.trust-overlay.test.ts::C-75b3f1d2 overlayEntry keeps only non-default members in order (OE1 to OE7) (passed, pass_to_pass); web.src.tools.trust-overlay.test... | - | 0.70 | - |
| C-5367a266 | web-tools › Trusting a result needs the fixed warning and a tick for each tool › The tick list, the refusal text and the fixed names are as the plan says | covered | web.src.tools.trust-ack.test.ts::C-5367a266 AK1 trustAckMissing lists unticked trusted or public keys (passed, pass_to_pass); web.src.tools.trust-ack.test.ts::C-5367a266 AK2 trustAckMissing empty and inherited key (passed, pass_to_pass); web.src.tools.trust-ack.test.ts::C-5367a266 AK3 ackStatus show... | - | 0.91 | - |
| C-315dc330 | web-tools › Changes shows the old and new value of each changed field › Changed values read as fixed lines under their tool | covered | web.src.tools.trust-changes.test.ts::C-315dc330 VL1 each changed field reads as a fixed line under its tool (passed, pass_to_pass); web.src.tools.trust-changes.test.ts::C-315dc330 VL2 an unreadable surface gives an empty map (passed, pass_to_pass); web.src.tools.trust-changes.test.ts::C-315dc330 VL3... | - | 0.79 | - |
| C-1da179fb | web-tools › The OpenAPI forms carry the trust controls and a Replace keeps the stored values › The OpenAPI form sources hold the trust controls and keep the page rules | covered | web.src.tools.trust-pages.test.ts::C-1da179fb the OpenAPI form sources hold the trust controls and keep the page rules (passed, pass_to_pass) | - | 0.87 | - |
| C-f52c8d49 | web-tools › The OpenAPI forms carry the trust controls and a Replace keeps the stored values › An OpenAPI server is registered with a trusted result after a tick | covered | test_m8_tool_trust::test_register_with_a_trusted_result[chromium] (passed, pass_to_pass) | - | 0.48 | - |
| C-3a1c08af | web-tools › The OpenAPI forms carry the trust controls and a Replace keeps the stored values › A Replace keeps the stored trust and needs no tick | covered | test_m8_tool_trust::test_replace_keeps_the_stored_trust[chromium] (passed, pass_to_pass) | - | 0.40 | - |
| C-08abe836 | web-tools › The OpenAPI forms carry the trust controls and a Replace keeps the stored values › A Replace drops a retry flag when the effect changes | covered | test_m8_tool_trust::test_replace_drops_the_retry_flag_on_an_effect_change[chromium] (passed, pass_to_pass) | - | 0.41 | - |
| C-3ad08589 | web-tools › A registration draft becomes the API request or names the field to fix › The three drafts become the registration requests or name the field to fix | covered | web.src.tools.register.test.ts::C-3ad08589 codeRegistration builds one tool without a description and one with it (passed, pass_to_pass); web.src.tools.register.test.ts::C-3ad08589 codeRegistration refuses the input before the output schema (passed, pass_to_pass); web.src.tools.register.test.ts::C-3... | - | - | - |
| C-7b68e67c | web-tools › A registration draft becomes the API request or names the field to fix › A draft with trust and carried fields builds the overlay with only the members that differ | covered | web.src.tools.register-trust.test.ts::C-7b68e67c openApiRegistration builds the overlay from trust and carried fields (RG0, RG1) (passed, pass_to_pass); web.src.tools.register-trust.test.ts::C-7b68e67c openApiRegistration throws RangeError for a data class off the list (RG2) (passed, pass_to_pass) | - | 0.79 | - |
| C-7374d16f | web-tools › Effect settings become the overlay body and a discovery answer names every tool left out › Settings become the body and a discovery is worded with every tool left out | covered | web.src.tools.review-discover.test.ts::C-7374d16f discoverBody builds the overlay body and omits proto entries (B1) (passed, pass_to_pass); web.src.tools.review-discover.test.ts::C-7374d16f discoverBody rejects bad keys, effects, names and too many entries (B2) (passed, pass_to_pass); web.src.tools.... | - | - | - |
| C-cbd5fcec | web-tools › Effect settings become the overlay body and a discovery answer names every tool left out › A settings draft with trust and carried fields builds the overlay body | covered | web.src.tools.review-carried-keys.test.ts::C-cbd5fcec discoverBody keeps a carried-only key beside a skipped tool (DB3) (passed, pass_to_pass); web.src.tools.review-trust.test.ts::C-cbd5fcec review-trust builds the overlay body from trust and carried fields (DB0 to DB6) (passed, pass_to_pass) | - | 0.83 | - |
| C-9da14d6e | web-tools › The server page shows discovery, settings, changes and calls › An MCP server is discovered, given a setting and discovered again | covered | test_l4_c_9da14d6e::test_discovery_settings_and_calls_keeps_trust_out_of_bodies (passed, pass_to_pass); test_m7_tool_review::test_discovery_settings_and_calls[chromium] (passed, pass_to_pass) | - | 0.89 | - |
| C-c8329b48 | web-tools › The server page shows discovery, settings, changes and calls › The Changes list and the Calls table of a drifted server | covered | test_m7_tool_review::test_changes_and_calls_of_a_drifted_server[chromium] (passed, pass_to_pass) | - | 0.61 | - |
| C-c7bb4abe | web-tools › The server page shows discovery, settings, changes and calls › Tool settings carries the trust controls, Discover keeps the stored trust and Changes shows the value lines | covered | web.src.tools.trust-lookup.test.ts::C-f43385f5 C-c7bb4abe RegisterPage.tsx reads trust only through own entries (passed, pass_to_pass); web.src.tools.trust-lookup.test.ts::C-f43385f5 C-c7bb4abe ReplaceSection.tsx reads trust only through own entries (passed, pass_to_pass); web.src.tools.trust-lookup... | - | 0.77 | - |
| C-9bb4c4cf | web-tools › The server page shows discovery, settings, changes and calls › The Tool settings sources hold the trust controls and keep the page rules | covered | web.src.tools.trust-review-pages.test.ts::C-9bb4c4cf the Tool settings sources hold the trust controls and keep the page rules (passed, pass_to_pass) | - | 0.81 | - |

## Evidence

### Needs attention

Nothing needs attention.

### Files

Scope not judged: the spec names no path or module in backticks: nothing to compare against

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: web/src/tools/RegisterPage.tsx, web/src/tools/ReviewSections.tsx, web/src/tools/TrustControls.tsx

### Tests

3473 of 3473 passed, 0 failed, 0 errored, 0 skipped.
3 of 3 new tests passed.

## Generated UI tests

| Criterion | Status | Test | Base | Head | Attempts | Reason | Artefacts |
|---|---|---|---|---|---|---|---|
| C-03790492 | carried | - | - | - | 0 | carried from the base: web.src.tools.trust.test.ts::C-03790492 storedTools gives an empty map and refuses malformed surfaces (ST3, ST4, ST5), web.src.tools.trust.test.ts::C-03790492 storedTools reads MCP tools with the server name (ST2), web.src.tools.trust.test.ts::C-03790492 storedTools reads the ... | - |
| C-199d4e64 | carried | - | - | - | 0 | carried from the base: web.src.tools.trust.test.ts::C-199d4e64 carriedAfterEffect treats Proposed as write and carries nothing for a changed effect (CA1 to CA10), web.src.tools.trust.test.ts::C-199d4e64 carriedFields carries a retry flag only when the OpenAPI effect is unchanged (CF1 to CF8), web.sr... | - |
| C-75b3f1d2 | carried | - | - | - | 0 | carried from the base: web.src.tools.trust-overlay.test.ts::C-75b3f1d2 discoverSettings reads the server tool names (DS1 to DS3), web.src.tools.trust-overlay.test.ts::C-75b3f1d2 overlayEntry keeps only non-default members in order (OE1 to OE7), web.src.tools.trust-overlay.test.ts::C-75b3f1d2 prefill... | - |
| C-5367a266 | carried | - | - | - | 0 | carried from the base: web.src.tools.trust-ack.test.ts::C-5367a266 AK1 trustAckMissing lists unticked trusted or public keys, web.src.tools.trust-ack.test.ts::C-5367a266 AK2 trustAckMissing empty and inherited key, web.src.tools.trust-ack.test.ts::C-5367a266 AK3 ackStatus shown missing message (+7 m... | - |
| C-315dc330 | carried | - | - | - | 0 | carried from the base: web.src.tools.trust-changes.test.ts::C-315dc330 VL1 each changed field reads as a fixed line under its tool, web.src.tools.trust-changes.test.ts::C-315dc330 VL2 an unreadable surface gives an empty map, web.src.tools.trust-changes.test.ts::C-315dc330 VL3 a default written out ... | - |
| C-1da179fb | carried | - | - | - | 0 | carried from the base: web.src.tools.trust-pages.test.ts::C-1da179fb the OpenAPI form sources hold the trust controls and keep the page rules (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-3ad08589 | carried | - | - | - | 0 | carried from the base: web.src.tools.register.test.ts::C-3ad08589 codeRegistration builds one tool without a description and one with it, web.src.tools.register.test.ts::C-3ad08589 codeRegistration refuses the input before the output schema, web.src.tools.register.test.ts::C-3ad08589 codeReplacement... | - |
| C-7b68e67c | carried | - | - | - | 0 | carried from the base: web.src.tools.register-trust.test.ts::C-7b68e67c openApiRegistration builds the overlay from trust and carried fields (RG0, RG1), web.src.tools.register-trust.test.ts::C-7b68e67c openApiRegistration throws RangeError for a data class off the list (RG2) (the scenario and these ... | - |
| C-7374d16f | carried | - | - | - | 0 | carried from the base: web.src.tools.review-discover.test.ts::C-7374d16f discoverBody builds the overlay body and omits proto entries (B1), web.src.tools.review-discover.test.ts::C-7374d16f discoverBody rejects bad keys, effects, names and too many entries (B2), web.src.tools.review-discover.test.ts... | - |
| C-cbd5fcec | carried | - | - | - | 0 | carried from the base: web.src.tools.review-carried-keys.test.ts::C-cbd5fcec discoverBody keeps a carried-only key beside a skipped tool (DB3), web.src.tools.review-trust.test.ts::C-cbd5fcec review-trust builds the overlay body from trust and carried fields (DB0 to DB6) (the scenario and these tests... | - |
| C-9bb4c4cf | carried | - | - | - | 0 | carried from the base: web.src.tools.trust-review-pages.test.ts::C-9bb4c4cf the Tool settings sources hold the trust controls and keep the page rules (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-9d536467 | not_testable | - | - | - | 1 | The Register operations table and Tool settings table need seeded data and routes that the supplied e2e files and page snapshot don't show, so a reliable browser test can't be written.; covered by step 4: web.src.tools.trust-table-widths.test.ts::C-9d536467 trust table controls keep a readable minim... | - |

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-9d536467 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-03790492 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-199d4e64 | ok | 0.790 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-75b3f1d2 | ok | 0.700 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-5367a266 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-315dc330 | ok | 0.790 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-1da179fb | ok | 0.870 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f52c8d49 | ok | 0.480 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3a1c08af | ok | 0.400 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-08abe836 | ok | 0.410 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3ad08589 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-7b68e67c | ok | 0.790 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-7374d16f | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-cbd5fcec | ok | 0.830 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9da14d6e | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c8329b48 | ok | 0.610 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c7bb4abe | ok | 0.770 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9bb4c4cf | ok | 0.810 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-9d536467 | web-tools › Trust table controls shrink until their values cannot be read — feedback FB-001 › Trust table controls shrink until their values cannot be read | pass | needs_human | uncovered: the tests that trace it are inadequate or did not pass |
| C-03790492 | web-tools › A stored surface is read for trust and the fields a replacement carries › A stored surface gives each tool's trust with the engine's defaults and a malformed one is refused | pass | pass | the judge passed it and a discriminating test passes |
| C-199d4e64 | web-tools › A stored surface is read for trust and the fields a replacement carries › A retry flag is carried only when the effect is unchanged | pass | pass | the judge passed it and a discriminating test passes |
| C-75b3f1d2 | web-tools › An overlay entry holds only the values that differ from the engine's defaults › Overlay entries are built from trust and carried fields, and Replace and Discover prefill them | pass | pass | the judge passed it and a discriminating test passes |
| C-5367a266 | web-tools › Trusting a result needs the fixed warning and a tick for each tool › The tick list, the refusal text and the fixed names are as the plan says | pass | pass | the judge passed it and a discriminating test passes |
| C-315dc330 | web-tools › Changes shows the old and new value of each changed field › Changed values read as fixed lines under their tool | pass | pass | the judge passed it and a discriminating test passes |
| C-1da179fb | web-tools › The OpenAPI forms carry the trust controls and a Replace keeps the stored values › The OpenAPI form sources hold the trust controls and keep the page rules | pass | pass | the judge passed it and a discriminating test passes |
| C-f52c8d49 | web-tools › The OpenAPI forms carry the trust controls and a Replace keeps the stored values › An OpenAPI server is registered with a trusted result after a tick | pass | pass | the judge passed it and a discriminating test passes |
| C-3a1c08af | web-tools › The OpenAPI forms carry the trust controls and a Replace keeps the stored values › A Replace keeps the stored trust and needs no tick | pass | pass | the judge passed it and a discriminating test passes |
| C-08abe836 | web-tools › The OpenAPI forms carry the trust controls and a Replace keeps the stored values › A Replace drops a retry flag when the effect changes | pass | pass | the judge passed it and a discriminating test passes |
| C-3ad08589 | web-tools › A registration draft becomes the API request or names the field to fix › The three drafts become the registration requests or name the field to fix | pass | pass | the judge passed it and a discriminating test passes |
| C-7b68e67c | web-tools › A registration draft becomes the API request or names the field to fix › A draft with trust and carried fields builds the overlay with only the members that differ | pass | pass | the judge passed it and a discriminating test passes |
| C-7374d16f | web-tools › Effect settings become the overlay body and a discovery answer names every tool left out › Settings become the body and a discovery is worded with every tool left out | pass | pass | the judge passed it and a discriminating test passes |
| C-cbd5fcec | web-tools › Effect settings become the overlay body and a discovery answer names every tool left out › A settings draft with trust and carried fields builds the overlay body | pass | pass | the judge passed it and a discriminating test passes |
| C-9da14d6e | web-tools › The server page shows discovery, settings, changes and calls › An MCP server is discovered, given a setting and discovered again | pass | pass | the judge passed it and a discriminating test passes |
| C-c8329b48 | web-tools › The server page shows discovery, settings, changes and calls › The Changes list and the Calls table of a drifted server | pass | pass | the judge passed it and a discriminating test passes |
| C-c7bb4abe | web-tools › The server page shows discovery, settings, changes and calls › Tool settings carries the trust controls, Discover keeps the stored trust and Changes shows the value lines | pass | pass | the judge passed it and a discriminating test passes |
| C-9bb4c4cf | web-tools › The server page shows discovery, settings, changes and calls › The Tool settings sources hold the trust controls and keep the page rules | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, deterministic] a test is ignored as evidence (criterion C-9d536467): test_m8_tool_trust_widths::test_register_operation_controls_keep_a_readable_minimum_width[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-9d536467): test_m8_tool_trust_widths::test_tool_settings_controls_keep_a_readable_minimum_width[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-9d536467): The end-to-end test test_m8_tool_trust_widths::test_register_operation_controls_keep_a_readable_minimum_width[chromium], test_m8_tool_trust_widths::test_tool_settings_controls_keep_a_readable_minimum_width[chromium] traces criterion C-9d536467 (web-tools › Trust table controls shrink until their values cannot be read — feedback FB-001 › Trust table controls shrink until their values cannot be read), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-03790492): No end-to-end test traces criterion C-03790492 (web-tools › A stored surface is read for trust and the fields a replacement carries › A stored surface gives each tool's trust with the engine's defaults and a malformed one is refused); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-199d4e64): No end-to-end test traces criterion C-199d4e64 (web-tools › A stored surface is read for trust and the fields a replacement carries › A retry flag is carried only when the effect is unchanged); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-75b3f1d2): No end-to-end test traces criterion C-75b3f1d2 (web-tools › An overlay entry holds only the values that differ from the engine's defaults › Overlay entries are built from trust and carried fields, and Replace and Discover prefill them); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-5367a266): No end-to-end test traces criterion C-5367a266 (web-tools › Trusting a result needs the fixed warning and a tick for each tool › The tick list, the refusal text and the fixed names are as the plan says); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-315dc330): No end-to-end test traces criterion C-315dc330 (web-tools › Changes shows the old and new value of each changed field › Changed values read as fixed lines under their tool); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-1da179fb): No end-to-end test traces criterion C-1da179fb (web-tools › The OpenAPI forms carry the trust controls and a Replace keeps the stored values › The OpenAPI form sources hold the trust controls and keep the page rules); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-3ad08589): No end-to-end test traces criterion C-3ad08589 (web-tools › A registration draft becomes the API request or names the field to fix › The three drafts become the registration requests or name the field to fix); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-7b68e67c): No end-to-end test traces criterion C-7b68e67c (web-tools › A registration draft becomes the API request or names the field to fix › A draft with trust and carried fields builds the overlay with only the members that differ); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-7374d16f): No end-to-end test traces criterion C-7374d16f (web-tools › Effect settings become the overlay body and a discovery answer names every tool left out › Settings become the body and a discovery is worded with every tool left out); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-cbd5fcec): No end-to-end test traces criterion C-cbd5fcec (web-tools › Effect settings become the overlay body and a discovery answer names every tool left out › A settings draft with trust and carried fields builds the overlay body); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-9bb4c4cf): No end-to-end test traces criterion C-9bb4c4cf (web-tools › The server page shows discovery, settings, changes and calls › The Tool settings sources hold the trust controls and keep the page rules); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, judge] Width unit test is a source guard rather than a measurement (criterion C-9d536467): web/src/tools/trust-table-widths.test.ts checks class names and tokens but does not measure rendered widths; the observable width check is covered by the passing e2e tests.
- [minor, judge] Unpinned Tool settings width at 1366x860 (spec gap) (criterion C-9d536467): The scenario pins Tool settings widths only at 390x844, while the committed classes also enforce the 128 px minimum at 1366x860.
- [minor, judge] the judge called a test inadequate (criterion C-9d536467): web.src.tools.trust-table-widths.test.ts::C-9d536467 trust table controls keep a readable minimum width

## Feedback

- FB-001: judged addressed, pending a PASS round: web/src/tools/TrustControls.tsx DataClassSelect className min-w-32; web/src/tools/RegisterPage.tsx Effect select className min-w-32; web/src/tools/ReviewSections.tsx Tool name and Effect selects className min-w-32

## New tests (red then green, `task.red_ok` in the ledger)

- `web.src.tools.trust-table-widths.test.ts::C-9d536467 trust table controls keep a readable minimum width` (task 1.1): passed
