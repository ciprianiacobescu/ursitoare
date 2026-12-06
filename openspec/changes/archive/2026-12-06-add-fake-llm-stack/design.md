## Context

U62 gives a loopback fake of four LLM wire shapes. The stack run (M8: `scripts/stack-e2e.sh`, project `ursitoare-e2e`) puts fakes in one `fakes` container behind the real proxy, reached as `<name>.fake.test` through network aliases and a test CA. This unit adds `llm` to those fakes, a part that does the same in the in-process fake profile, the built-in rules the journeys use, and the two tool servers `rf-1-core` binds. `test/support/` and `deploy/compose.e2e.yaml` are the files; nothing is in `src/`. The exit-11 ladder that streams through this fake is `add-exit11-ladder` (U62d), the next unit.

## Decisions

1. **The fallback is six deltas.** The knob rule of U62 is `n = max(1, min(chunks, code points))`, so a text of two characters would give two deltas whatever `chunks` says. `STACK_LLM_FALLBACK` is `fake reply from the stack`: 25 code points, deltas of 5, 4, 4, 4, 4, 4, and 12 Anthropic events (n + 6). With a 250 ms cadence between events the first delta to the last is 1250 ms and the whole answer about 2.8 s.
2. **Rules.** The four extractions match the invoice id in the user message (the text `invoices.get@1` returns carries `INVOICE INV-100N`); amounts are numbers, currencies as the fixtures write them. `decide-default` matches `outcome` in the system text. The list order is the match order; U68b appends its injected-invoice rule after the five, so a later rule never shadows these.
3. **The part** copies `tools-part.ts`: `start` needs the egress part, registers `llm.fake.test` and closes the fake when registering throws; `llmApi` finds the handle or the map it started in. `beforeReset` resets the fake (calls, counters, defaults). Part `66` (U67d) seeds the provider rows; this part seeds nothing.
4. **Overlay.** `deploy/compose.e2e.yaml` gets `llm.fake.test` as the fourth alias, `FAKE_HOSTS` the fourth name, and `overlayProblems` (`project.ts:167`) asks for four aliases; without that edit a deleted alias would not be reported, and the frozen row O5 (which pops the last alias) would see `llm` and not `echo`. `fakeRoute` accepts `llm`; `startStackFakes` starts `startFakeLlm` unless `upstreams.llm` is given, so the container's `fakes-main.ts` entry needs no change. `COPY . .` of the runner image carries `test/support/fake-llm/`.
5. **Seeds.** Both seeds register `invoices` (`invoices.get@1`) and `erp` (`erp.lookup_vendor@1`, `erp.create_payment@1`) as `pending`, after `acme` and with the same guard (tenants routed to the fake issuer; stack profile: as `carol`). A tool binds only when its ref starts with `<serverId>.<tool>@` (`src/tools/directory.ts:100`), so `acme`'s refs `erp.*` bind nothing; the two new servers are the ones whose ids match the refs of `rf-1-core` (`test/support/catalogue/flows/rf-1-core.yaml`). `invoices` has no `untrustedResult` entry, so its result is untrusted by default; both `erp` tools are trusted, as `acme`'s. The credentials use header `x-fake-tools-key` and the same fake key as `acme`'s. `acme` and `SEED_TOOL_SERVER` do not change. The journey (U70b) approves the servers and grants the tools. The in-process stand-in of the stack profile excludes parts by name (`EXCLUDED_PARTS`, `seed-stack.test.ts:130`); this unit adds `"models"` there and to the WHEN of its restated `seedStack` scenario, a harmless name filter before part `66-models` (U67d) exists, so U67d edits no frozen test for it (D93). **The ten journeys that mention `acme`** were read (`grep -ln acme e2e/*.py`): eight mock their API answers (`answer(page, …)`) and never reach the seed; `test_m6_grants.py` and `test_m6b_ui.py` filter the real list by row text (`acme · https://tools.fake.test · pending`, `acme`), which the other two rows do not match; `test_l4_c_b744f8ee.py` follows links and headings; none registers `erp` or `invoices` (they register `crm`, `ledger`, `calc`, `snips`). The Node journeys `m6-grants` and `m7-tools` ran on the scratch copy and pass. So the D63 fallback (registering through the UI in `test_m9_llm.py`) is not taken and no journey changes.
6. **Documents.** The `## Stack profile` section gets the sentence of `test-plan.md` § Docs, with the note that the leaf certificate is issued once per state directory, so an older state needs one `--wipe` for `llm.fake.test` to verify (`prepareState` never overwrites). `test/support/README.md` gets one row.
7. **Task order.** Task 1 the rules; task 2 the alias, name, route and front (with the frozen `tls` and `overlay` edits); task 3 the part; task 4 the fake-profile seeds; task 5 the stack-profile seeds; task 6 the documents.

