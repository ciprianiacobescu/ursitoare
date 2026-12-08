# Test plan: reference rule, L2, catalogue, main and document

Every value was produced by a scratch implementation of this change on main@65a542e3 with U63's provider store and U67's stores added (`design.md` § Verification). `tasks.md` names the test file of each row group.

## Fixtures

Tenants A and B from `seedTwoTenants` (`tenant_a`, `tenant_b`; contexts `a`, `b`). `CLOCK` is fixed at `2026-12-01T10:00:00.000Z`; `CAROL` is `{ kind: "user", id: "u_carol" }`. `N64` is `a` plus 63 `b`, `N65` is `a` plus 64 `b`, `A32` is `p` plus 31 `q`, `A33` is `p` plus 32 `q`; `NL` is a newline.

## Vector rows (`test/support/profile-ref-vectors.ts`, read by two tests)

`PROFILE_REF_VECTORS` holds these 21 rows in this order, each `{ field, text, parsed, key }`, and the scaffold holds them too (a test asserts length 21):

| Row | field | text | parsed | key |
|---|---|---|---|---|
| V1 | profile | `invoice-extract@production` | `{ kind: "profile_alias", name: "invoice-extract", alias: "production" }` | same text |
| V2 | model_profile | `fast` | `{ kind: "model_profile", name: "fast" }` | `fast@production` |
| V3 | profile | `a@b` | `{ kind: "profile_alias", name: "a", alias: "b" }` | `a@b` |
| V4 | profile | `a_b-c@x_y-z` | name `a_b-c`, alias `x_y-z` | same text |
| V5 | profile | `N64@A32` | name `N64`, alias `A32` | same text |
| V6 | model_profile | `N64` | `{ kind: "model_profile", name: N64 }` | `N64@production` |
| V7 to V17 | profile | `fast`; `A@b`; `a@b@c`; `a@1`; `-a@b`; `a@b`+NL; ` a@b`; `é@b`; empty; `N65@b`; `a@A33` | null | null |
| V18 to V21 | model_profile | `fast@production`; `Fast`; `N65`; empty | null | null |

`EFFECTIVE_VECTORS` holds 9 rows `{ node, field, text, key }`; `effectiveProfileRef(node)` gives `{ field, text, key }` and `effectiveProfileKey(node)` the key:

| Row | node | field, text | key |
|---|---|---|---|
| W1 | `{ profile: "x@y" }` | profile, `x@y` | `x@y` |
| W2 | `{ model_profile: "fast" }` | model_profile, `fast` | `fast@production` |
| W3 | `{}` | profile, `default@production` | `default@production` |
| W4 | `{ profile: "x@y", model_profile: "fast" }` | profile, `x@y` | `x@y` |
| W5 | `{ profile: 5, model_profile: "fast" }` | model_profile, `fast` | `fast@production` |
| W6 | `{ profile: null, model_profile: null }` | profile, `default@production` | `default@production` |
| W7 | `{ model_profile: "default" }` | model_profile, `default` | `default@production` |
| W8 | `{ profile: "fast" }` | profile, `fast` | `fast` |
| W9 | `{ model_profile: "Bad Name" }` | model_profile, `Bad Name` | `Bad Name` |

`src/authoring/format/profile-ref.test.ts` runs V1 to V21 through `parseProfileRef` (and `profileRefKey` when parsed), W1 to W9 through `effectiveProfileRef`, and checks `parseProfileRef(5, "profile")` and `parseProfileRef(null, "model_profile")` are `undefined` and `emptyCatalogue.modelProfile("default@production")` is `undefined`. The parity test runs V and W through `parseProfileRefCopy` and `effectiveProfileKey` too.

