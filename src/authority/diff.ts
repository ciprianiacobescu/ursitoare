// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Reconfirmation } from "../grants/index.ts";
import type { AuthorityDiff, AuthorityFacts, DiffSubject } from "./types.ts";

export function diffHash(_subject: DiffSubject): string {
  throw new Error("not implemented");
}

export function diffAuthority(_input: {
  before: AuthorityFacts;
  after: AuthorityFacts;
  reconfirmations: readonly Reconfirmation[];
  subject: DiffSubject;
}): AuthorityDiff {
  throw new Error("not implemented");
}
