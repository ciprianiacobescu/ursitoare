## Why

A flow names an approved fact by uri in the `context` of an LLM node. Nothing yet checks that the uri is registered, that a scope cannot hold model output, or that a private fact counts as private data. This change makes the validator ask the registry: a `context` entry names a registered, unretired source or it is an error; its shape and plain-text scope are closed in L1; a private source, or one the registry does not answer, is a `reads_private` site; and the validator version moves to 4, so earlier validations are stale.

Observable result: alice (`author`) validates a draft whose `llm.extract` node `n` has `context: [{ source: "resource://policies/ap-limits", tier: approved }]`. With the source registered the version is `validated` and stamped 4; unregistered or retired it stays `draft` with one `L2_UNKNOWN_CONTEXT_SOURCE` at `/nodes/n/context/0/source`; a scope that holds a `${{` reference is `L1_REF_NOT_ALLOWED`; a private fact beside an untrusted read and a `mail.send@1` block raises `W_LETHAL_TRIFECTA`; a version stamped 3 is refused at run start (`validation_stale`) until validated again.

Batch `m10-assist` (U71, U71v, U71a, U72a, U72, U72b, U73a, U73s, U73 in plan order; closing unit `add-web-authoring-assist`, test `e2e/test_m10_assist.py`, acceptance profile `none`) delivers M10: an author describes a flow and the LLM author drafts it; approved-fact context reaches LLM nodes. This unit: the validator side of approved facts (L1 shapes, the L2 registry check, private reads, the catalogue feed, validator version 4). After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack run of the journey, not by a gate. M10 delegate rulings: in the private run directory.

## What Changes

- New `src/registry/context-catalogue.ts`, the case file `test/support/flow-cases/invalid/l2-unknown-context-source.yaml` and the test files of `tasks.md`. MODIFIED: `flow-validation` x5, `flow-registry` x2, `interpreter` x3, `taint` x1; ADDED: `flow-validation` x1, `taint` x1, `flow-format` x1, `registry-blocks` x2.
- Edited by name: `src/authoring/format/{catalogue,index}.ts`, `src/authoring/validate/{schema,l1,l2,codes,version,diagnostics}.ts`, `src/authoring/taint/capabilities.ts`, `src/registry/{catalogue,index}.ts`, `src/main.ts` (one function), `test/support/error-codes.ts`, `docs/authoring/{diagnostics,format}.md` and the frozen tests of `design.md`. No migration, route, API error code, Cedar action, dependency or module edge.

## Impact

- **Scaffold:** signature stubs for the interfaces below are on the base branch in the files their headers name (a function throws `Error("not implemented")`; `contextCatalogueExtension` throws), with the type-only export line of `ContextSourceDef`. Not scaffolded: `Catalogue.contextSource?` and `CatalogueExtras.contextSources?`, the value export lines of `src/registry/index.ts`, the new error code, the L1, L2 and capabilities branches, `VALIDATOR_VERSION` 4, the diagnostics entry and section, the case file, the `format.md` paragraph, the `src/main.ts` edit and the frozen-test edits (red steps).
- **Depends on:** in plan: U71 `add-context-sources` (`headsOfContextSources`, `ContextHead`, and the registration and retirement functions the DB rows use). Merged and archived: U23 `add-taint-static`, U25 `add-flow-validator`, U26 `add-block-registry`, U27b `add-validator-version`; from M9 `add-profile-validation` (U67e: `CatalogueExtras`, `CatalogueExtension`, the third parameter of `registryCatalogue` and `loadRegistryCatalogue`, `profileCatalogueExtension`, `profileAwareCatalogue`, the L2 `profile` helper), `add-llm-node-runtimes` (U68: the tuning schema and `docs/authoring/format.md`) and `add-llm-decide` (U68b: `VALIDATOR_VERSION` 3, the counts it left, the tests that pin them and the requirement texts restated here).
- **Frozen tests:** fifteen are edited in place, split so that no task names more than five (`design.md` § Frozen tests). Three requirements outside the batch's list of changed requirements pin a number this change moves, so it owns them (the precedent of `add-llm-decide`): `interpreter` "Validating again makes a stale version runnable" and "A failing validation does not make a stale version runnable", and `taint` "Produced taint follows one per-kind rule for the validator and the runtime". After this change: 49 flow codes, 64 diagnostics, 117 invalid cases, taint corpus 159 documents and 635 nodes, `VALIDATOR_VERSION` 4.
- **Interfaces taken:** the names of `delivered-shapes.md`: merged, or given by `add-context-sources`.

**Interfaces given** (exact shapes in `design.md` § Interfaces)

```ts
// src/authoring/format/catalogue.ts
export interface ContextSourceDef { uri: string; tier: "approved"; dataClass: "public" | "private" }
// Catalogue gains: contextSource?(uri: string): ContextSourceDef | undefined   (synchronous)
// CatalogueExtras gains: contextSources?: readonly ContextSourceDef[]
// src/registry/catalogue.ts
// registryCatalogue(blocks, roles, extras?) now ALWAYS has contextSource (undefined for every uri not fed)
export function composeCatalogueExtensions(...extensions: readonly CatalogueExtension[]): CatalogueExtension;
// src/registry/context-catalogue.ts
export const contextCatalogueExtension: CatalogueExtension;
```

## Out of scope

Assembly and budgets of a context block (U71a); the store and its routes (U71); context sources in the CLI catalogue file (`ursitoare flow validate --catalogue`: a flow with `context:` fails L2 there); a shipped policy that forbids a source; a scope that narrows a read; activation, which re-validates with the composed catalogue.
