## Context

A flow names an approved fact in the `context` of an LLM node (`llm.extract`, `llm.generate`, `llm.decide`, `agent`); the registry (U71), not the flow, says whether a source exists and its data class. The taint rule that an entry whose `tier` is not `approved` is untrusted stays: the validator makes the declared tier true.

## Decisions

1. **L1** (`schema.ts`, `l1.ts`). `TUNING.context` becomes an array of closed objects (`additionalProperties: false`, `required: ["source"]`) with the members of the spec (`source` is `$defs.nonEmptyString`, `scope` a closed object of three strings); `TUNING.context_budget` an object with `required: ["total_tokens"]` and `total_tokens` `{ type: "integer", minimum: 1 }`. The codes are the existing `AJV_CODE` ones. The scope rule is one loop in `checkL1` after the `instructions` and `goal` loop: each string among `tenant`, `role`, `step` of an entry that contains `${{` is `L1_REF_NOT_ALLOWED` at `nodePath(id, "/context/<i>/scope/<key>")`.
2. **L2** (`l2.ts`). A helper `contextSources(id, node)` runs for the four kinds: an entry whose `source` is a string and for which `catalogue.contextSource?.(source)` is `undefined` is `L2_UNKNOWN_CONTEXT_SOURCE` at `nodePath(id, "/context/<i>/source")`, message `context source "<source>" is not registered or is retired`. One lookup covers `tier: approved` for an unknown uri; `unreviewed` for a registered one passes. A catalogue without the member answers nothing, so `emptyCatalogue`, the case catalogue and the CLI catalogue file never validate a flow with `context`.
3. **Capabilities** (`capabilities.ts`). `addContext(sites, catalogue, id, node)` keeps the `reads_untrusted` rule, then, when `typeof catalogue.contextSource === "function"`, adds `privateSite(at, source)` if the lookup answers `undefined` or `private` (source `""` for an entry that is not an object). Without the member nothing is added, so the frozen capability scenarios hold. `W_LETHAL_TRIFECTA` reads this evidence and needs no edit.
4. **The feed** (`registry/catalogue.ts`, new `registry/context-catalogue.ts`; `registry` imports no `llm`). `registryCatalogue` copies `extras.contextSources` into a `Map` (first def of a uri wins) and always has `contextSource`: a `structuredClone` for a held string uri, else `undefined`, so a catalogue loaded with no extension fails closed (`src/grants/store.ts` and `src/api/grant-routes.ts` read no context and stay). `composeCatalogueExtensions` awaits its extensions in order with the given `tx`, de-duplicates `profileRefs`, concatenates `contextSources`, and one rejection rejects the whole. `contextCatalogueExtension` answers `{ profileRefs: [], contextSources }` from `headsOfContextSources` (U71), the heads whose `retired` is false as `{ uri, tier: "approved", dataClass }`.
5. **main.ts.** `profileAwareCatalogue(pool)` returns `(ctx) => loadRegistryCatalogue(pool, ctx, composeCatalogueExtensions(profileCatalogueExtension, contextCatalogueExtension))`; both validation sites already take it.
6. **Validator version 4** (`version.ts`, comment "4 adds L2_UNKNOWN_CONTEXT_SOURCE, the context scope rule and reads_private from private context sources"). Versions stamped 3 are stale (`isValidationStale`, unchanged); a passing validation stamps 4. No flow case, catalogue flow or e2e flow declares `context:` (grep of `src`, `test`, `e2e`, `seed`, `docs`).
7. **The code.** `L2_UNKNOWN_CONTEXT_SOURCE` is index 36 of `FLOW_ERROR_CODES` and of `EXPECTED_ERROR_CODES`, after `L2_DECIDE_ABSTAIN_UNKNOWN`; L3 starts at `slice(37)`. Its diagnostics entry has layer `L2`, severity `error` and the summary and fix of the scenario "The document covers every code", and `docs/authoring/diagnostics.md` gets, after the abstain section, the lines `### L2_UNKNOWN_CONTEXT_SOURCE`, `L2 error`, the summary and `Fix: <fix>`, each after an empty line. The case file has `# expect: L2_UNKNOWN_CONTEXT_SOURCE`, the flow `fixture` with one string input `note`, the node `extract` (`llm.extract`, `input.text` `${{ inputs.note }}`, `instructions` `Summarise the text.`, an `output_schema` with the required string `summary`, `context: [{ source: resource://policies/none, tier: approved }]`, `next: done`) and the `end` node `done`.
8. **The format paragraph** (`docs/authoring/format.md`, node-kinds section, after the LLM tuning paragraph), exactly: "A `context` entry names one approved fact: `source` is the uri of a source an admin has registered and not retired, `tier` is `approved` or `unreviewed`, `scope` holds `tenant`, `role` and `step` as plain text (`run`, `actor`, `self` or a literal, never a reference) and narrows nothing while facts are tenant-wide, `budget` holds `max_tokens` (an integer of at least 1) and `max_age` (hours or days, such as `12h` or `30d`), and `on_unanswerable` is accepted and read by nothing. `context_budget` needs `total_tokens`, an integer of at least 1. A source that is not registered, or is retired, is `L2_UNKNOWN_CONTEXT_SOURCE`, whatever `tier` the entry declares."

