## Context

Many providers serve under a path, and a provider row held only a path-free origin. This unit adds the path to the provider (D73, D86), puts it in front of the adapter's own path in every call, and takes the provider's region change out of U67b (D78): both are settings of the provider row, so one unit owns them. No Cedar text ships, so U69b's whole-argument rule has nothing to check here (the one policy of the test plan names no `context` and no `args`).

## Decisions

1. **Composition.** The call's path is `basePath` followed by the adapter's own path, joined with nothing. The adapters' paths already begin `/v1` (Anthropic, Chat, Responses) or `/api/chat` (Ollama), so a base path is the prefix before them: a provider that serves `/openai/v1/chat/completions` takes the base path `/openai`. Every row states the composed path as a literal. `prepareCall` copies the adapter's `BuiltRequest` with the composed `path`; the adapter, its tests and its fixed paths are unchanged, and `bodyDigest` is over the body only.
2. **One rule, two places.** `isValidBasePath` and the column check `llm_provider_base_path_check` hold the same rule: `^(/[A-Za-z0-9._~-]+)+$`, at most 128 characters (`BASE_PATH_MAX`), no `.` or `..` segment. The pattern already refuses a trailing slash, an empty segment, `%` and every character a gateway refuses; the `.` and `..` segments are the gateway's own refusals (`unsafePath`, `src/gateway/client.ts:141-153`), caught here at registration. The SQL of migration `0645_llm_provider_settings.sql`, run as written:

```sql
ALTER TABLE ursitoare.llm_provider ADD COLUMN base_path text;
ALTER TABLE ursitoare.llm_provider ADD CONSTRAINT llm_provider_base_path_check
  CHECK (base_path IS NULL OR (base_path ~ '^(/[A-Za-z0-9._~-]+)+$' AND length(base_path) <= 128 AND base_path !~ '(^|/)\.\.?(/|$)'));
```