## Interfaces

Given, equal to `proposal.md`, whose Scaffold bullet lists what is not scaffolded. Taken: `delivered-shapes.md`.

```ts
// test/support/stack/fakes-main.ts (named edits)
export function fakeRoute(host: string | undefined): "tools" | "mcp" | "echo" | "llm" | null;
// startStackFakes: opts.upstreams gains `llm?: string`; without it the front starts startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK }) and closes it with the others
// test/support/stack/tls.ts (named edit)
export const FAKE_HOSTS: readonly string[];   // ["tools.fake.test", "mcp.fake.test", "echo.fake.test", "llm.fake.test"]
// test/support/fake-llm/stack-rules.ts
export const STACK_LLM_RULES: readonly FakeLlmRule[];   // begins with the five ids of the spec; U68b appends after them
export const STACK_LLM_FALLBACK: FakeLlmReply;          // { text: "fake reply from the stack", chunks: 6, cadenceMs: 250 }
// test/support/e2e-stack/llm-part.ts
export const llmPart: E2eStackPart;
export function llmApi(handles: ReadonlyMap<string, PartHandle>): { llm: FakeLlm };
// test/support/e2e-stack/tool-servers-part.ts (named edit)
export const SEED_LLM_TOOL_SERVERS: readonly { id: "invoices" | "erp"; origin: string; refs: readonly string[]; untrustedResult: Readonly<Record<string, boolean>> }[];
// test/support/stack/seed.ts (named edit)
export interface StackSeed { /* unchanged members */ llmToolServers: readonly { id: "invoices" | "erp"; refs: readonly string[]; untrustedResult: Readonly<Record<string, boolean>> }[] }
```

## Failure cases and security

| Case | Result |
|---|---|
| no `llm` upstream at the front, a dead one | 502 `bad_gateway` |
| a request no rule matches | the fallback streams its six deltas |
| a part started without the egress part | `STACK_PART_MISSING` `{ part: "egress" }` |
| a seed re-run, an existing server | nothing changes (register and provision only what is absent) |
| a deleted alias in the overlay | `overlayProblems` names it |

Security: the fake records no credential value (U62); the stack seed key `stack-seed-key` is the seed's existing fixed fake key; the part's tests search the fake's records for the credential they stored.

## Verification

Probes (2026-12-01 and 2026-12-02, scratch copy of main@65a542e3, Node 24.22.2, no Docker, loopback only), with the wave-1 reference code of U62 (`test/support/fake-llm/`): a reference version of every file of this unit; the rules rows, the part rows P1 to P6, the front rows (the 12 events arrive as 12 chunks over about 2.8 s), the seed rows; the mechanical edits applied and `test/support/stack/*.test.ts` run: the failures were `tls` (`C-12a1d6fa`), `overlay` (`C-f6f4f3ca`), `seed-plan` (`C-b5c2cb89`) and `seed-stack` (`C-dac2edea`); with the new values every one but that passes. `tool-servers-part.test.ts` PT2 to PT5 give the values of `test-plan.md` § Seeds with the credentials found by `toolServerId` (service ids from `seedServiceId`); the journeys `m6-grants` and `m7-tools`, `stack.db.test.ts` and `discover.test.ts` pass with part `65-llm` and the seeds. The ids of the scenarios were recomputed from capability, requirement and scenario names (`C-e61d9e78` of U63a reproduced; the restated scenarios give the frozen ids).

**UNVERIFIED (never a fact in a THEN):** that the compose alias resolves on the `egress` network and the leaf certificate of an existing state directory covers `llm.fake.test` (the stack run of `add-exit11-ladder` proves both), and that the decide prompt of U68 contains the word `outcome` (the rule `decide-default` matches on it; U68 owns the prompt).

## Decisions made while writing

- Card deviations: the fallback text (decision 1); the card's criterion 11 resolves refs through the tool directory once approved, which needs an imported catalogue and an approval (U70b's journey does it); PT8 asserts what that rule compares, the refs the surface publishes (`surfaceRefs`) against `<serverId>.<tool>@`; the exit-11 entry, its step, its Python test and the `entry-points.test.ts` rows belong to `add-exit11-ladder`.
- Not in the card, found by running: the alias loop of `overlayProblems` and row O5; `tls.test.ts` line 64; the `seedStack` requirement (restated here); `fakes-main.test.ts` needs no change (its rows hold), so its new rows are in a new file.
- Frozen tests are listed in `proposal.md`; the stack-only half of every scenario is a row of `test-plan.md` § STACK-ONLY, not a scenario.
