## Why

M9 lets a flow call a model, and a model call is authority: a tool, an effect, an egress host, a credential, a skill, a data region. A change that widens any of them must be seen before it takes effect. Later units (the alias move and its owner confirmation, the profile edit, a provider's region change) need one answer to "what does this change widen?", computed the same way for every change. Nothing computes it today.

Observable result: for the facts of a flow before and after a change that adds the tool `erp.create_payment@1` (effect `pay`), `diffAuthority` answers `widens_tools` with items `["erp.create_payment@1"]` and `widens_effects` with items `["pay"]`, `widens` `true`, `needsOwnerConfirmation` `false` and a `diffHash` that is `adh1_` plus 64 lowercase hex digits; when only a provider's region changes from `us` to `eu`, `widens_residency` is `true` with items `["anthropic/eu"]` and `needsOwnerConfirmation` is `true`. `authorityFactsOf` on `rf-1-core` lists its four tools (`erp.create_payment@1`, `erp.lookup_vendor@1`, `invoices.get@1`, `mail.send@1`), effects `["pay","read","send"]`, the consequential nodes `["notify_rejection","pay"]`, the guard `classify` and one residency pair.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the pure authority differ and the pure facts extractor, in the new module `authority`. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

New, in the module `authority` (`src/authority/`; `test/arch/modules.ts` already allows `core`, `authoring` and `grants`): `types.ts`, `facts.ts`, `diff.ts`, `index.ts` and their tests; a new capability `authority` with ADDED requirements only. `authorityFactsOf` reads a flow and four caller-supplied lookups into `AuthorityFacts`; `diffAuthority` turns two `AuthorityFacts` and a grant re-confirmation list into ten flags, a detail list, the pass-through list and the `diffHash` of the subject; `diffHash` is the stable name of one change. No table, clock, network, migration, route, API error code, Cedar action, module edge, part, web change or `docs/` edit. Eight flags can be `true`; `widens_exposure` and `widens_run_as` are in the type and always `false` (reserved). Region belongs to the provider only: a node's `provider/region` pair is what its resolver answers for the provider its profile reaches, so an author cannot set one and a provider's region change is a `provider_region` subject.

## Impact

- **Scaffold:** signature stubs for the interfaces below are on the base branch (scaffold, `docs/decisions/0002`) in the three files their headers name: `AUTHORITY_FLAG_NAMES` and `RESERVED_AUTHORITY_FLAGS` hold `[]` (cast to their tuple types), the two functions throw `Error("not implemented")`. Not scaffolded: `src/authority/index.ts` (task 7.1 creates it, with the value and type export lines; the module-purity test reads it after `existsSync`).
- **Depends on:** U24 `add-test-catalogue`, U27 `add-flow-registry`, U41 `add-hook-checker`, U49 `add-grants-model`, U49b `add-policy-deploy`. Added, for names it gives: U22 `add-flow-format-model`. All are merged; `delivered-shapes.md` restates every name used, with file and line.
- **Changed:** no existing test is edited. These hold: `test/arch/modules.test.ts` (the graph has the row `authority`; a directory `src/authority/` with an `index.ts` is what it expects), `test/arch/imports.test.ts` and the other architecture rules (probed in a scratch copy: `checkAll` over a tree holding the three files reports no violation).
- Shapes of the delivered names above: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (exact shapes in `design.md` § Interfaces; one declaration per name, each file named in its header)

```ts
// src/authority/types.ts (exported from src/authority/index.ts)
export const AUTHORITY_FLAG_NAMES: readonly ["widens_tools", "widens_effects", "widens_egress", "widens_grants", "widens_credentials", "widens_skills_or_context", "widens_residency", "guards_consequential", "widens_exposure", "widens_run_as"];
export type AuthorityFlag = (typeof AUTHORITY_FLAG_NAMES)[number];
export type AuthorityFlags = Readonly<Record<AuthorityFlag, boolean>>;
export const RESERVED_AUTHORITY_FLAGS: readonly ["widens_exposure", "widens_run_as"];   // documented as reserved; never true in M9
export interface Residency { provider: string; region: string }
export interface GuardFact { nodeId: string; digest: string }           // digest: lowercase hex sha256
export interface AuthorityFacts {
  readonly tools: readonly string[];              // sorted, unique block refs the flow can call: block nodes, block hooks, agent tools
  readonly effects: readonly ("read" | "write" | "send" | "pay")[];     // sorted, unique, over the catalogue defs of those tools
  readonly consequentialNodes: readonly string[]; // sorted ids of block nodes whose effect is write, send or pay
  readonly egressHosts: readonly string[];        // sorted, unique `host[:port]` of the tools' origins (resolver)
  readonly credentials: readonly string[];        // sorted, unique credential ids (resolver)
  readonly skillsAndContext: readonly string[];   // sorted tokens `skill:<name>` and `context:<source>` from LLM tuning fields
  readonly residency: readonly Residency[];       // sorted by provider then region, unique (resolver)
  readonly guards: readonly GuardFact[];          // sorted by nodeId: llm.decide nodes that can reach a send or pay block
}
export interface LlmNodeView { nodeId: string; kind: "llm.extract" | "llm.generate" | "llm.decide" | "agent"; profile: string | null; modelProfile: string | null }
  // the raw node fields: the facts extractor knows no default; a caller whose unset profile means a default applies it in its resolvers before they answer `residencyOf` and `behaviourOf`
export interface FactResolvers {
  egressHostsOf(toolRef: string): readonly string[];        // [] when unknown
  credentialOf(toolRef: string): string | null;
  residencyOf(node: LlmNodeView): Residency | null;        // the provider's id and registered region reached through the node's effective profile; null when it does not resolve
  behaviourOf(node: LlmNodeView): string;                   // digest of the resolved profile version's behaviour fields, "" when none
}
export type DiffSubject =
  | { kind: "flow_versions"; oldHash: string; newHash: string }
  | { kind: "alias_move"; alias: string; fromVersion: number; toVersion: number }
  | { kind: "profile_version"; name: string; alias: string; fromVersion: number; toVersion: number }
  | { kind: "provider_region"; providerId: string; from: string; to: string };    // a provider's region change
export interface AuthorityDiff {
  readonly diffHash: string;                                            // diffHash(subject)
  readonly flags: AuthorityFlags;
  readonly details: readonly { flag: AuthorityFlag; items: readonly string[] }[];   // flags that are true, in AUTHORITY_FLAG_NAMES order; items sorted
  readonly reconfirmations: readonly Reconfirmation[];                  // passed through, sorted by (grantId, nodeId)
  readonly widens: boolean;                                             // any widens_* flag is true
  readonly needsOwnerConfirmation: boolean;                             // widens_residency || guards_consequential
}
// src/authority/facts.ts
export function authorityFactsOf(flow: Flow, catalogue: Catalogue, resolvers: FactResolvers): AuthorityFacts;
// src/authority/diff.ts
export function diffHash(subject: DiffSubject): string;                 // "adh1_" + sha256 hex of stableStringify(subject)
export function diffAuthority(input: {
  before: AuthorityFacts; after: AuthorityFacts;
  reconfirmations: readonly Reconfirmation[]; subject: DiffSubject;
}): AuthorityDiff;
```

**Interfaces taken:** the names of `delivered-shapes.md` (`Flow`, `FlowNode` kinds, `Catalogue`, `BlockDef`, `Effect`, `hookPlacements`, `augmentedSuccessors`, `valueFields`, `stableStringify`, `Reconfirmation`, `loadTestFlow`).

## Out of scope

Reading any table, calling `reconfirmationsFor` (the caller passes its result), resolving a profile, an alias or a provider, the confirmation step and its routes, `run_as` and exposure (the two reserved flags), the Director, any route, any page, and the walk of `foreach`, `subflow` and `delegate` nodes (no M9 runtime runs them).
Every test file starts with `assert.equal(typeof <function under test>, "function")`, wraps a stub call (`try`/`catch`) so a stub's throw fails by assertion, and has no `.`, `[` or `::` in test names. Red tests import from the file the Interfaces header names, never from `index.ts`. Values: `test-plan.md`. No frozen test is edited.