3. **Absent when null (D86).** `LlmProviderRecord.basePath`, `LlmProviderInput.basePath`, the view member and the `llm_provider.registered` payload member exist only when the provider has a path. A frozen deep-equal of a record, a view or a payload therefore holds (lesson z). The column is `text NULL`; the row mapper omits a NULL.
4. **No new grant.** The new column is covered by the table-level `SELECT, INSERT` of `0630`; the column grant stays `UPDATE (state, region)`, so changing a base path needs a new provider. The migration is the two statements above and creates no policy.
5. **Orders.** Store: the five checks of `add-llm-providers` (`id`, `kind`, `region`, origin, `noKeyNeeded`), then `basePath`, so every row of that unit holds (rows B6, B7). `prepareCall`: provider row, `active`, then the base path, then the adapter lookup and everything after (rows C5 to C8); a bad stored value (a row written by another path) stops the call before any lookup, check or gateway call and writes no decision row. Region route: body validation, `lockMovesTx`, read `from`, the same-region answer, `usedBy`, `changeProviderRegionTx`.
6. **The permit.** `prepareCall` sets the egress `path` and the sealed request's `path` from the composed value, so the gateway's request-equals-permit check (`src/gateway/client.ts:136`) and its fetch of `<proxyUrl>/<serviceId><path>` (`:311`) see one path. The vault `targetUrl` and the credential answer stay the origin (`add-llm-providers` decision 3).
7. **Routes.** The register body gains `basePath` `{ type: "string", minLength: 1, maxLength: 128 }`, no pattern: the store refuses a bad value, so the answer is `body/basePath` `bad_value` as for `id` and `region` there. The view schema gains an optional `basePath`; the document is regenerated in task 3.
8. **The fake LLM.** `FakeLlmOptions` gains `basePath?: string` in `test/support/fake-llm/index.ts` (the start rejects a bad value with `fake_llm_bad_base_path`; the check is the fake's own, with no import from `src/`); `server.ts` step 2 strips the prefix, which must be followed by `/`, before the `SHAPE_PATHS` lookup; a path without it is 404 `not_found` and unrecorded; `FakeLlmCall.path` keeps the full path. Both files are named in task 4.1 and edited in its red step (at most 40 changed lines each; green cannot change test support), and the test that proves the edit also needs the green change of `egress.ts`, so it fails by assertion at red.
9. **A provider's region (D57, D62).** Residency is the provider's. The route takes the lock, runs `usedBy` for `{ kind: "provider_region", providerId, from, to }` (a held flow is judged by its held version), calls `changeProviderRegionTx` with the affected list and answers it; no row and no confirmation, and started runs keep their pins. An event lists at most `AUDITED_FLOWS_MAX` (50, `src/llm/confirm.ts`, declared by `add-profile-routes`) flows and the full `count`, because an audit payload is capped at 32,768 bytes (`src/audit/event.ts:18`). `POST /models` has no `region` member. The handler builds its `DiffDeps` as the model routes do (`add-profile-editing` decision 10).
10. **Counts.** One migration (`0645` = 10 x 64 + 5, the roadmap rule of D95; below `0680` of `add-llm-node-runtimes`, which is fine because the runner applies any pending file whatever its order) and one OpenAPI path: 28 to 29 files and 72 to 73 paths (the ledger of the addendum: base 28 and 72 after U68, checked in the folders of `add-llm-node-runtimes`, `add-llm-decide` and `add-profile-routes`; U69 `add-trifecta-gate` adds 0 migrations and 0 paths, D94).
11. **The real-provider leg (D94).** `LegConfig` of `test/support/stack/real-provider.ts` takes the same optional `basePath`, so the delegate's required leg can use a free OpenAI-compatible model under a path (OpenCode Zen `/zen`). The leg run does not register a provider: it composes the path itself, as `prepareCall` does, and keeps the vault `targetUrl` the origin. The edit is in the red step of task 2.1 and fails by assertion at red because `legProblems` calls the stub of `isValidBasePath`.
12. **For U70 and U70d.** `parseProvider` accepts `basePath` absent, `null` or valid. The base path is the prefix before the adapter's own `/v1...` (OpenRouter `/api`, Groq `/openai`, OpenCode Zen `/zen`, D94). The region route answers `{ providerId, from, to, authorityChange, affectedFlows }` and `from` is a string.

## Interfaces

Given, equal to `proposal.md`, whose Scaffold bullet lists what is not scaffolded. Taken: `delivered-shapes.md`.

```ts
// src/llm/providers.ts
export const BASE_PATH_MAX: number;   // 128
export function isValidBasePath(value: unknown): value is string;
// src/llm/provider-region.ts
export function changeProviderRegionTx(tx: TenantTx, ctx: TenantContext, providerId: string, region: string, actor: AuditEventInput["actor"], deps: { clock: Clock; affected: readonly { flowId: string; flags: readonly string[]; diffHash: string }[] }): Promise<{ from: string; to: string } | null>;
// src/api/provider-region-route.ts
export function registerProviderRegionRoute(server: FastifyInstance, deps: EditingApiDeps): void;
```

## Frozen tests

Found by grepping each literal on main@96332d54 (22 files and 57 paths there; the ledger moves them to 28 and 72 before this unit). Each is edited in red and fails by assertion before the change:

- `src/llm/provider-schema.db.test.ts::C-297bfcb9 Migration 0630 stores providers and constrains them` (`add-llm-providers`): row M1's column list gains `base_path` first in sorted order (eleven columns).
- `src/main.llm-providers.test.ts::C-558d642d The public server defines five routes and the document lists them` (`add-llm-providers`): row A2's view has eleven properties, `basePath` the new one.
- `test/support/stack/reset-template.test.ts::C-654b40e1 prepareTemplate create repeat behind and refusals` line 178 (the message too), `test/support/stack/reset-main.test.ts::C-a4af60ed resetMain prepare wait refuse bad input and compose` line 101 and `test/support/stack/reset-recovery.test.ts::C-fe275e04 an interrupted reset recovers at the next start` lines 112, 118 and 153: `28` becomes `29`.
- `src/main.conventions.test.ts::C-d150bfa4 the committed OpenAPI document equals the text the real engine serves` line 126 and `src/api/people-openapi.test.ts::C-fb2cd0d1 the committed OpenAPI document describes both people routes` line 55 (the messages too): `72` becomes `73`.

The two tests of `add-llm-providers` are frozen assertions of a column and a view this unit extends; their requirements are not restated (the new requirements are ADDED and state the eleven members). Held, run unchanged: the other rows of both plans of `add-llm-providers` (every `VIEW(P)` and record deep-equal holds because an absent `basePath` adds no member), rows B1 and P1 of `add-llm-call-path` (a provider without a base path), `src/main.runs.test.ts` and `src/db/prepare.test.ts` (no route under `/api/v1/runs`, no partitioned table).

## Failure cases and security

Every failure is a row: a bad value at the database, store, route, stored row, fake start and leg; an unknown provider, a bad region, a lost race and an absent pool at the region route. Every provider call takes the brokered path; the base path is checked at the store, in the column, in `prepareCall` and by the gateway at send. No message or detail holds a request value beyond the field name.

## UNVERIFIED

Source-read, never run against a real provider or the real stack: that the real proxy forwards `/<serviceId><path>` to the upstream with the base path intact (the fake egress shows it, row X1); the real endpoint paths of OpenRouter, Groq and OpenCode Zen (recalled by this author and not read from their documentation in this session: `/api/v1/chat/completions`, `/openai/v1/chat/completions` and `/zen/v1/...`), on which the base path to enter depends. No row here is STACK-ONLY.

## Verification

Run by this author on Node 24.22.2 in a scratch copy of main@96332d54: the SQL check and `isValidBasePath`'s rule agree on 27 values (the eight valid, the eighteen invalid and one more); migration `0630` as written, then the SQL above, yields eleven columns, `23514` on `llm_provider_base_path_check`, an app-role insert of `base_path` (1 row), a `region` update (1 row) and `42501` for `base_path`; the Ajv messages of the body schema; `DR` recomputed with `stableStringify` and sha256. The scenario ids come from the criterion formula (it reproduces `C-84ee907a`). The region rows are the U67b author's text; no implementation was run.
