/// <reference types="node" />
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { formatDuration } from "../ui/format.ts";
import type { LlmCallView } from "./llm-calls.ts";

const RUN_PAGE = new URL("./RunPage.tsx", import.meta.url);
const DURATION_MODULE = new URL("./llm-call-duration.ts", import.meta.url);
const CALLS_MODULE = new URL("./llm-calls.ts", import.meta.url);

interface DurationDetail {
  term: string;
  value: string;
}

interface DurationModule {
  callDurationDetails(call: LlmCallView): DurationDetail[];
}

const ENDED_CALL: LlmCallView = {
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

test("C-3f2b3a3e an LLM call shows Duration only once it has ended", async () => {
  assert.equal(typeof formatDuration, "function");
  assert.equal(
    formatDuration(ENDED_CALL.startedAt, ENDED_CALL.endedAt, Date.parse(ENDED_CALL.startedAt)),
    "7.3 s",
    "the page's duration format renders 7.3 s for the call",
  );

  const calls = (await import(CALLS_MODULE.href)) as {
    callRows(call: LlmCallView): { details: DurationDetail[] };
  };
  assert.equal(
    calls.callRows(ENDED_CALL).details.some((detail) => detail.term === "Duration"),
    false,
    "the existing call row details stay unchanged",
  );

  const page = readFileSync(RUN_PAGE, "utf8");
  const rowsAt = page.indexOf('llmCalls.kind === "rows"');
  assert.ok(rowsAt !== -1, "RunPage renders rows of LLM calls");
  const rows = page.slice(rowsAt);
  assert.ok(
    rows.includes("callDurationDetails(") && rows.includes("row.details"),
    "each LLM call row shows its duration details beside its other details",
  );

  assert.ok(existsSync(DURATION_MODULE), "call duration details are provided");
  const duration = (await import(DURATION_MODULE.href)) as DurationModule;
  assert.equal(typeof duration.callDurationDetails, "function");
  assert.deepEqual(duration.callDurationDetails(ENDED_CALL), [{ term: "Duration", value: "7.3 s" }]);
  assert.deepEqual(duration.callDurationDetails({ ...ENDED_CALL, state: "sent", endedAt: null }), []);
});
