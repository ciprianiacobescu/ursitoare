# node-profiles Specification

## Purpose
Model aliases, node profiles and the pins a run takes of them: versioned data that a tenant's authors edit, one strict resolver, and a pin written once with the run.

## Requirements

### Requirement: Migration 0670 stores model alias and profile versions, their heads and the run pins
Migration `0670_model_profiles.sql` SHALL create the four tables of design.md decision 1 and add `run.pins jsonb NOT NULL DEFAULT '{}'`, with forced row level security. The app role SHALL hold SELECT and INSERT on every new table, UPDATE of the pointer and the audit columns of each head only, no DELETE and no UPDATE of `run.pins`. A model alias version SHALL carry no region.

#### Scenario: Migration 0670 stores aliases, profiles and pins and constrains them
- **WHEN** rows M1 to M6 of `test-plan.md` § Migration rows run on the migrated database
- **THEN** M1 finds version 670 named `model_profiles`, `checkTenancyCatalog` `[]`, no `region` column and `run.pins` as `jsonb` with default `'{}'::jsonb`; M2 inserts one row into each table and reads the defaults `{}`, 2, `fail`, null; M3 fails `23514` on nine named checks; M4 fails `23503` and `23505` on the five named keys; M5 moves both heads and fails `42501` for nine refused statements; M6 fails `42501` for another tenant's id and counts 1, 1, 1, 1 for A and 0, 0, 0, 0 for B

### Requirement: The llm module reads a profile reference with one structural rule
`parseProfileRefCopy(text, field)` SHALL read a `profile` text as `name@alias` (`^[a-z][a-z0-9_-]{0,63}@[a-z][a-z0-9_-]{0,31}$`) and a `model_profile` text as a bare name (`^[a-z][a-z0-9_-]{0,63}$`), and give `undefined` for anything else, a non-string included. `effectiveProfileKey(node)` SHALL take the node's `profile` when it is a string, else its `model_profile` when it is a string, else `default@production`, and answer `name@alias` (`name@production` for a `model_profile`) or, when the text does not parse, the raw text. The rule is a copy of the one in `authoring`, which `llm` may not import; a later unit binds the two by one table.

#### Scenario: The llm copy of the reference rule parses and keys the listed texts
- **WHEN** rows F1 to F4 of `test-plan.md` § Reference rows run
- **THEN** F1 gives `{ kind: "profile_alias", name: "invoice-extract", alias: "production" }`, `{ kind: "model_profile", name: "fast" }` and the 64-character name with the 32-character alias; F2 gives `undefined` for ten refused texts (a bare `fast` as `profile`, `A@b`, `a@b@c`, `a@1`, a trailing newline, a 65-character name, a 33-character alias, `fast@production`, `Fast` and an empty text as `model_profile`); F3 gives `undefined` for the number 5; F4 gives `default@production`, `fast@production`, `x@y`, `fast@production` and `fast` for the five listed nodes

### Requirement: A model alias is stored in versions, created and moved by name, each write with its audit event
`createModelAliasTx` SHALL create version 1 and its head, `addModelAliasVersionTx` the next version (`max + 1` under an advisory lock keyed by tenant and alias) and leave the head, and `moveModelAliasTx` set the head to an existing version; each SHALL append `llm.model_alias_created`, `llm.model_alias_version_added` or `llm.model_alias_moved` in its own transaction, with names and versions only, and a move to the current version SHALL change and append nothing. The provider SHALL exist and be active. A refusal SHALL be a `ProfileError` with a code and string details and leave no row and no event. The readers SHALL answer one tenant's records, each version with its provider's region.

#### Scenario: A model alias is created, versioned, moved, read and refused with its events and one number per version
- **WHEN** rows S1 to S6, R1 to R5 and C1 of `test-plan-stores.md` § Model rows run in tenants A and B
- **THEN** each row answers as listed: S1 version 1 in region `eu`, S2 version 2 in region `us` with the head at 1, S3 the moves `{ from: 1, to: 2 }`, `{ from: 2, to: 2 }` and `{ from: 2, to: 1 }`, S4 the reads (nothing for B), S5 exactly four events and none for B, S6 a rollback with no alias and still four events; R1 to R5 throw `PROFILE_INVALID`, `PROFILE_EXISTS`, `PROVIDER_UNAVAILABLE` or `MODEL_ALIAS_UNKNOWN` with the listed `details`, leaving one alias and one event; C1 (two versions at once) gives versions 2 and 3 and three events

### Requirement: A profile is stored in versions and bound to aliases, a first binding at once, each write with its audit event
`createProfileVersionTx` SHALL store the next version of a profile (`max + 1` under an advisory lock keyed by tenant and name; `params`, `schemaRetries` 0 to 5, `onJournalMismatch` and `notes` checked; defaults `{}`, 2, `fail`, null) for an existing model alias. `moveProfileAliasTx` SHALL point a profile alias at an existing version and create it when absent (`from: null`), the new alias being a stored row at once. Each SHALL append `llm.profile_version_created` or `llm.profile_alias_moved` with names and versions only (never `params`); a move to the current version SHALL do nothing. The readers SHALL answer one tenant's records.

