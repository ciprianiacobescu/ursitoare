// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

export interface Price {
  inputMicrosPerMtok: number;
  outputMicrosPerMtok: number;
  currency: string;
}

export function priceOf(
  _usage: { inputTokens: number | null; outputTokens: number | null },
  _price: Price | null,
): { costMicros: number | null; currency: string | null } {
  throw new Error("not implemented");
}
