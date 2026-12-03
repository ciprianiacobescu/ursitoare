## Context

A flow's authority is what it can call, send, pay, reach and ask a model to decide. M9 adds the model to that list, so a change to a profile, a model alias or a provider can widen what a flow does without a new flow version. This unit computes the answer as data: two pure functions that touch no table and no clock. The caller (a later unit) reads the tables, builds the four resolvers, runs `reconfirmationsFor` and decides what to do with the flags.

## Decisions

1. **Module.** `src/authority/` is the module `authority` (`test/arch/modules.ts`: `core`, `authoring`, `grants`). `authoring` may import only `core`, so the code could not live there and use `grants`. The value imports are `authoring` only (`hookPlacements`, `augmentedSuccessors`, `valueFields`, `stableStringify`); `grants` is imported for the type `Reconfirmation`, with `import type`, so the module never loads the grants store. `node:crypto` is the only other import. No `fs`, `pg`, `fetch`, `process`, `Date`, `Math.random` or `console`.
2. **Order and sets.** "Sorted" is ascending UTF-16 code-unit order (the order of `<` on strings), "unique" removes duplicates. Every list of `AuthorityFacts` is read as a set by `diffAuthority`: order and duplicates change nothing, so two callers that build the same facts differently get the same diff.
3. **The walk of `authorityFactsOf`.** It visits `Object.entries(flow.nodes)` in insertion order and skips a node that is not an object. A `block` node whose `uses` is a string adds `uses`; for every node `hookPlacements(flow, id, catalogue)` adds the `uses` string of each block hook (`pre` and `post`; rule hooks included; a kind that takes no hooks yields none); an `agent` node adds each string of `tools`; an `llm.extract`, `llm.generate`, `llm.decide` or `agent` node adds `skill:<name>` for each string of `skills` and `context:<source>` for each `context` entry whose `source` is a string. A value of another type is ignored. A tool the catalogue does not know stays in `tools` and adds no effect. `flow.nodes` missing or not an object gives all-empty facts. Node ids are read as own keys (`Object.entries`, `Object.hasOwn`), so `__proto__` is an ordinary id.
4. **Effects.** `effects` holds `catalogue.block(tool)?.effect` of each tool in `tools`, sorted, unique, only when it is `read`, `write`, `send` or `pay`. `consequentialNodes` holds the ids of nodes with `kind` `block` and a string `uses` whose effect is `write`, `send` or `pay`; a tool reached only through a hook or an agent is in `tools` and `effects` and not in `consequentialNodes`.
5. **Resolver calls.** `egressHostsOf` and `credentialOf` are called once per tool of `tools`, in sorted order; hosts are the strings answered, a credential counts only when it is a non-empty string. `residencyOf` is called once per `llm.*` or `agent` node, in node order, with `{ nodeId, kind, profile, modelProfile }` where each of the two is the node's `profile` or `model_profile` when a string and `null` otherwise; an answer other than `null` adds the pair (copied). `behaviourOf` is called once per guard, in node order, with the same view. A resolver's or the catalogue's own throw is not caught: the error reaches the caller unchanged, because facts with a missing part would hide a widening. Only an unknown tool, an unresolved residency and malformed node fields are tolerated.
6. **Guards.** An `llm.decide` node is a guard when, starting from the targets of its `cases` that are node ids and walking `augmentedSuccessors(flow, catalogue)` (the targets included, each node once, so a loop ends), the walk meets a `block` node whose effect is `send` or `pay`. A `write` does not make a guard. The digest is the lowercase hex sha256 of `stableStringify` of `{ instructions, outcomes, cases, input: valueFields(node), profile, modelProfile, behaviour }` with `profile` and `modelProfile` the view's `null` or string and `behaviour` the answer of `behaviourOf(view)`. Array order is part of the digest (`outcomes`); object key order is not. A fact outside that list (for example `tags`) does not change it. A profile edit that changes `behaviourOf` changes the digest and so flips `guards_consequential` with no flow change.
7. **Flags.** A flag is `true` exactly when its item list is not empty; the rules per flag are the requirements of the spec. `widens_grants` lists the unique sorted grant ids and then the sorted new node ids, and the two groups are not merged (`["z9","a1"]` is valid). `guards_consequential` lists the guards of `after` with no guard of the same id and digest in `before`. The two reserved flags have no rule and are `false`.
8. **Output.** `flags` holds the ten names in `AUTHORITY_FLAG_NAMES` order and `details` one entry per true flag in that order. `needsOwnerConfirmation` is `widens_residency || guards_consequential`, so a guard change alone gives `widens` `false` and `needsOwnerConfirmation` `true`. `reconfirmations` is a copy, each element copied as `{ grantId, nodeId, from, to }`, sorted by `grantId`, `nodeId`, `from`, `to` (`null` first). Nothing in the output shares an array or object with an input, and no input is changed. `subject` feeds only `diffHash`.
9. **`diffHash`.** `adh1_` plus the lowercase hex sha256 of `stableStringify(subject)` (UTF-8): a changed member of any kind changes the hash and the member order does not.

## Interfaces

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

## Failure cases

- Equal facts, a narrowing, an empty `before` (every item new) and a `read` added to empty effects are all defined: test-plan rows A1, T4, E1, T9.
- `authorityFactsOf` never throws for an empty flow, a flow without `nodes`, non-object nodes, wrong-typed `uses`, `tools`, `skills` or `context`, or a tool the catalogue lacks. A throwing resolver or catalogue propagates its own error object (row X6).
- A resolver answering `null` for `residencyOf` and `credentialOf`, or `[]` for `egressHostsOf`, adds nothing.
- Input is never changed: the tests pass deeply frozen inputs, so a write throws inside the wrapped call and fails by assertion.
- Nothing here is stored: no `details` reaches a run, so the `jsonb` rule has no subject.

## Frozen tests

None changed. `test/arch/modules.test.ts:60-106` and the other `test/arch` rules hold (the row `authority` exists at `test/arch/modules.ts:16`).

## Verification

Run in a scratch copy with Node 24.22.2, never in the worktree: a reference implementation of the rules above and a test written from each row of `test-plan.md` (all pass; the digest, the five hashes and the `rf-1-core` facts below were computed by it and, for the five hashes and the three guard digests, recomputed independently in Python from the literal payload as sorted-key compact JSON); `tsc --noEmit` over the files with the repo's `tsconfig.json` (no error); `checkAll` of `test/arch/rules.ts` over that tree (no violation). The `rf-1-core` YAML was read at `test/support/catalogue/flows/rf-1-core.yaml`.

## UNVERIFIED

Nothing. The unit is pure functions over data: no provider wire shape, no stack behaviour and no STACK-ONLY criterion. Which resolvers a caller wires, and what it does with a flag, belong to the units that call this one.
