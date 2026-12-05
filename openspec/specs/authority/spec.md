# authority Specification

## Purpose
Two pure functions describe what a flow's authority is and what a change widens: `authorityFactsOf` reads a flow, a catalogue and four caller-supplied lookups into facts, and `diffAuthority` compares two facts into flags, details and a stable hash. Neither reads a table or a clock.

## Requirements

### Requirement: The flag set is fixed and two flags are reserved
`AUTHORITY_FLAG_NAMES` SHALL be exactly `["widens_tools","widens_effects","widens_egress","widens_grants","widens_credentials","widens_skills_or_context","widens_residency","guards_consequential","widens_exposure","widens_run_as"]` and `RESERVED_AUTHORITY_FLAGS` exactly `["widens_exposure","widens_run_as"]`. Every `AuthorityDiff.flags` SHALL hold all ten names as keys in that order, and the two reserved flags SHALL be `false` whatever the inputs.

#### Scenario: The ten names, the two reserved flags and a diff that widens everything
- **WHEN** the two constants are read and `diffAuthority` runs on test-plan.md § Diff rows, row ALL
- **THEN** the constants equal the lists above, `Object.keys(result.flags)` equals `AUTHORITY_FLAG_NAMES`, the eight flags that are not reserved are `true`, `widens_exposure` and `widens_run_as` are `false`, and `details` holds the eight true flags in names order with the items the row lists

### Requirement: A diff with nothing added is empty and an empty before makes everything an addition
`diffAuthority` SHALL answer every flag `false`, `details` `[]`, `reconfirmations` `[]`, `widens` `false` and `needsOwnerConfirmation` `false` when `after` holds no item, pair or guard that `before` lacks (a narrowing, where `after` holds less, included) and `reconfirmations` is empty. When `before` is empty it SHALL treat every item of `after` as an addition, except that `read` is no addition to `effects`.

#### Scenario: Equal facts, narrowed facts and an empty before
- **WHEN** `diffAuthority` runs on test-plan.md § Diff rows A1 (`after` equals `BASE`), T4 (`after` is `EMPTY`) and E1 (`before` is `EMPTY`, `after` is `BASE`)
- **THEN** A1 and T4 give every flag `false`, `details` `[]`, `reconfirmations` `[]`, `widens` `false`, `needsOwnerConfirmation` `false`; E1 gives `widens_tools`, `widens_egress`, `widens_credentials`, `widens_skills_or_context`, `widens_residency` and `guards_consequential` `true` with the items its row lists, `widens_effects` and `widens_grants` `false`, `widens` `true` and `needsOwnerConfirmation` `true`

### Requirement: Tools, effects, egress, credentials, skills and context widen only by addition
`diffAuthority` SHALL set `widens_tools` with the items of `after.tools` not in `before.tools` (a version bump `erp.lookup_vendor@2` is a new tool); `widens_effects` with the items of `after.effects` not in `before.effects` among `write`, `send` and `pay` (`read` never widens); `widens_egress` with the hosts of `after.egressHosts` not in `before.egressHosts`; `widens_credentials` with the ids of `after.credentials` not in `before.credentials`; and `widens_skills_or_context` with the tokens of `after.skillsAndContext` not in `before.skillsAndContext`. An item present only in `before` SHALL set nothing. Items are sorted and unique.

#### Scenario: Each flag takes the added items, sorted, and a removed or read item sets nothing
- **WHEN** `diffAuthority` runs on test-plan.md § Diff rows T1 to T9
- **THEN** T1 gives `widens_tools` `["erp.create_payment@1"]` and `widens_effects` `["pay"]`; T2 gives `widens_tools` `["erp.lookup_vendor@2"]` and `widens_effects` `false`; T3 gives `widens_effects` `["send","write"]`; T5 gives `widens_egress` `["a.acme.test","erp2.acme.test:8443"]` and `widens_tools` `false`; T6 (the host is replaced) gives `["erp2.acme.test"]`; T7 gives `widens_credentials` `["cred-new"]`; T8 gives `widens_skills_or_context` `["context:kb.search"]`; T9 (`before.effects` is `[]`, `after.effects` is `["read"]`) sets nothing; T4 (`after` is `EMPTY`) and T9 set no flag and `widens` `false`; every other row sets `widens` `true`; every row sets `needsOwnerConfirmation` `false`