## Interfaces

Given, equal to `proposal.md`; the scaffold stubs them. Taken: `delivered-shapes.md`.

```ts
// src/authoring/format/catalogue.ts
export interface ContextSourceDef { uri: string; tier: "approved"; dataClass: "public" | "private" }
// Catalogue gains: contextSource?(uri: string): ContextSourceDef | undefined   (synchronous)
// CatalogueExtras gains: contextSources?: readonly ContextSourceDef[]
// src/registry/catalogue.ts
// registryCatalogue(blocks, roles, extras?) now ALWAYS has contextSource (undefined for every uri not fed)
export function composeCatalogueExtensions(...extensions: readonly CatalogueExtension[]): CatalogueExtension;
// src/registry/context-catalogue.ts
export const contextCatalogueExtension: CatalogueExtension;
```

## Frozen tests

Each is named `path::title` in its task; a changed scenario also gets a new test with its C-id. Every moving number is pinned once, by the first test of its group in tasks 3 and 5; seven tests M9 created repeat a pin and are edited first, in tasks 1 and 2, to read the pinned value (`EXPECTED_ERROR_CODES`, `DIAGNOSTICS`, `VALIDATOR_VERSION` and `VALIDATOR_VERSION - 1`, as the held tests beside them do); two more move their stamps with the main tests in task 5. So no task names more than five.

