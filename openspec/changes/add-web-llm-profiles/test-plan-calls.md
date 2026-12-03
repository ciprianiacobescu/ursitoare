# Test plan: calls, error texts and names

Same rig and fixtures as `test-plan.md`: a recording fake `api` (`get`, `post`, `put`) appends `{ method, path, body?, opts }` per call and answers its list in order (the last repeating; an `Error` is thrown); `settle(p)` is `p.then((v) => ({ ok: v }), (e) => ({ err: e }))`; `ApiRequestError` is `new ApiRequestError(status, code, "m", { details })`. Rows were run on a prototype.

## Call rows (`L`, `profile-calls.test.ts`)

Every list call is `get` with `opts` `{ query: { limit: 200 } }` (then `{ limit: 200, cursor: "c1" }` for a second page); every write has `opts` `{ headers: { "Idempotency-Key": <key> } }`.

| Row | Step | Result |
|---|---|---|
| L1 | `loadProfiles(api)` over `[{ items: [PS1], next_cursor: "c1" }, { items: [PS2], next_cursor: null }]`; over `[{ items: [PS1, 5], next_cursor: null }]` | the views `default`, `fast` after `get` `/profiles` twice with the two query options; rejects `INVALID_RESPONSE` 200 |
| L2 | `loadProfile(api, "default")` over `[PD]`; over `[PD with name other]`; name `Bad` | the detail after one `get` `/profiles/default` with no options; `INVALID_RESPONSE` 200 after 1 call; `RangeError` with 0 calls |
| L3 | `saveProfileVersion(api, "default", { modelAlias: "haiku-fast" }, "k1")` over `[{ name: "default", version: 3 }]` | 3; one `post` `/profiles/default/versions`, that body, key `k1` |
| L4 | `saveProfileVersion` with name `Bad`; body `"s"`; key ` `; over `[{ junk: 1 }]`, `[{ name: "x", version: 1 }]`, `[{ name: "default", version: 0 }]` | `RangeError` with 0 calls three times; `INVALID_RESPONSE` 200 with 1 call three times |
| L5 | `moveProfileAlias(api, "default", "production", { version: 1 }, "k2")` over `[{ name: "default", alias: "production", kind: "profile", from: null, to: 1, authorityChange: false, guardsConsequential: false, affectedFlows: [] }]` | that result; one `put` `/profiles/default/aliases/production`, body `{ version: 1 }`, key `k2` |
| L6 | `moveProfileAlias` with alias `Prod`; over the L5 answer with `kind` `model_alias`, with `alias` `candidate`, and `[{ junk: 1 }]` | `RangeError` with 0 calls; `INVALID_RESPONSE` 200 with 1 call three times |
| L7 | `loadFlowIds(api)` over `[{ items: [{ flowId: "rf-1-core", ownerTeam: "finance" }], next_cursor: null }]`; over `[{ items: [{ flowId: "Bad" }], next_cursor: null }]` | `["rf-1-core"]` after one `get` `/flows`; `INVALID_RESPONSE` 200 |
| L8 | `loadConfirmations(api, "rf-1-core")` over `[{ items: [CF] }]` and `[{ items: [] }]` | `[view of CF]` after one `get` `/flows/rf-1-core/llm-confirmations` with no options; `[]` |
| L9 | `loadConfirmations` with flow `Bad`; over `[{ junk: 1 }]`; over `[{ items: [CF with kind x] }]`; over `[ApiRequestError(403, "FORBIDDEN")]` | `RangeError` with 0 calls; `INVALID_RESPONSE` 200 twice; the 403 error itself |
| L10 | `confirmChange(api, "rf-1-core", view of CF, "k3")` over `[{ kind: "profile", ref: "default@production", from: 1, to: 2 }]` | that result; one `post` `/flows/rf-1-core/llm-confirmations`, body `{ kind: "profile", ref: "default@production", to: 2 }`, key `k3` |
| L11 | `confirmChange` with flow `Bad`; key ` `; over `[{ junk: 1 }]`, `[{ kind: "profile", ref: "x@y", from: 1, to: 2 }]`, `[ApiRequestError(409, "IN_USE", { details: { reason: "head_moved" } })]` | `RangeError` with 0 calls twice; `INVALID_RESPONSE` 200 twice; the 409 error itself |