### Requirement: A new provider and region pair, or a provider's region change, widens residency
`diffAuthority` SHALL set `widens_residency` with the strings `provider/region` of the pairs of `after.residency` not in `before.residency`. A provider whose region changes (the `provider_region` subject; `before` holds `anthropic/us`, `after` holds `anthropic/eu`) SHALL therefore set it with the new pair. A pair present only in `before` SHALL set nothing. When `widens_residency` is `true`, `needsOwnerConfirmation` SHALL be `true`, and `widens_egress` SHALL stay `false` unless a host is added.

#### Scenario: A new pair, a replaced region, a removed pair and sorted items
- **WHEN** `diffAuthority` runs on test-plan.md § Diff rows R1 to R4 (R2 with the subject `{ kind: "provider_region", providerId: "anthropic", from: "us", to: "eu" }`)
- **THEN** R1 gives `widens_residency` `["anthropic/eu-west"]`, `widens_egress` `false`, `needsOwnerConfirmation` `true`; R2 gives `["anthropic/eu"]`, `needsOwnerConfirmation` `true` and `diffHash` `adh1_59a59b3899c6cab3516860f06a22e8c2cdd75f568c2b134bce764c6d0d4d7f78`; R3 (the pair is removed) gives every flag `false`; R4 gives `["ollama/local","openai/us"]`

### Requirement: Re-confirmations and new consequential nodes widen grants
`diffAuthority` SHALL set `widens_grants` when `reconfirmations` is not empty or `after.consequentialNodes` holds an id that `before.consequentialNodes` lacks. Its items SHALL be the unique sorted `grantId` values of `reconfirmations`, then the sorted new node ids; the two groups are not merged. A removed node id SHALL set nothing. `reconfirmations` SHALL be passed through (requirement "The output is complete, ordered and independent of its inputs").

#### Scenario: Grant ids, new nodes, both groups, and a removed node
- **WHEN** `diffAuthority` runs on test-plan.md § Diff rows G1 to G5
- **THEN** G1 gives `widens_grants` `["g1","g2"]` (three re-confirmations, two grant ids); G2 gives `["pay1"]`; G3 gives `["z9","a1"]`; G4 (`pay1` removed) gives every flag `false`; G5 (no re-confirmation, equal nodes) gives `widens_grants` `false`; `widens` is `true` for G1 to G3 and `needsOwnerConfirmation` is `false` for all five

### Requirement: A guard that is new or whose digest changed makes the change consequential
`diffAuthority` SHALL set `guards_consequential` with the sorted ids of the guards of `after` for which `before.guards` holds no guard of the same `nodeId` and `digest` (a new guard, or a changed one; a removed guard sets nothing). It SHALL NOT set `widens`, and it SHALL set `needsOwnerConfirmation`.

#### Scenario: A changed digest, a new guard, a removed guard and an id with two digests
- **WHEN** `diffAuthority` runs on test-plan.md § Diff rows U1 to U5
- **THEN** U1 (`dec` digest `"2"` repeated 64 times for `"1"` repeated 64 times) gives `guards_consequential` `["dec"]`, `widens` `false`, `needsOwnerConfirmation` `true`; U2 gives `["dec2"]`; U3 (guard removed) and U4 (equal) give every flag `false`; U5 (`before` holds `dec` with two digests, `after` one of them) gives every flag `false`

### Requirement: The output is complete, ordered and independent of its inputs
`diffAuthority` SHALL give `details` one entry per true flag in `AUTHORITY_FLAG_NAMES` order, each with non-empty `items` sorted by UTF-16 code unit (the exception is `widens_grants`, whose two groups each are); SHALL set `widens` when a flag named `widens_*` is `true` and `needsOwnerConfirmation` as `widens_residency || guards_consequential`; SHALL return `reconfirmations` as a copy of the input, each element copied as `{ grantId, nodeId, from, to }`, sorted by `grantId`, `nodeId`, `from`, `to` (`null` first); SHALL read every list of the facts as a set; SHALL NOT change an input or share an array or object with it; SHALL return `diffHash(subject)` as `diffHash`; and SHALL use `subject` only for that hash.

