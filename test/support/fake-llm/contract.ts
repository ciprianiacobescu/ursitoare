// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { LlmShape } from "./index.ts";

type ContractTarget = {
  origin: string;
  host?: string;
  credential: (shape: LlmShape) => Record<string, string>;
};

type ContractRow = { name: string; ok: boolean; detail: string };

export async function fakeLlmContract(_target: ContractTarget): Promise<ContractRow[]> {
  throw new Error("not implemented");
}

export async function transcriptContract(_target: ContractTarget): Promise<ContractRow[]> {
  throw new Error("not implemented");
}