| Task | Test | Change |
|---|---|---|
| 1 | `src/authoring/validate/l2-abstain.test.ts::C-8919e1d9 The code lists hold the abstain code` <!-- main: src/authoring/validate/l2-abstain.test.ts:77 --> | the 48 reads `EXPECTED_ERROR_CODES.length`; the index 35 and the code before it hold (the new code is index 36, design decision 7) |
| 1 | `src/authoring/validate/l2-abstain.test.ts::C-73b013e5 The document covers every code` <!-- main: src/authoring/validate/l2-abstain.test.ts:89 --> | the 63 reads the length of the five code lists together (`all.length`); the lookup by code is already there |
| 1 | `src/authoring/validate/l2-abstain.test.ts::C-7dd08673 Each invalid case yields exactly its codes` <!-- main: src/authoring/validate/l2-abstain.test.ts:114 --> | the 116 is dropped |
| 1 | `src/authoring/validate/node-id-bound.test.ts::C-02627857 128 characters pass and 129 are refused with a fixed message` <!-- main: src/authoring/validate/node-id-bound.test.ts:62 --> | the 48 reads `EXPECTED_ERROR_CODES.length`, the 3 is dropped |
| 2 | `src/api/test-run-loader-stale.test.ts::C-2ebc322b the loader marks stamp 2 stale and stamps 3 and 4 current` <!-- main: src/api/test-run-loader-stale.test.ts:49 --> | the stamps 2, 3 and 4 become `VALIDATOR_VERSION - 1`, `VALIDATOR_VERSION` and `VALIDATOR_VERSION + 1`; the title stays |
| 2 | `src/api/stale-round-trip.test.ts::C-d9e1c4a3 a stamp of 2 is refused by both routes until the author validates again` <!-- main: src/api/stale-round-trip.test.ts:182 --> | the stamp 2 becomes `VALIDATOR_VERSION - 1` and the stamp 3 after validate `VALIDATOR_VERSION`; the title stays |
| 2 | `src/api/stale-failing-validation.test.ts::C-b8043656 a tested version stamped 2 is still refused and a passing validation releases it` <!-- main: src/api/stale-failing-validation.test.ts:126 --> | the stamp 2 becomes `VALIDATOR_VERSION - 1` and the stamp 3 after the passing validation `VALIDATOR_VERSION`; the title stays |
| 3 | `src/authoring/validate/codes.test.ts::C-8919e1d9 The code lists are exact` | 48 becomes 49 (counts and messages), `slice(19, 36)` and `slice(36)` become `slice(19, 37)` and `slice(37)`, L2 17 becomes 18 |
| 3 | `src/authoring/validate/diagnostics.test.ts::C-73b013e5: DIAGNOSTICS has one entry per code in list order with single-line text` | 63 becomes 64 |
| 3 | `src/authoring/validate/whole.test.ts::C-7dd08673 each invalid case yields exactly its codes` | 116 becomes 117 |
| 3 | `src/authoring/taint/runtime.test.ts::C-88707743 Static results equal the shared rule over the corpus` | documents 158 to 159, `invalid` 113 to 114, nodes 633 to 635 |
| 5 | `src/registry/flows/validator-version.test.ts::C-565b53f2 The staleness table` <!-- main: src/registry/flows/validator-version.test.ts:8 --> | the stamps 2 and 3 of its rows become 3 and 4 (`[validated, 3]` stays true, `[validated, 4]` false), the flags unchanged |
| 5 | `src/registry/flows/validator-stamp.test.ts::C-5d4bb443 validateVersion stamps 3 and keeps 2 on a failing validation` <!-- main: src/registry/flows/validator-stamp.test.ts:69 --> | the stamp 3 becomes 4; the forced 2 stays |
| 5 | `src/authoring/validate/node-id-bound.test.ts::C-02627857 the constants are 2 and 128 and the codes stay at 47` | `VALIDATOR_VERSION` 3 becomes 4; the title stays |
| 5 | `src/authoring/validate/node-id-bound.test.ts::C-eaac02ef a selector naming the existing node done passes` | `VALIDATOR_VERSION` 3 becomes 4 |

Held (run): `sources.test.ts::C-6b3829ee`, `FROZEN_TAINT_TESTS` (the sixteen frozen taint tests, unedited here), `capabilities.test.ts` (its catalogues have no `contextSource`), `cases-l1.test.ts`, `diagnostics-hooks.test.ts::C-d672ebad C-8919e1d9`, `src/registry/catalogue.test.ts`, `src/main.flows.test.ts`, `src/main.profiles.test.ts`, `src/interpreter/start-stale.test.ts`, `src/grants` and `test/arch`. The rows of `sources.test.ts` (`C-9543ab61`, `C-6b3829ee`) and `hooks.test.ts` (`C-218f2fa6`) that the restated taint requirement cites belong to an earlier plan; this change edits none of them.

## Failure cases

A lookup that throws is the validator's crash path (`INTERNAL_ERROR`, message starting `validator crashed:`), and a capability lookup that throws propagates. A tenant's sources are never answered to another; a retired source is unknown at the next load.

## UNVERIFIED and verification

No criterion is stack-only. Ran (Node 24.22.2, scratch copy of main@8edda6e4 with a scratch implementation, embedded Postgres, migration `0710` of `add-context-sources` word for word): every L1, L2, capability and trifecta row, the feed rows Q1 to Q5, the format paragraph, the taint corpus and, with the literals edited, `src/authoring`, `src/registry`, `src/api/stale-*`, `src/main.flows`, `start-stale`, `src/grants` and `test/arch`. Not run: the M9-created tests and shapes, the U71 store functions and row M1.
