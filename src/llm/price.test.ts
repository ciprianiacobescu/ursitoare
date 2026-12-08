import assert from "node:assert/strict";
import { test } from "node:test";

import { priceOf } from "./price.ts";
import type { Price } from "./price.ts";

const P1: Price = { inputMicrosPerMtok: 3000000, outputMicrosPerMtok: 15000000, currency: "USD" };

test("C-72407bf1 P1 exact cost of 11 and 18 tokens is 303 USD", () => {
  assert.deepEqual(priceOf({ inputTokens: 11, outputTokens: 18 }, P1), {
    costMicros: 303,
    currency: "USD",
  });
});

test("C-72407bf1 P2 rounds up rather than down", () => {
  const price: Price = { inputMicrosPerMtok: 1, outputMicrosPerMtok: 1, currency: "EUR" };
  assert.deepEqual(priceOf({ inputTokens: 1, outputTokens: 1 }, price), {
    costMicros: 1,
    currency: "EUR",
  });
});

test("C-72407bf1 P3 rounds 666.000666 up to 667", () => {
  const price: Price = { inputMicrosPerMtok: 1000001, outputMicrosPerMtok: 1000001, currency: "USD" };
  assert.deepEqual(priceOf({ inputTokens: 333, outputTokens: 333 }, price), {
    costMicros: 667,
    currency: "USD",
  });
});

test("C-72407bf1 P4 is exact where floats round down", () => {
  const price: Price = { inputMicrosPerMtok: 2250000001, outputMicrosPerMtok: 0, currency: "USD" };
  assert.deepEqual(priceOf({ inputTokens: 4000000001, outputTokens: 0 }, price), {
    costMicros: 9000000006251,
    currency: "USD",
  });
});

test("C-72407bf1 P5 and P6 zero usage or zero rates cost zero", () => {
  assert.deepEqual(priceOf({ inputTokens: 0, outputTokens: 0 }, P1), {
    costMicros: 0,
    currency: "USD",
  });
  const free: Price = { inputMicrosPerMtok: 0, outputMicrosPerMtok: 0, currency: "USD" };
  assert.deepEqual(priceOf({ inputTokens: 100, outputTokens: 200 }, free), {
    costMicros: 0,
    currency: "USD",
  });
});

test("C-72407bf1 P7 a null count or price gives null cost and currency", () => {
  assert.deepEqual(priceOf({ inputTokens: null, outputTokens: 18 }, P1), {
    costMicros: null,
    currency: null,
  });
  assert.deepEqual(priceOf({ inputTokens: 11, outputTokens: null }, P1), {
    costMicros: null,
    currency: null,
  });
  assert.deepEqual(priceOf({ inputTokens: 11, outputTokens: 18 }, null), {
    costMicros: null,
    currency: null,
  });
});

test("C-72407bf1 P8 refuses a bad price or usage before any arithmetic", () => {
  assert.throws(() => priceOf({ inputTokens: -1, outputTokens: 0 }, P1), {
    name: "RangeError",
    message: "price or usage is invalid",
  });
  assert.throws(() => priceOf({ inputTokens: 1.5, outputTokens: 0 }, P1), {
    name: "RangeError",
    message: "price or usage is invalid",
  });
  const lowerCurrency: Price = { inputMicrosPerMtok: 1, outputMicrosPerMtok: 1, currency: "usd" };
  assert.throws(() => priceOf({ inputTokens: 1, outputTokens: 1 }, lowerCurrency), {
    name: "RangeError",
    message: "price or usage is invalid",
  });
  const negativeRate: Price = { inputMicrosPerMtok: -1, outputMicrosPerMtok: 1, currency: "USD" };
  assert.throws(() => priceOf({ inputTokens: 1, outputTokens: 1 }, negativeRate), {
    name: "RangeError",
    message: "price or usage is invalid",
  });
});

test("C-72407bf1 P8 refuses a cost above the safe integer range", () => {
  assert.throws(() => priceOf({ inputTokens: 9007199254740991, outputTokens: 0 }, P1), {
    name: "RangeError",
    message: "cost is out of range",
  });
});

test("C-72407bf1 P9 is exact at the micro boundary", () => {
  const price: Price = { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 1, currency: "USD" };
  assert.deepEqual(priceOf({ inputTokens: 3000000, outputTokens: 1 }, price), {
    costMicros: 3000001,
    currency: "USD",
  });
});
