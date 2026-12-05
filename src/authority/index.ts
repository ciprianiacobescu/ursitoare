export { AUTHORITY_FLAG_NAMES, RESERVED_AUTHORITY_FLAGS } from "./types.ts";
export type {
  AuthorityFlag,
  AuthorityFlags,
  Residency,
  GuardFact,
  AuthorityFacts,
  LlmNodeView,
  FactResolvers,
  DiffSubject,
  AuthorityDiff,
} from "./types.ts";
export { authorityFactsOf } from "./facts.ts";
export { diffAuthority, diffHash } from "./diff.ts";
