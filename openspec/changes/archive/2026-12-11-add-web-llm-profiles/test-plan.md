# Test plan: page, profile and confirmation rows

Node tests with `node:assert/strict`, no DOM; the values are the output of a scratch prototype (Node 24.22.2). `MoveResultView` and `moveLines` are `add-web-llm-models`'s.

## Fixtures

- `PS1` `{ name: "default", aliases: [{ alias: "production", version: 1 }], latestVersion: 2 }`; `PS2` `{ name: "fast", aliases: [], latestVersion: 1 }`.
- `PD` `{ name: "default", versions: [{ version: 1, modelAlias: "haiku-fast", params: {}, schemaRetries: 2, onJournalMismatch: "fail", notes: null, createdBy: "u_carol", createdAt: "2026-12-01T10:00:00.000000Z" }, { version: 2, modelAlias: "haiku-fast", params: { temperature: 0.2, max_tokens: 512 }, schemaRetries: 3, onJournalMismatch: "live", notes: "second", createdBy: "u_alice", createdAt: "2026-12-01T10:00:00.000000Z" }], aliases: [{ alias: "production", version: 1 }] }`.
- `VD` `{ modelAlias: "haiku-fast", temperature: "", maxTokens: "", schemaRetries: "", onJournalMismatch: "", notes: "" }`.
- `MR` `{ name: "default", alias: "production", kind: "profile", from: 1, to: 2, authorityChange: false, guardsConsequential: true, affectedFlows: [{ flowId: "rf-1-core", flags: ["guards_consequential"], needsConfirmation: true, diffHash: "adh1_a" }, { flowId: "triage-reads", flags: [], needsConfirmation: false, diffHash: "adh1_b" }] }`.
- `CF` `{ kind: "profile", ref: "default@production", heldVersion: 1, headVersion: 2, flags: ["guards_consequential"], heldBy: "u_carol", heldAt: "2026-12-01T10:00:00.000000Z" }`; `CA` is `CF` with `kind` `model_alias`, `ref` `haiku-fast`, `flags` `["widens_residency"]`.

## Page rows (`Q`, `profile-pages.test.ts`)

| Row | Step | Result |
|---|---|---|
| Q1 | `LLM_PAGES.find(id === "admin-profiles")`; `LLM_PAGES.find(id === "admin-models")?.navLabel`; `LLM_TITLES.profiles` | `{ id: "admin-profiles", file: "69-admin-profiles.tsx", path: "/admin/models/profiles", navLabel: null, capability: "edit_profile" }`; `Models`; `Profiles · Ursitoare` |
| Q2 | `LLM_TABLES.profiles`, `.versions`, `.confirmations` | each `key` `Header` (`*` rowHeader): `profiles` caption `Profile list`, `profile` `Profile`*, `aliases` `Aliases`, `latest` `Latest version`, empty title `No profiles yet`; `versions` caption `Profile versions`, `version` `Version`*, `modelAlias` `Model alias`, `params` `Parameters`, `retries` `Schema retries`, `mismatch` `On journal mismatch`, `notes` `Notes`, empty `No versions`; `confirmations` caption `Waiting for owner confirmation`, `change` `Change`*, `held` `Held at`, `now` `Now`, `flags` `Flags`, `heldBy` `Held by`, `confirm` `Confirm`, empty `Nothing waits for this flow` |
| Q3 | `profilesAccess` of `{read_registry, edit_profile, read_flow, edit_flow}`, `{edit_profile}`, `{read_registry}`, `{}` | `{ readProfiles, editProfiles, readFlows, confirm }`: true true true true; false true false false; true false false false; false false false false |
| Q4 | `profileFromSearch` of `?profile=default&flow=rf-1-core`, `?profile=Bad`, `""`; `flowFromSearch` of `?profile=default&flow=rf-1-core`, `?flow=Bad_Flow`, `?flow=` plus 65 `a`, `?flow=a&flow=b` | `default`, null, null; `rf-1-core`, null, null, `a` |
| Q5 | `reviewHref("default", "rf-1-core")`; `reviewHref(null, "rf-1-core")` | `?profile=default&flow=rf-1-core`; `?flow=rf-1-core` |

## Profile rows (`P`, `profiles.test.ts`)

