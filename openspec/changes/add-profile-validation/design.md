## Context

A flow node names its model with `profile: name@alias` (or the older `model_profile: name`, or neither). `authoring` owns the rule and the validator, `llm` holds a structural copy for the resolver of U67, and the registry catalogue answers L2 from what the tenant's alias rows say. This unit adds the rule, its check, the feed and the two `main.ts` sites. It adds no table, route or error code.

## Decisions

1. **One rule, two copies, one table.** `llm` and `authoring` may not import each other, so U67 holds the copy (`src/llm/profile-ref.ts`) and this unit holds `parseProfileRef`, `profileRefKey` and `effectiveProfileRef` in `src/authoring/format/catalogue.ts`. `test/support/profile-ref-vectors.ts` (21 parse rows, 9 effective rows) binds them, and `test/support/profile-ref-parity.test.ts` (outside `src/`, so no module rule applies) runs both on 2,021 texts. A `profile` text is `name@alias` (`^[a-z][a-z0-9_-]{0,63}@[a-z][a-z0-9_-]{0,31}$`), a `model_profile` text a bare name meaning `name@production` (D28), a node with neither means `default@production` (D29); the key of a text that does not parse is the raw text, which the validator reports.
2. **The catalogue feed.** `registryCatalogue` copies `extras.profileRefs` into a `Set`; `modelProfile(ref)` answers `{ ref }` for a member, or for a ref without `@` whose `<ref>@production` is a member. `loadRegistryCatalogue` runs the extension in its tenant transaction, so its failure rejects the load. `registry` imports no `llm` module: the extension is a function the composition root passes. `profileCatalogueExtension` (a new file, `src/llm/profile-catalogue.ts`, so no U67 file is edited) reads `profile_name || '@' || alias_name` of the tenant's alias rows.
3. **L2.** The `profile` helper checks `model_profile` as before and `profile` when present: a text that does not parse is `profile "<text>" must be name@alias` (the catalogue is not asked), an unknown one `profile "<text>" does not exist`, both `L2_UNKNOWN_MODEL_PROFILE` at `/nodes/<id>/profile`. A node with neither field gets none (it resolves `default@production` at run start). No code is added and no case file: `whole.test.ts` pins 115 invalid and 29 valid files and the requirement that states them is U68b's, so the L2 rows build their flows in the test.
4. **main.ts.** One unexported `profileAwareCatalogue(pool)` returns `(ctx) => loadRegistryCatalogue(pool, ctx, profileCatalogueExtension)`; `registerFlowRoutes` gets `catalogueFor: pep.pool === null ? undefined : profileAwareCatalogue(pep.pool)` (D60) and the interpreter's `catalogueFor` is `profileAwareCatalogue(database.appPool)`. Without the first, a flow naming a profile stays a draft forever. The callers at `src/api/grant-routes.ts:263` and `src/grants/store.ts:461` read no profile and stay. Until U68b bumps `VALIDATOR_VERSION`, a version validated under the new rule carries stamp 2 (accepted).

## Interfaces

Given, equal to `proposal.md` (not scaffolded: proposal § Impact).

```ts
// src/authoring/format/catalogue.ts
export type ProfileRef = { kind: "profile_alias"; name: string; alias: string } | { kind: "model_profile"; name: string };
export function parseProfileRef(text: string, field: "profile" | "model_profile"): ProfileRef | undefined;
export function profileRefKey(ref: ProfileRef): string;
export function effectiveProfileRef(node: { profile?: unknown; model_profile?: unknown }): { field: "profile" | "model_profile"; text: string; key: string };
// src/registry/catalogue.ts
export interface CatalogueExtras { readonly profileRefs: readonly string[] }
export type CatalogueExtension = (tx: TenantTx, ctx: TenantContext) => Promise<CatalogueExtras>;
export function registryCatalogue(blocks: readonly BlockVersion[], roles: readonly string[], extras?: CatalogueExtras): RegistryCatalogue;
export function loadRegistryCatalogue(pool: TenantPool, ctx: TenantContext, extension?: CatalogueExtension): Promise<Catalogue>;
// test/support/profile-ref-vectors.ts   (imports type ProfileRefCopy from src/llm/profile-ref.ts)
export const PROFILE_REF_VECTORS: readonly { field: "profile" | "model_profile"; text: string; parsed: ProfileRefCopy | null; key: string | null }[];   // the 21 rows of test-plan.md, in order
export const EFFECTIVE_VECTORS: readonly { node: { profile?: unknown; model_profile?: unknown }; field: "profile" | "model_profile"; text: string; key: string }[];   // the 9 rows of test-plan.md, in order
// src/llm/profile-catalogue.ts
export const profileCatalogueExtension: CatalogueExtension;
```

## Frozen tests

None is edited. These hold unedited (run): `src/registry/catalogue.test.ts` (`C-94cec17b`, `C-845617bb`), `src/authoring/format/catalogue.test.ts::C-118137a2`, `src/authoring/validate/whole.test.ts::C-7dd08673`, `src/main.flows.test.ts::C-f696603a`, `src/api/flow-versions.test.ts`, `flow-validate.test.ts`, `src/authoring/format/doc-terms.test.ts`, `format-doc-bound.test.ts` and `test/arch`.

## UNVERIFIED and verification

No criterion is stack-only and no provider wire shape is used. Ran (Node 24.22.2, scratch implementation on main@65a542e3 with U63's provider store and U67's code added): every row of the plan, `tsc` and `eslint` on the new files and the whole suite (tests that need `web/`, `e2e/` or git fail in the scratch copy, and `C-aebcc921` because U63's own frozen edit is not in it; none reads a literal of this unit). Each of these fails a row: either `main.ts` site reverted; the catalogue question skipped for `profile`; the llm alias pattern widened to 32 characters; the `@production` answer of `modelProfile` removed.
