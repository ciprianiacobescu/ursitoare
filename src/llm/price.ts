export interface Price {
  inputMicrosPerMtok: number;
  outputMicrosPerMtok: number;
  currency: string;
}

const MICROS_PER_MTOK = 1_000_000n;
const CURRENCY = /^[A-Z]{3}$/;
const MAX_SAFE_COST = BigInt(Number.MAX_SAFE_INTEGER);

function isSafeCount(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

export function priceOf(
  usage: { inputTokens: number | null; outputTokens: number | null },
  price: Price | null,
): { costMicros: number | null; currency: string | null } {
  if (price === null) {
    return { costMicros: null, currency: null };
  }

  const { inputTokens, outputTokens } = usage;
  if (inputTokens === null || outputTokens === null) {
    return { costMicros: null, currency: null };
  }

  if (
    !isSafeCount(inputTokens) ||
    !isSafeCount(outputTokens) ||
    !isSafeCount(price.inputMicrosPerMtok) ||
    !isSafeCount(price.outputMicrosPerMtok) ||
    !CURRENCY.test(price.currency)
  ) {
    throw new RangeError("price or usage is invalid");
  }

  const numerator =
    BigInt(inputTokens) * BigInt(price.inputMicrosPerMtok) +
    BigInt(outputTokens) * BigInt(price.outputMicrosPerMtok);
  const costMicros = (numerator + MICROS_PER_MTOK - 1n) / MICROS_PER_MTOK;

  if (costMicros > MAX_SAFE_COST) {
    throw new RangeError("cost is out of range");
  }

  return { costMicros: Number(costMicros), currency: price.currency };
}