| Row | Step | Result |
|---|---|---|
| P1 | `parseProfile(PS1)`; of `PS1` plus `extra: 1`; `parseProfileDetail(PD)`; `profileRows([PS1, PS2])`; `versionRows(PD)` | the view of `PS1` (no extra member); `PD` unchanged. Rows `{ profile, aliases, latest }`: `default`, `production: version 1`, `Version 2`; `fast`, `none`, `Version 1`. Rows `{ version, modelAlias, params, retries, mismatch, notes }`: `1`, `haiku-fast`, `defaults`, `2`, `fail`, `none`; `2`, `haiku-fast`, `temperature 0.2, max tokens 512`, `3`, `live`, `second` |
| P2 | `parseProfile` of `null`; `{ name: "x", aliases: [], latestVersion: 0 }`; `parseProfileDetail` of `"x"` and of `PD` with: `versions[0].version` 0; an alias `Prod`; `params` `{ top_p: 1 }`; `params` `{ temperature: 3 }`; `schemaRetries` 6; `onJournalMismatch` `maybe`; `name` `Bad`; `versions` `"x"`; `notes` 5 | null for each of the 11 |
| P3 | `versionBody(VD)`; `versionBody({ ...VD, temperature: " 0.2 ", maxTokens: "512", schemaRetries: "3", onJournalMismatch: "live", notes: "third" })`; `versionBody({ ...VD, temperature: "0" })`; the edges `temperature` `2`, `maxTokens` `65536`, `schemaRetries` `0`, `notes` of 2,000 characters | `{ ok: true, body: { modelAlias: "haiku-fast" } }` (the empty optional fields are omitted); body `{ modelAlias: "haiku-fast", params: { temperature: 0.2, max_tokens: 512 }, schemaRetries: 3, onJournalMismatch: "live", notes: "third" }`; body `{ modelAlias: "haiku-fast", params: { temperature: 0 } }`; `ok` true |
| P4 | `versionBody` of `VD` with: `temperature` `3`, `-1`, `0.1234`, `abc`; `maxTokens` `0`, `65537`, `1.5`; `schemaRetries` `6`, `-1`; `notes` of 2,001 characters, `a` NUL `b`; `modelAlias` `""`, `Bad` | `ok` false: `temperature` "Enter a number from 0 to 2, with at most 3 decimals." four times; `maxTokens` "Enter a whole number from 1 to 65536." three times; `schemaRetries` "Enter a whole number from 0 to 5." twice; `notes` "Enter notes of at most 2000 characters, with no NUL." twice; `modelAlias` "Choose a model alias." twice |
| P5 | `newProfileCheck(" brand-new ", [PS1, PS2])`; of `default`; `Bad Name`; `""` | `{ ok: true, name: "brand-new" }`; `{ ok: false, message: "A profile with that name exists. Open it to save a version." }`; `{ ok: false, message: "Use 1 to 64 characters: lower-case letters, digits, hyphens and underscores, starting with a letter." }` twice. `profileNameOk("a" × 64)` true and `("a" × 65)` false; `aliasNameOk("a" × 32)` true and `("a" × 33)` false |
| P6 | `aliasMoveBody` of (` production `, ` 1 `); (`Prod`, `1`); (`a`, `0`); (`a`, `x`); (`a`, `2147483648`); 33 `a` and `1`; (`a`, `""`) | `{ ok: true, alias: "production", body: { version: 1 } }`; `{ ok: false, field: "alias", message: "Use 1 to 32 characters: lower-case letters, digits, hyphens and underscores, starting with a letter." }`; `field` `version` with "Choose a version number of 1 or more." four times (the 2,147,483,648 and the empty one included); `alias` again for the 33 characters |
| P7 | `profileMoveText` of `MR`; of `MR` with `from` null, `to` 1 and no flows; of `MR` with `from` 2; `confirmNotes(MR)`; `confirmNotes` of `MR` with no flows | "Moved default@production from version 1 to 2."; "Bound default@production to version 1 (first binding). It takes effect at once."; "default@production is already at version 2."; `[{ flowId: "rf-1-core", text: "This change needs the owner team to confirm it before rf-1-core uses it." }]`; `[]` |

## Confirmation rows (`C`, `confirmations.test.ts`)

| Row | Step | Result |
|---|---|---|
| C1 | `parseConfirmation(CF)`; `confirmBody` of `CF` and of `CA` | the view of `CF`; `{ kind: "profile", ref: "default@production", to: 2 }`; `{ kind: "model_alias", ref: "haiku-fast", to: 2 }` (`to` is the head version the row shows, D83) |
| C2 | `parseConfirmation` of `CF` with: `kind` `alias`; `ref` `default` (a profile row without `@`); kind `model_alias` with `ref` `a@b`; `heldVersion` 0; `headVersion` 1.5; `flags` `"x"`; `flags` `["Bad Flag"]`; `heldBy` 5 | null for each of the eight |
| C3 | `confirmRows([CA, CF, CF with flags []])` | `{ change, held, now, flags, heldBy }`: `Model alias haiku-fast`, `Version 1`, `Version 2`, `widens_residency`, `u_carol`; `Profile default@production`, `Version 1`, `Version 2`, `guards_consequential`, `u_carol`; the same with flags `no flags` |
| C4 | `confirmDialogText("rf-1-core", CF)`; the same for flow of 64 `a`, `ref` of 64 `a`, `@`, 32 `b` and four flags | `{ title: "Confirm default@production for rf-1-core", description: "rf-1-core keeps version 1 until you confirm. Confirming moves it to version 2. Flags: guards_consequential.", action: "Confirm version 2" }`; for the long input the title has at most 120 characters, the description at most 300 and the action at most 40 (the kit's limits) |
