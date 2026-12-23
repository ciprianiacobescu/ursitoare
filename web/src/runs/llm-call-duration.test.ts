/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { callRows } from "./llm-calls.ts";
import type { LlmCallView } from "./llm-calls.ts";

const BASE: LlmCallView = {
  callId: "run_1:extract:0:0:1:0",
  nodeId: "extract",
  effectSeq: 0,
  turn: 0,
  attempt: 1,
  generation: 0,
  state: "received",
  modelAlias: "haiku-fast",
  providerId: "prov_1",
  snapshotResolved: "fake-haiku-2026-12-01",
  snapshotReported: null,
  requestDigest: "rq1",
  responseDigest: "rs1",
  inputTokens: 120,
  outputTokens: 45,
  costMicros: 303,
  currency: "USD",
  taint: ["extracted"],
  reissueCount: 0,
  supersedes: null,
  decisionId: null,
  errorCode: null,
  startedAt: "2026-12-01T10:00:00.000000Z",
  endedAt: "2026-12-01T10:00:07.300000Z",
  attempts: [
    {
      issuedAt: "2026-12-01T10:00:00.000000Z",
      requestDigest: "rq1",
      responseDigest: "rs1",
      inputTokens: 120,
      outputTokens: 45,
      costMicros: 303,
      outcome: "received",
    },
  ],
};

test("C-3f2b3a3e an LLM call shows Duration only once it has ended", () => {
  const ended = callRows(BASE);
  const open = callRows({
    ...BASE,
    callId: "run_1:extract:0:0:2:0",
    attempt: 2,
    state: "sent",
    responseDigest: null,
    startedAt: "2026-12-01T10:00:08.000000Z",
    endedAt: null,
    attempts: [
      {
        issuedAt: "2026-12-01T10:00:08.000000Z",
        requestDigest: "rq2",
        responseDigest: null,
        inputTokens: null,
        outputTokens: null,
        costMicros: null,
        outcome: "sent",
      },
    ],
  });

  assert.deepEqual(
    ended.details.filter((detail) => detail.term === "Duration"),
    [{ term: "Duration", value: "7.3 s" }],
  );
  assert.deepEqual(
    open.details.filter((detail) => detail.term === "Duration"),
    [],
  );
  assert.deepEqual(
    open.details.filter((detail) => detail.term === "Model alias"),
    [{ term: "Model alias", value: "haiku-fast" }],
  );
});
