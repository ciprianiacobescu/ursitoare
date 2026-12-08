import assert from "node:assert/strict";
import { test } from "node:test";

import { JournalError, callId } from "./journal.ts";
import type { CallKey } from "./journal.ts";

const K1: CallKey = {
  lineageId: "r_1",
  nodeId: "extract",
  effectSeq: 0,
  turn: 0,
  attempt: 1,
  generation: 0,
};

function assertInvalid(overrides: Partial<CallKey>, field: string): void {
  assert.throws(
    () => callId({ ...K1, ...overrides }),
    (error: unknown) => {
      assert.ok(error instanceof JournalError, "error is a JournalError");
      assert.equal(error.code, "JOURNAL_INVALID");
      assert.deepEqual(error.details, { field });
      return true;
    },
  );
}

test("C-125b6a74 I1 and I2 give the six-part id", () => {
  assert.equal(typeof callId, "function");

  let first = "";
  assert.doesNotThrow(() => {
    first = callId(K1);
  });
  assert.equal(first, "r_1:extract:0:0:1:0");

  let second = "";
  assert.doesNotThrow(() => {
    second = callId({
      lineageId: "run-1",
      nodeId: "Zeta",
      effectSeq: 2,
      turn: 3,
      attempt: 4,
      generation: 5,
    });
  });
  assert.equal(second, "run-1:Zeta:2:3:4:5");
});

test("C-125b6a74 I3 the longest key gives 301 characters inside the id pattern", () => {
  const key: CallKey = {
    lineageId: "l".repeat(128),
    nodeId: "n".repeat(128),
    effectSeq: 2147483647,
    turn: 2147483647,
    attempt: 2147483647,
    generation: 2147483647,
  };

  let id = "";
  assert.doesNotThrow(() => {
    id = callId(key);
  });
  assert.equal(id.length, 301);
  assert.match(id, /^[A-Za-z0-9._:-]{1,512}$/);
});

test("C-125b6a74 I4 to I6 a bad lineage id names lineageId", () => {
  assertInvalid({ lineageId: "a b" }, "lineageId");
  assertInvalid({ lineageId: "" }, "lineageId");
  assertInvalid({ lineageId: "l".repeat(129) }, "lineageId");
});

test("C-125b6a74 I7 and I8 a bad node id names nodeId", () => {
  assertInvalid({ nodeId: "a:b" }, "nodeId");
  assertInvalid({ nodeId: "é" }, "nodeId");
});

test("C-125b6a74 I9 to I11 a bad integer names its member", () => {
  assertInvalid({ effectSeq: -1 }, "effectSeq");
  assertInvalid({ turn: 1.5 }, "turn");
  assertInvalid({ attempt: 0 }, "attempt");
});

test("C-125b6a74 I12 and I13 a bad generation names generation", () => {
  assertInvalid({ generation: 2147483648 }, "generation");
  assertInvalid({ generation: Number.NaN }, "generation");
});

test("C-125b6a74 I14 JournalError keeps name code message and details", () => {
  const withDetails = new JournalError("JOURNAL_NOT_FOUND", "m", { callId: "x" });
  assert.ok(withDetails instanceof Error);
  assert.ok(withDetails instanceof JournalError);
  assert.equal(withDetails.name, "JournalError");
  assert.equal(withDetails.code, "JOURNAL_NOT_FOUND");
  assert.equal(withDetails.message, "m");
  assert.deepEqual(withDetails.details, { callId: "x" });

  const withoutDetails = new JournalError("JOURNAL_INVALID", "m");
  assert.deepEqual(withoutDetails.details, {});
});
