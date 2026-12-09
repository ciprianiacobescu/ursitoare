## Why

A profile names the model a node uses; authors need routes to save profile versions and to bind and move a profile's aliases (`production`, `candidate`). A move must show, per flow, what it changes and hold what needs the owner's confirmation, exactly as a model alias move does (`add-profile-editing`). A first binding has nothing to hold: it takes effect at once and is reported.

Observable result: alice saves version 3 of `default` (201, `production` still at 1). Carol moves `default@production` from 1 to 2, a version that changes the temperature: `rf-1-core`, whose `classify` decide guards a payment, is listed with `guards_consequential` and held at version 1; `triage-reads`, whose decide guards only reads, is listed with no flag and follows the new version. Alice binds `fast@production` for the first time: the answer says `from: null`, lists `triage-named` with `firstBinding: true` and `widens_residency`, no row is written, and a run started afterwards pins it.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the profile read, save and alias-move routes, the first binding and the audit of it. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- New `src/api/profile-routes.ts` and five test files; three names added to files of `add-profile-editing` (`recordFirstBindingTx` and `AUDITED_FLOWS_MAX` in `src/llm/confirm.ts`, `settleFirstBindingTx` in `src/api/profile-diff.ts`). Capability `profile-routes` ADDED; no requirement of another capability is modified. Edited by name: `src/api/index.ts` (export line), `src/main.ts` (one call), `docs/api/openapi.json` (regenerated) and two frozen tests. No migration, API error code, Cedar action, context or module edge.

## Impact

- **Scaffold:** signature stubs for the names below are on the base branch in the files their headers name (functions throw `Error("not implemented")`, `AUDITED_FLOWS_MAX` holds 50). Not scaffolded: the export lines of `src/llm/index.ts` and `src/api/index.ts`; the call in `src/main.ts`; `docs/api/openapi.json`; the frozen-test edits (red step).
- **Depends on:** `add-profile-editing` (U67b): the migration `0675` table and the confirmation store (`lockMovesTx`, `holdTx`, `confirmTx`, `releaseTx`, `heldRowsTx`, `listHeld`, `headVersionTx`), `src/api/profile-diff.ts` (`settleMoveTx`, `usedBy`, `factResolvers`, `behaviourDigest`, `editingApiError`, `EditingApiDeps`, `DiffDeps`, `SettledMove`, `AffectedFlow`), the confirmation routes (they already confirm and list `profile` rows) and `test/support/profile-editing-seed.ts`; `add-model-profiles` (U67): the profile store, `resolveProfile`, `ProfileError`; `add-authority-differ` (U65): `DiffSubject`, `diffAuthority`; `add-profile-validation` (U67e): `effectiveProfileRef(node)` (D75). Merged names are restated in `delivered-shapes.md`.
- **Frozen tests (`design.md` § Frozen tests):** `src/main.conventions.test.ts::C-d150bfa4 the committed OpenAPI document equals the text the real engine serves` and `src/api/people-openapi.test.ts::C-fb2cd0d1 the committed OpenAPI document describes both people routes` (68 paths become 72).
- **Rulings:** E5, D59 (the confirmation set includes flows that resolve through the implicit default), D65 (a first binding takes effect at once), D75 (`effectiveProfileRef` is U67e's), D78 (this unit is split from U67b), D7, D8, D50.
- Shapes of the delivered names above: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (exact shapes in `design.md` § Interfaces)

```ts
// src/llm/confirm.ts   (U67b creates the file; this unit adds these two names)
export const AUDITED_FLOWS_MAX: number;   // 50
export function recordFirstBindingTx(tx: TenantTx, ctx: TenantContext, row: { name: string; alias: string; version: number; flows: readonly { flowId: string; flags: readonly string[] }[] }, actor: AuditEventInput["actor"], deps: { clock: Clock }): Promise<void>;
// src/api/profile-diff.ts   (U67b creates the file; this unit adds this name)
export function settleFirstBindingTx(tx: TenantTx, deps: DiffDeps, ctx: TenantContext, bound: { name: string; alias: string; version: number }, actor: AuditEventInput["actor"], clock: Clock): Promise<SettledMove>;
// src/api/profile-routes.ts
export function registerProfileRoutes(server: FastifyInstance, deps: EditingApiDeps): void;
```

## Out of scope

The model alias routes, the confirmation routes and the differ (U67b); a provider's region route (U64b); alias grants (U67c); the web pages (U70a).