## Error rows (`E`, `profile-calls.test.ts`; `llmErrorMessage` after `registerLlmMessages()`)

| Row | Error | Text |
|---|---|---|
| E1 | 409 `IN_USE` details `{ reason: "head_moved" }` | "The change moved after you reviewed it. The list now shows the new state; review it and confirm again." |
| E2 | 422 `OPERATION_REFUSED` details `{ reason: "nothing_pending" }` | "Nothing is waiting for confirmation on this flow any more. The list shows the current state." |
| E3 | 404 `NOT_FOUND` details `{ ref: "default@production", reason: "version" }` | "That profile has no such version." |
| E4 | 404 `NOT_FOUND` details `{ name: "nope" }` | "That profile does not exist." |
| E5 | the rows of `add-web-llm-admin` and `add-web-llm-models` that this unit's branches could touch: 409 `IN_USE` with no details; 404 `NOT_FOUND` details `{ modelAlias: "x" }`; `{ modelAlias: "x", reason: "version" }`; `{ providerId: "x", reason: "missing" }`; 409 `ALREADY_EXISTS` details `{ id: "claude" }`; 422 `OPERATION_REFUSED` details `{ reason: "provider_disabled" }`; 403 `FORBIDDEN` with `decisionId` `dec_1` | "This team is still the target of a group mapping. Remove that mapping first."; "That model alias does not exist."; "That alias has no such version."; "That provider does not exist."; "A provider with that id already exists. Choose another id."; "That provider is disabled."; "You are not allowed to do this. If you think you should be, give the decision id to an administrator. Decision id: dec_1" (all unchanged) |

## Names rows (`N`, `profile-names.test.ts`, `profile-sources.test.ts`)

- **N1 `LLM_NAMES`** (each `key = value` is present; an extra key is allowed): profilesHeading = Profiles; savedProfiles = Saved profiles; profileName = Profile name; newProfile = New profile; profileModelAlias = Model alias of this profile; chooseModelAlias = Choose a model alias; temperature = Temperature; maxTokens = Max tokens; schemaRetries = Schema retries; journalMismatch = On journal mismatch; mismatchDefault = Default (fail the run); mismatchFail = Fail the run; mismatchLive = Call the provider live; notes = Notes; saveVersion = Save version; profileAliasField = Alias; profileVersionField = Version; profileMoveForm = Move alias; profileCreated = Profile {name} created with version {n}.; versionSaved = Version {n} saved.; profilePanel = Profile {name}; profileMissing = No profile has that name.; openModels = Open models; pendingHeading = Pending confirmations; flowField = Flow; chooseFlow = Choose a flow; confirmFor = Confirm for {flow}; confirmNeeds = This change needs the owner team to confirm it before {flow} uses it.; reviewFlow = Review {flow}; confirmedText = Confirmed {ref} for {flow}: it now uses version {n}.
- **N2** no value is one of Home, Users, Roles and teams, Group mappings, Audit log, Tool servers, Grants, Policies, Flows, Runs, Models; none holds "Ursitoare".
- **N3 feature file** `web/src/features/69-admin-profiles.tsx` holds `id: "admin-profiles"`, `path: "/admin/models/profiles"`, `capability: "edit_profile"`, `registerLlmMessages()`, `<ProfilesPage />` and no `navLabel`.
- **N4 sources**: `ProfilesPage.tsx` holds `/admin/models`, `LLM_NAMES["openModels"]`, `useSession(`, `PageHeader`, `<Section`, `<DataTable`, `<Form` and `<Field`; `ProfilePanel.tsx` holds `<Form` and `LLM_NAMES["profileMoveForm"]`; `PendingSection.tsx` holds `<ConfirmDialog`, `<DataTable`, `aria-describedby=` and `LLM_NAMES["confirmFor"]`; `ProfilePanel.tsx` also holds `reviewHref(`; no `.tsx` of `web/src/llm/` holds `disabled=`, `localStorage`, `sessionStorage`, `console.`, `dangerouslySetInnerHTML`, `style=` or a `.css` import; `findInlineStyleUse`, `findPaletteUtilities`, `findCssImports`, `findBannedImports` and `findRawColours` give `[]` on each.
