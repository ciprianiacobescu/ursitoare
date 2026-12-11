# Test plan: calls, error texts and names

A recording fake `api` (`get`, `post`) appends `{ method, path, body?, opts }` per call and answers its list in order (the last repeating; an `Error` is thrown); `settle(p)` is `p.then((v) => ({ ok: v }), (e) => ({ err: e }))`; `ApiRequestError` is `new ApiRequestError(status, code, "m", { details })`. `G` and `GR` are `test-plan.md`'s. Rows were run on a prototype (Node 24.22.2).

## Call rows (`L`, `grant-calls.test.ts`)

| Row | Step | Result |
|---|---|---|
| L1 | `loadAliasGrants(api)` over `[{ items: [G], next_cursor: null }]`; over `[{ items: [G, 5], next_cursor: null }]` | `[view of G]` after one `get` `/model-grants` with `opts` `{ query: { limit: 200 } }`; rejects `INVALID_RESPONSE` 200 |
| L2 | `createAliasGrant(api, { subject: { kind: "role", role: "author" }, modelAlias: "haiku-fast" }, "k4")` over `[G]`; with body `"s"`; with key ` `; over `[{ junk: 1 }]` | the view of `G` after one `post` `/model-grants`, that body, `opts` `{ headers: { "Idempotency-Key": "k4" } }`; `RangeError` with 0 calls twice; `INVALID_RESPONSE` 200 with 1 call |
| L3 | `revokeAliasGrant(api, "alias_grant_000000000001")` over `[GR]`; with `Bad`; with `alias_grant_000000000002` over `[G]` | state `revoked` after one `post` `/model-grants/alias_grant_000000000001/revoke`, body `{}`, no options; `RangeError` with 0 calls; `INVALID_RESPONSE` 200 with 1 call |

## Error rows (`E`, `grant-calls.test.ts`; `llmErrorMessage` after `registerLlmMessages()`)

| Row | Error | Text |
|---|---|---|
| E1 | 422 `OPERATION_REFUSED` details `{ reason: "limit" }` | "This tenant already has 256 active alias grants. Revoke one first." |
| E2 | 404 `NOT_FOUND` details `{ id: "alias_grant_000000000099" }` | "That grant does not exist." |
| E3 | rows of `add-web-llm-admin` and `add-web-llm-models` the branches could touch: 404 `NOT_FOUND` details `{ modelAlias: "x" }`; `{ providerId: "x", reason: "missing" }`; 422 `OPERATION_REFUSED` details `{ reason: "provider_disabled" }`; 409 `ALREADY_EXISTS` details `{ id: "claude" }`; 403 `FORBIDDEN` with `decisionId` `dec_1` | "That model alias does not exist."; "That provider does not exist."; "That provider is disabled."; "A provider with that id already exists. Choose another id."; "You are not allowed to do this. If you think you should be, give the decision id to an administrator. Decision id: dec_1" (all unchanged) |

## Names rows (`N`, `grant-names.test.ts`, `grants-sources.test.ts`)

- **N1 `LLM_NAMES`** (each `key = value` is present; an extra key is allowed): grantsHeading = Alias grants; createGrant = Create grant; grantTo = Grant to; roleField = Role; userField = User; grantAlias = Model alias; revoke = Revoke; grantNote = A grant takes effect at the next policy deploy.; waitingForDeploy = Waiting for deploy; openPolicies = Open policies; grantCreated = Grant created.; grantRevoked = Grant revoked.; roleHint = A role name such as author.; userHint = A user id such as u_alice.; grantAliasHint = The name of an existing model alias, such as haiku-fast.
- **N2** no value is one of Home, Users, Roles and teams, Group mappings, Audit log, Tool servers, Grants, Policies, Flows, Runs, Models; none holds "Ursitoare".
- **N3 sources**: `GrantsSection.tsx` holds `canManageGrants(`, `useSession(`, `<Section`, `<DataTable`, `<Form`, `<Field`, `aria-describedby=`, `LLM_NAMES["grantNote"]` and `/admin/policies`; `ModelsPage.tsx` holds `<GrantsSection`; no `.tsx` of `web/src/llm/` holds `disabled=`, `localStorage`, `sessionStorage`, `console.`, `dangerouslySetInnerHTML`, `style=` or a `.css` import; `findInlineStyleUse`, `findPaletteUtilities`, `findCssImports`, `findBannedImports` and `findRawColours` give `[]` on each.
