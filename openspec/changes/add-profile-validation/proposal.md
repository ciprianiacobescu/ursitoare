## Why

The validator must tell a real profile from a typo. A node's `profile: name@alias` has to parse the same way in `authoring` and in `llm`, L2 has to check it against the tenant's profile aliases, and both places that validate or start a flow (the editor's Validate route and the interpreter) have to see those aliases. Without the second `main.ts` site a flow naming a profile stays a draft forever.

Observable result: with profile `default` bound to `production` the Validate route answers `validated` for `profile: default@production` and for `model_profile: default`, and `draft` with one `L2_UNKNOWN_MODEL_PROFILE` at `/nodes/n/profile` for `profile: nope@production`; the interpreter's catalogue answers `{ ref: "default@production" }` for `default@production` and for `default`; a malformed `profile: fast` is reported as `must be name@alias`; the format document states the syntax.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the `profile: name@alias` rule, its L2 check, the catalogue feed and both validation sites. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- New `src/llm/profile-catalogue.ts`, `test/support/profile-ref-vectors.ts` and seven test files. Capability `profile-validation` ADDED; `registry-blocks`, `flow-format` and `flow-validation` MODIFIED (one requirement each, whole).
- Edited by name: `src/authoring/format/{catalogue,index}.ts`, `src/authoring/validate/l2.ts`, `src/registry/{catalogue,index}.ts`, `src/llm/index.ts` (one export line), `src/main.ts` and `docs/authoring/format.md`. No migration, route, API error code, Cedar action, dependency or module edge; no frozen test is edited.

## Impact

- **Scaffold:** signature stubs for the interfaces below are on the base branch in the files their headers name (functions throw `Error("not implemented")`, `profileCatalogueExtension` is a function that throws, the two vector tables hold their rows), and the type-only export lines of `src/registry/index.ts` and `src/authoring/format/index.ts` for the types below. Not scaffolded: the third parameter of `registryCatalogue` and `loadRegistryCatalogue`; the `profile` branch of the L2 helper; the value export lines of `src/authoring/format/index.ts`, `src/registry/index.ts` and `src/llm/index.ts`; the `src/main.ts` edits; the `docs/authoring/format.md` paragraph.
- **Depends on:** `add-model-profiles` (U67, in plan): `parseProfileRefCopy` and `effectiveProfileKey` of `src/llm/profile-ref.ts`, the tables `node_profile_version`, `node_profile_alias` and `model_alias*`, the stores `createModelAliasTx`, `createProfileVersionTx` and `moveProfileAliasTx` (fixtures) and `src/llm/index.ts`; `add-llm-providers` (U63, in plan): `registerLlmProviderTx` (fixtures). Merged names are restated in `delivered-shapes.md`.
- **Frozen tests:** none is edited (`design.md` § Frozen tests). No flow case file is added: 47 codes, 115 invalid and 29 valid files stay.
- **Rulings:** E10 (`profile: name@alias` against `catalogue.modelProfile` fed from outside `registry`), D28, D29, D60 (both catalogue sites), D65 (a first binding is seen at once), D7, D8.
- Shapes of the delivered names above: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (exact shapes in `design.md` § Interfaces)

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

## Out of scope

The tables, stores, resolver and run pin (U67); the routes (U67f), the differ call and the owner confirmation (U67b); `startRun` and the node runtimes (U68); `VALIDATOR_VERSION` and a flow case for the new rule (U68b); a diagnostics entry (no code is added).