#### Scenario: Profile versions and aliases are written, a first binding is stored at once, a refusal writes nothing and versions are numbered apart
- **WHEN** rows P1 to P7, Q1 to Q4 and C2 of `test-plan-stores.md` § Profile rows run in tenants A and B
- **THEN** each row answers as listed: P3 binds `default@production` for the first time (`from: null, to: 1`) and the alias row exists; P4 returns `from: 1, to: 2`, `from: null, to: 2` and `from: 2, to: 2`; P5 holds six events and no `params` key; P6 and P7 read per tenant and roll back with their event; Q1 to Q4 throw `PROFILE_INVALID`, `MODEL_ALIAS_UNKNOWN` or `PROFILE_UNKNOWN` with the listed `details`, leaving one profile, one version, no alias and one event; C2 gives versions 2 and 3 and three events

### Requirement: resolveProfile pins one strict record from the heads or from a flow's held versions
`resolveProfile(deps, ctx, ref, flowId)` SHALL read the profile alias head, ask `deps.confirmations.profileVersion` (only when `flowId` is not null and a reader is given), read the chosen profile version, read the model alias head, ask `modelVersion`, and read the chosen model alias version with its provider's region and state, in that order: a head is read before the answer about it. It SHALL return a `PinnedProfile` of the chosen versions (an answer of null means the head) with the provider's region at that moment, the price as numbers, `retireOn` as `YYYY-MM-DD` or null (a past date does not refuse) and only the `params` keys that are set. It SHALL throw `ProfileError` `PROFILE_UNKNOWN` `{ ref }` for a missing alias or version, `MODEL_ALIAS_UNKNOWN` `{ ref, modelAlias }`, and `PROVIDER_UNAVAILABLE` `{ ref, providerId, reason: "disabled" }`. `ref` SHALL be `name@alias`, never raw text.

#### Scenario: A profile resolves to a pinned record, what cannot resolve is refused with its ref and a held version is pinned
- **WHEN** rows E1 to E6, Z1 to Z6 and K1 to K6 of `test-plan-stores.md` § Resolver rows run, with a reader that records every call in K1 to K6
- **THEN** E1 and E2 return `PIN1` (provider `claude`, region `eu`, price 1000000 and 5000000 `USD`); E3 to E5 return it with region `us`, then with model version 2, provider `gpt`, `EUR` prices and the past `retireOn` `2020-01-01`, and `params` `{}`; E6 never calls the reader without a flow; Z1 to Z6 throw the listed `PROFILE_UNKNOWN`, `MODEL_ALIAS_UNKNOWN` and `PROVIDER_UNAVAILABLE`; K1 to K3 pin the held or head versions with the exact reader calls listed; K4 and K5 (a reader that moves the head and answers null) pin the head read first; K6 throws `MODEL_ALIAS_UNKNOWN`

### Requirement: pinsFor resolves each distinct effective key once, in order, and names the failing node
`pinsFor(deps, ctx, flowId, refs)` SHALL parse each `{ nodeId, field, text }` with the llm rule, resolve each distinct key once in the order first seen with the flow's id and return `{ v: 1, profiles }` keyed by those keys. It applies no default: its caller passes the effective field and text of every node. A failure SHALL be the resolver's `ProfileError` with `nodeId` added to its details. A `nodeId` outside `^[a-z][a-z0-9_]{0,127}$` SHALL be `PROFILE_INVALID` `{ field: "nodeId", reason: "bad_value" }`; a text that does not parse SHALL be `PROFILE_UNKNOWN` `{ nodeId, ref: "unparsable" }`. The answer SHALL hold no `undefined` member.

#### Scenario: Distinct keys resolve once in order and a failure names its node
- **WHEN** rows N1 to N7 of `test-plan-stores.md` § Pin rows run
- **THEN** N1 gives the keys `["invoice-extract@production", "default@production"]`, four reader calls in the listed order and a JSON round trip equal to itself; N2 to N5 throw the listed codes with `nodeId` and `ref` (`unparsable` for N3 and N4); N6 gives `{ v: 1, profiles: {} }` with no call; N7 throws `PROFILE_UNKNOWN` for tenant B

### Requirement: A run keeps the pins it was created with and nothing updates them
`NewRun.pins` and `RunRecord.pins` SHALL be plain JSON. `create` SHALL store `pins` with the run row, in the database and in memory, and a record SHALL carry `pins` only when it is a non-empty object; a second `create` of a run id SHALL return the first record. A `pins` that is not a plain object SHALL be `RUN_DATA_INVALID`. No update path SHALL change the column and a run view SHALL hold no `pins`.

#### Scenario: A run keeps its pins in the database and in memory and no update changes them
- **WHEN** rows U1 to U9 of `test-plan.md` § Run pin rows run on the database store and the memory store
- **THEN** U1 to U4 return the pins, no `pins` member for none or `{}`, and the column `{}`; U5 reads and lists the same and `null` for another tenant; U6 keeps the pins through a transition and a repeated create; U7 fails `42501`; U8 refuses four non-objects with `RUN_DATA_INVALID`; U9 gives the memory store the same results and a copy

#### Scenario: A pin made by pinsFor is stored with its run and an earlier run keeps its region
- **WHEN** row U10 of `test-plan.md` runs `pinsFor`, creates a run on both stores, changes the provider's region and pins again
- **THEN** the first answer equals its JSON round trip and both stores return it; the second pin says region `us` while the first run still says `eu`; `toRunView` holds no `pins` and no model name
