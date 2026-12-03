// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { FakeLlmReply, LlmShape } from "./index.ts";
import type { Transcript } from "./transcripts.ts";

export interface CassetteEntry {
  key: string;
  shape: LlmShape;
  model: string;
  reply: FakeLlmReply;
  provenance: "documented" | "recorded";
}

export interface Cassette {
  version: 1;
  entries: readonly CassetteEntry[];
}

export function cassetteKey(_shape: LlmShape, _body: Uint8Array): string {
  throw new Error("not implemented");
}

export function replayCassette(
  _c: Cassette,
  _shape: LlmShape,
  _body: Uint8Array,
): CassetteEntry | null {
  throw new Error("not implemented");
}

export function cassetteOf(_transcripts: readonly Transcript[]): Cassette {
  throw new Error("not implemented");
}