#### Scenario: Permuted and duplicated inputs give byte-equal outputs, frozen inputs are untouched, the subject changes only the hash
- **WHEN** `diffAuthority` runs on test-plan.md § Order rows O1 to O4 (O1 and O2 hold the same facts and re-confirmations in two orders with duplicates; O3 deep-freezes its inputs; O4 repeats the facts with two subjects)
- **THEN** `JSON.stringify` of the O1 and O2 results is the same string, the O1 `reconfirmations` are the sorted copy listed there, `widens_egress` items are `["B.test","b.test","z.test"]` (UTF-16 order), no input of O3 differs from its `structuredClone` taken before and the result shares no array with it, and the O4 results have equal `flags` and `details` and, as `diffHash`, the H1 and the H3 value of test-plan.md § Hash rows (each equal to `diffHash` of its subject)

### Requirement: `diffHash` names a subject, stable under member order
`diffHash(subject)` SHALL return `adh1_` followed by the 64 lowercase hex digits of the SHA-256 of the UTF-8 text `stableStringify(subject)`; the same subject in any member order SHALL give the same hash; and a different member value or kind SHALL give a different hash.

#### Scenario: Prefix, swapped hashes, the four kinds, member order and the diff's own hash
- **WHEN** `diffHash` runs on test-plan.md § Hash rows H1 to H5
- **THEN** each result matches `^adh1_[0-9a-f]{64}$` and equals the literal of its row; the `flow_versions` subject and its swap differ; a subject with its members written in another order gives the same hash; and `toVersion` 3 instead of 2 gives another hash

