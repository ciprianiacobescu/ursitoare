// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import { createHash } from "node:crypto";

import { stableStringify } from "../authoring/index.ts";
import type { Reconfirmation } from "../grants/index.ts";
import type { AuthorityDiff, AuthorityFacts, DiffSubject } from "./types.ts";

export function diffHash(subject: DiffSubject): string {
  return "adh1_" + createHash("sha256").update(stableStringify(subject), "utf8").digest("hex");
}

export function diffAuthority(_input: {
  before: AuthorityFacts;
  after: AuthorityFacts;
  reconfirmations: readonly Reconfirmation[];
  subject: DiffSubject;
}): AuthorityDiff {
  throw new Error("not implemented");
}