**Q1** (`test/support/profile-ref-parity.test.ts`): the 21 table texts and 2,000 texts of length `floor(next() * 9)` over the alphabet `a z A 0 9 _ - @`, space, `.`, newline, `é`, with `next` = `state / 4294967296` and `state = (imul(state, 1664525) + 1013904223) >>> 0` from seed 20261202 (2,021 texts; 88 of them parse as a `profile` or a `model_profile`). The test first checks the copy against every V and W row; then for each text and field `parseProfileRefCopy` equals `parseProfileRef` (`undefined` as `null`), and `effectiveProfileKey` equals `effectiveProfileRef(...).key` for `{ profile: t, model_profile: t }` and `{ model_profile: t }` (4,042 pairs).

## L2 rows (`src/authoring/validate/l2-profile.test.ts`)

`FLOW(node)` is `{ ursitoare: "0.1", flow: "fixture", version: "1.0.0", inputs: { type: "object", properties: { text: { type: "string" } }, required: ["text"] }, start: "n", nodes: { n: <node>, done: { kind: "end", status: "completed" } } }`; `SCHEMA` is `{ type: "object", properties: { summary: { type: "string" } }, required: ["summary"] }`. `EXTRACT` is `{ kind: "llm.extract", input: { text: "${{ inputs.text }}" }, instructions: "Extract.", output_schema: SCHEMA, next: "done" }`; `DECIDE` is `{ kind: "llm.decide", input: { text: "${{ inputs.text }}" }, instructions: "Decide.", outcomes: ["yes", "no"], cases: { yes: "done", no: "done" } }`; `AGENT` is `{ kind: "agent", input: { text: "${{ inputs.text }}" }, goal: "Do it.", tools: ["a.b@1"], max_steps: 3, output_schema: SCHEMA, next: "done" }`. The catalogue is `emptyCatalogue` with a `modelProfile(ref)` that records `ref` in `asked` and answers `{ ref }` for `invoice-extract@production` and `fast@production`, and for a ref without `@` whose `@production` form is one of them. `ERR(path, message)` is `{ layer: "L2", code: "L2_UNKNOWN_MODEL_PROFILE", node: "n", path, message }`.

| Row | node | `errors` | `asked` |
|---|---|---|---|
| L1 | `EXTRACT` + `profile: "invoice-extract@production"` | `[]`, `layers_run` `["L1","L2","L3"]` | `["invoice-extract@production"]` |
| L2 | `profile: "invoice-extract@candidate"` | `[ERR("/nodes/n/profile", 'profile "invoice-extract@candidate" does not exist')]`, `ok` false | `["invoice-extract@candidate"]` |
| L3, L4 | `profile: "fast"`; `profile: "A@b"` | `[ERR("/nodes/n/profile", 'profile "fast" must be name@alias')]`; the same with `"A@b"` | `[]` for L3 and L4 |
| L5 | no profile field | `[]` | `[]` |
| L6, L7 | `model_profile: "fast"`; `"turbo"` | `[]`; `[ERR("/nodes/n/model_profile", 'model profile "turbo" does not exist')]` | `["fast"]` for L6 |
| L8 | `profile: "invoice-extract@production"` and `model_profile: "turbo"` | the L7 error only | `["turbo", "invoice-extract@production"]` |
| L9 | `DECIDE` and `AGENT` + `profile: "nope@production"` | `[ERR("/nodes/n/profile", 'profile "nope@production" does not exist')]` each (for `AGENT` its `L2_UNKNOWN_MODEL_PROFILE` errors; the tool `a.b@1` adds an unknown-block error) | |

## Catalogue rows (`src/registry/catalogue-profiles.test.ts`)

`ASKED` is `invoice-extract@production`, `invoice-extract`, `fast@candidate`, `fast`, `other`, `invoice-extract@candidate`, the empty text, `a@b@c`, `__proto__`, `constructor` and the number 42, asked of `registryCatalogue([], [], extras).modelProfile` in order.