### Requirement: `authorityFactsOf` lists what a flow can call, send and pay
`authorityFactsOf(flow, catalogue, resolvers)` SHALL return the facts of design.md decisions 3 to 5: `tools` (the `uses` of block nodes and block hooks, the `tools` of agent nodes), `effects`, `consequentialNodes`, `egressHosts` and `credentials` (the resolvers' answers for each tool), `skillsAndContext`, `residency` (the non-null answers of `residencyOf`, one per distinct pair) and `guards`, every list sorted and unique. It SHALL call each resolver as design.md decision 5 states.

#### Scenario: `rf-1-core` gives four tools, three effects, two consequential nodes, one guard and one pair
- **WHEN** `authorityFactsOf` runs on `loadTestFlow("rf-1-core")` with the catalogue and recording resolvers of test-plan.md § Facts rows X1
- **THEN** the facts equal the object of X1 (`tools` `["erp.create_payment@1","erp.lookup_vendor@1","invoices.get@1","mail.send@1"]`, `effects` `["pay","read","send"]`, `consequentialNodes` `["notify_rejection","pay"]`, `guards` one entry for `classify` with digest `27280f6d82da0a8dd815afdeba5bf6b2443a61e66696bfececa493eef7bdc898`, `residency` `[{ provider: "anthropic", region: "eu" }]`), and the recorded calls equal the lists of X1: the tool resolvers once per tool in sorted order, `residencyOf` for `extract` then `classify` with both profile fields `null`, `behaviourOf` for `classify` only

#### Scenario: Hooks, agent tools, skills and context are walked and the node kinds that take no hooks add none
- **WHEN** `authorityFactsOf` runs on the flow `WALK` of test-plan.md § Facts rows X2 (a block with an own `pre` block hook and a rule `post` block hook, a `llm.generate` with `model_profile` `fast`, skills and context, an `agent` with two tools, a `profile` and an own `pre` block hook on `http.post@1`)
- **THEN** `tools` is `["docs.fetch@1","erp.create_payment@1","erp.lookup_vendor@1","mail.send@1"]`, `effects` `["pay","read","send"]`, `consequentialNodes` `[]`, `skillsAndContext` `["context:kb.search","context:mail.inbox","skill:summarise","skill:triage"]`, `residency` `[{ provider: "anthropic", region: "eu" },{ provider: "openai", region: "us" }]`, and `residencyOf` is called with `{ nodeId: "gen", kind: "llm.generate", profile: null, modelProfile: "fast" }` then `{ nodeId: "ag", kind: "agent", profile: "researcher@production", modelProfile: null }`; `http.post@1` is not in `tools`, because an agent takes no hooks

### Requirement: A guard is a decide node that can reach a send or a pay, and its digest names its behaviour
`authorityFactsOf` SHALL list as a guard each `llm.decide` node from whose `cases` targets a `block` node of effect `send` or `pay` is reachable over `augmentedSuccessors` (design.md decision 6), sorted by `nodeId`, with the digest of design.md decision 6, where `behaviour` is `behaviourOf` of the node's view. A change of `instructions`, `outcomes`, `cases`, `input`, `profile`, `model_profile` or of the answer of `behaviourOf` SHALL change the digest; a change of `tags` SHALL NOT.

#### Scenario: Reach through a switch and through a hook route, no guard for a read, a write or a loop, and the digest rule
- **WHEN** `authorityFactsOf` runs on the flow `GUARD` of test-plan.md § Facts rows X3 and the mutations M1 to M8 apply to its node `a_send`
- **THEN** `guards` is `a_send` with digest `e8af15e92a4864e863764e103d20aef7a11667d48c9e85bce9399e85b29fb697` then `c_hook` with digest `819c4420f3112b6e38860efdd57278df08c6312ab33e0d89536cc559556495bd` (`b_read`, `d_write` and `e_loop` are not guards), `behaviourOf` is called for those two only, and M1 to M7 each give a digest different from the base and from each other while M8 (`tags`) gives the base digest

### Requirement: `authorityFactsOf` tolerates unknown tools, unresolved answers and malformed nodes and passes a lookup's failure through
`authorityFactsOf` SHALL NOT throw for an empty flow, a flow whose `nodes` is missing or not an object, a node that is not an object, a wrong-typed `uses`, `tools`, `skills`, `context` or `source`, an unknown tool (kept in `tools`, adding no effect and no consequential node) or a `null` answer of `residencyOf` or `credentialOf`. A throw of a resolver or of `catalogue.block` SHALL reach the caller as the same error object. It SHALL NOT change the flow.

#### Scenario: Empty and malformed flows, an unknown tool, and a throwing lookup
- **WHEN** `authorityFactsOf` runs on test-plan.md § Facts rows X4 to X6
- **THEN** X4 gives all-empty facts and no resolver call for `{ nodes: {} }`, `{}` and `{ nodes: "x" }`; X5 gives `tools` `["docs.fetch@1","erp.create_payment@1","ghost.tool@9"]`, `effects` `["pay","read"]`, `consequentialNodes` `["__proto__"]`, `skillsAndContext` `["context:kb.search"]`, `residency` `[]` and the exact calls listed; X6 rethrows the very `Error` of a throwing `egressHostsOf` and of a throwing `catalogue.block`

### Requirement: The module is pure and imports only what the graph allows
Every non-test file of `src/authority/` SHALL import only `node:crypto`, files of its own directory, `../authoring/index.ts` and, with `import type`, `../grants/index.ts`; SHALL NOT use `Date`, `Math.random`, `process` or `console` (the test scans the whole text, comments included, and the non-test files of the directory are exactly `diff.ts`, `facts.ts`, `index.ts` and `types.ts`); and `src/authority/index.ts` SHALL export `AUTHORITY_FLAG_NAMES`, `RESERVED_AUTHORITY_FLAGS`, `authorityFactsOf`, `diffAuthority` and `diffHash` as values and the other names of the Interfaces as types. The functions SHALL answer the same with `Date` and `Math.random` made to throw.

#### Scenario: Import scan, index exports, and calls with the clock and the random source made to throw
- **WHEN** `src/authority/module.test.ts` runs the scan, imports `./index.ts` and calls `diffAuthority` and `authorityFactsOf` twice while `Date.now` and `Math.random` throw (test-plan.md § Module rows)
- **THEN** the scan finds no other specifier and no banned identifier, the five value exports of `./index.ts` are the functions and constants of their files, and both calls answer and the two answers of each are deep-equal