| Row | Input | Result |
|---|---|---|
| K1 | `extras` `{ profileRefs: ["invoice-extract@production", "fast@candidate"] }` | `{ ref: "invoice-extract@production" }`, `{ ref: "invoice-extract" }`, `{ ref: "fast@candidate" }`, then `undefined` eight times |
| K2 | no `extras`; `{ profileRefs: [] }` | `undefined` eleven times each |
| K3 | `["invoice-extract@production"]` emptied after the build | `modelProfile("invoice-extract")` is `{ ref: "invoice-extract" }`; `delegateTarget("n8n", "sync-crm")` and `flow("notify-customer", 1)` are `undefined` |
| K4 | `loadRegistryCatalogue(db.appPool, ctx, ext)` for A then B; `ext` reads `current_setting('app.tenant_id', true)` in its `tx` and answers `fast@production` for A, `fast@candidate` for B | `seen` `[["tenant_a","tenant_a"],["tenant_b","tenant_b"]]`; A `modelProfile("fast")` `{ ref: "fast" }`; B `("fast")` `undefined`, `("fast@candidate")` `{ ref: "fast@candidate" }`; A's `role("author")` `{ name: "author" }`; a load of A with no `ext` answers `modelProfile("fast")` `undefined` |
| K5 | `ext` throws `Error("extension down")` | the load rejects with message `extension down` |

## Extension rows (`src/llm/profile-catalogue.db.test.ts`)

A and B each hold provider `claude` (`anthropic`, `https://api.anthropic.com`, `eu`), model alias `haiku-fast` (`claude-haiku`, `haiku-2026-12-01`, 1000000 and 5000000 `USD`) and profile `default` v1, created with the stores of U67 in one transaction. `ASK(ctx)` loads `loadRegistryCatalogue(db.appPool, ctx, profileCatalogueExtension)` and asks `modelProfile` of `default@production`, `default`, `default@candidate`, `other@production`.

| Row | Step | Result |
|---|---|---|
| X1 | `ASK(a)` | `[undefined, undefined, undefined, undefined]` |
| X2 | `moveProfileAliasTx(tx, a, "default", "production", 1, CAROL, ...)`, then `ASK(a)` | `[{ ref: "default@production" }, { ref: "default" }, undefined, undefined]` |
| X3 | `ASK(b)`; a transaction in B that binds `default` `candidate` to 1 and throws `abort`, then `ASK(b)` | `[undefined, undefined, undefined, undefined]` both times |

## Main rows (`src/main.profiles.test.ts`)

`FLOWTEXT(fields)` is the JSON of flow `profiled` whose node `n` is `EXTRACT` plus `fields`. Tenant A holds user `alice` (`author`, team `finance`) with a session, provider `claude`, alias `haiku-fast` (`claude-haiku`, `haiku-2026-12-01`, 1000000 and 5000000 `USD`), profile `default` v1 bound to `production`, and flow `profiled` (team `finance`) with versions `known` (`profile: "default@production"`), `unknown` (`profile: "nope@production"`) and `legacy` (`model_profile: "default"`).

| Row | Step | Outcome |
|---|---|---|
| A1 | `main` with no database | resolves; the public server defines `POST /api/v1/flows/:flowId/versions/:hash/validate` |
| A2 | `main` with the database; alice posts `/api/v1/flows/profiled/versions/<hash>/validate` for `known`, `legacy`, `unknown`; `interpreter.catalogueFor(a)` of the deps given to `bindInterpreter` is asked four refs | 200, `validated`, `ok` true, `errors` `[]` for `known`; 200, `validated`, `ok` true for `legacy`; 200, `draft`, `ok` false, `[ERR("/nodes/n/profile", 'profile "nope@production" does not exist')]` for `unknown`; `default@production` gives `{ ref: "default@production" }`, `default` `{ ref: "default" }`, `nope@production` and `default@candidate` `undefined` |

## Document rows (`src/authoring/format/format-doc-profile.test.ts`)

D1 reads `docs/authoring/format.md` (`existsSync` first), collapses whitespace and checks it contains ``An LLM node names its model with `profile: name@alias`, for example `profile: invoice-extract@production` ``, ``The field `model_profile: name` stays accepted and means `name@production`.``, ``A node that names neither uses `default@production`.`` and ``The format version stays `0.1`.``, that ``` `profile: name@alias` ``` occurs once, and that `missingDocTerms` of the file is `[]`.
