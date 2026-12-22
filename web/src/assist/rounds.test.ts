/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { ApiRequestError } from "../api/client.ts";
import type { RequestOptions } from "../api/client.ts";
import type { Api } from "../admin/shared.ts";
import {
  checkDescription,
  draftPlacement,
  endText,
  finalRound,
  heldText,
  nextStep,
  parseRound,
  postRequest,
  postRound,
  roundLines,
  runRounds,
} from "./rounds.ts";
import type { AuthorFindingRow, AuthorRoundRow, RoundsControl } from "./rounds.ts";

assert.equal(typeof parseRound, "function");
assert.equal(typeof postRequest, "function");
assert.equal(typeof postRound, "function");
assert.equal(typeof runRounds, "function");
assert.equal(typeof nextStep, "function");
assert.equal(typeof finalRound, "function");
assert.equal(typeof roundLines, "function");
assert.equal(typeof endText, "function");
assert.equal(typeof heldText, "function");
assert.equal(typeof draftPlacement, "function");
assert.equal(typeof checkDescription, "function");

const D1 = "M10-JOURNEY-ASSIST: check an amount against the approved limit";
const RID = "author_00000000-0000-7000-8000-000000000000";
const H1 = "sha256:" + "a".repeat(64);
const H2 = "sha256:" + "b".repeat(64);

const E1: AuthorFindingRow = {
  layer: "L2",
  code: "L2_UNKNOWN_BLOCK",
  node: "lookup",
  path: "/nodes/lookup/uses",
  message: 'block "crm.lookup_account@1" is not in the catalogue',
};
const LINT1: AuthorFindingRow = {
  layer: "LINT",
  code: "LINT_NO_GRANT",
  node: "lookup",
  path: "/nodes/lookup/uses",
  message:
    'block "crm.lookup_account@1" has no grant for your roles or your user; ask an administrator for a grant',
};
const W1: AuthorFindingRow = {
  layer: "L3",
  code: "W_LETHAL_TRIFECTA",
  node: null,
  path: "/nodes",
  message: "w",
};

const CAP1: AuthorRoundRow["capabilities"] = {
  reads_untrusted: true,
  reads_private: true,
  has_send_or_pay: true,
  evidence: {
    reads_untrusted: [{ at: "/nodes/lookup/uses", tool: "crm.lookup_account@1" }],
    reads_private: [
      { at: "/nodes/lookup/uses", tool: "crm.lookup_account@1" },
      { at: "/nodes/check/context/0", tool: "resource://policies/ap-limits" },
    ],
    has_send_or_pay: [{ at: "/nodes/lookup/uses", tool: "crm.lookup_account@1" }],
  },
};
const CAP2: AuthorRoundRow["capabilities"] = {
  reads_untrusted: false,
  reads_private: true,
  has_send_or_pay: false,
  evidence: {
    reads_untrusted: [],
    reads_private: [{ at: "/nodes/check/context/0", tool: "resource://policies/ap-limits" }],
    has_send_or_pay: [],
  },
};

const ROW1: AuthorRoundRow = {
  requestId: RID,
  flowId: "ap-limit-check",
  round: 1,
  maxRounds: 5,
  state: "open",
  endReason: null,
  outcome: "errors",
  draft: { hash: H1, number: 1, state: "draft", created: true, requestedBy: "u_alice" },
  errors: [E1],
  warnings: [],
  lint: [LINT1],
  truncated: false,
  capabilities: CAP1,
  decisionId: "dec_1",
  errorCode: null,
};

function rowAt(n: number): AuthorRoundRow {
  return n === 5
    ? { ...ROW1, round: n, state: "exhausted", endReason: "cap" }
    : { ...ROW1, round: n };
}

const ROW2: AuthorRoundRow = {
  ...ROW1,
  round: 2,
  state: "converged",
  endReason: "clean",
  outcome: "clean",
  draft: { hash: H2, number: 2, state: "validated", created: true, requestedBy: "u_alice" },
  errors: [],
  lint: [],
  capabilities: CAP2,
};
const DENIED: AuthorRoundRow = {
  ...ROW1,
  outcome: "denied",
  state: "ended",
  endReason: "denied",
  draft: null,
  errorCode: "LLM_DENIED",
};
const PROVIDER: AuthorRoundRow = {
  ...ROW1,
  outcome: "provider_error",
  state: "ended",
  endReason: "provider_error",
  draft: null,
  errorCode: "LLM_PROVIDER_ERROR",
};
const ABANDONED: AuthorRoundRow = { ...rowAt(2), outcome: "abandoned", draft: null };

interface RecordedCall {
  path: string;
  body: unknown;
  opts: unknown;
}

type RoundResult = { rounds: AuthorRoundRow[]; error: unknown };

function recordingApi(answers: unknown[]): { api: Api<"post">; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const api: Api<"post"> = {
    post<T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "body">): Promise<T> {
      calls.push({ path, body, opts });
      const next = answers.shift();
      if (next instanceof Error) return Promise.reject(next);
      return Promise.resolve(next as T);
    },
  };
  return { api, calls };
}

type RoundControl = RoundsControl & { keys: string[]; rows: AuthorRoundRow[] };

function controlFor(stopped: () => boolean = () => false): RoundControl {
  const keys: string[] = [];
  const rows: AuthorRoundRow[] = [];
  return {
    keys,
    rows,
    stopped,
    onRound(row: AuthorRoundRow): void {
      rows.push(row);
    },
    newKey(): string {
      const key = `k${keys.length + 1}`;
      keys.push(key);
      return key;
    },
  };
}

function call<T>(run: () => T): T {
  let value: T | undefined;
  assert.doesNotThrow(() => {
    value = run();
  });
  return value as T;
}

async function callAsync<T>(run: () => Promise<T>): Promise<T> {
  let value: T | undefined;
  await assert.doesNotReject(async () => {
    value = await run();
  });
  return value as T;
}

const INPUT = { flowId: "ap-limit-check", description: D1 };

test("C-b7db122b Strict parsing", () => {
  const { errors: _omitted, ...withoutErrors } = ROW1;
  const { state: _stateOmitted, ...withoutState } = ROW1;
  const inputs: unknown[] = [
    ROW1,
    { ...ROW1, x: 1 },
    { ...ROW1, round: "1" },
    withoutErrors,
    { ...ROW1, outcome: "maybe" },
    { ...ROW1, errors: [{ ...E1, layer: "L9" }] },
    { ...ROW1, capabilities: { ...CAP1, reads_private: "yes" } },
    null,
    [],
  ];
  assert.deepEqual(
    inputs.map((raw) => call(() => parseRound(raw))),
    [ROW1, ROW1, null, null, null, null, null, null, null],
    "the valid rows parse and all bad rows are refused",
  );

  const moreBad: unknown[] = [
    withoutState,
    { ...ROW1, state: "unknown" },
    { ...ROW1, endReason: "unknown" },
    { ...ROW1, round: 0 },
    { ...ROW1, round: 6 },
    { ...ROW1, errors: new Array(201).fill(E1) },
    { ...ROW1, truncated: "no" },
    { ...ROW1, capabilities: { ...CAP1, evidence: { ...CAP1.evidence, reads_private: "x" } } },
  ];
  assert.deepEqual(
    moreBad.map((raw) => call(() => parseRound(raw))),
    moreBad.map(() => null),
    "missing members, bad enumerations, rounds outside the cap and long lists are refused",
  );
});

test("C-a13e43fe The posts use their routes, bodies and keys", async () => {
  const first = recordingApi([ROW1]);
  assert.deepEqual(
    await callAsync(() => postRequest(first.api, INPUT, "k1")),
    ROW1,
    "postRequest resolves to the row",
  );
  assert.deepEqual(first.calls, [
    {
      path: "/author-requests",
      body: { flowId: "ap-limit-check", description: D1 },
      opts: { headers: { "Idempotency-Key": "k1" } },
    },
  ]);

  const second = recordingApi([ROW1]);
  assert.deepEqual(
    await callAsync(() => postRound(second.api, RID, "k2")),
    ROW1,
    "postRound resolves to the row",
  );
  assert.deepEqual(second.calls, [
    {
      path: `/author-requests/${RID}/rounds`,
      body: {},
      opts: { headers: { "Idempotency-Key": "k2" } },
    },
  ]);

  const badFlow = recordingApi([ROW1]);
  await assert.rejects(
    async () => {
      await postRequest(badFlow.api, { flowId: "Bad Id", description: D1 }, "k1");
    },
    { name: "RangeError" },
    "a bad flow id is refused before any request",
  );
  assert.deepEqual(badFlow.calls, []);

  const blankRequest = recordingApi([ROW1]);
  await assert.rejects(
    async () => {
      await postRequest(blankRequest.api, INPUT, " ");
    },
    { name: "RangeError" },
    "a blank key is refused before any request",
  );
  assert.deepEqual(blankRequest.calls, []);

  const blankRound = recordingApi([ROW1]);
  await assert.rejects(
    async () => {
      await postRound(blankRound.api, RID, " ");
    },
    { name: "RangeError" },
    "a blank round key is refused before any request",
  );
  assert.deepEqual(blankRound.calls, []);

  const badId = recordingApi([ROW1]);
  await assert.rejects(
    async () => {
      await postRound(badId.api, "author_x", "k2");
    },
    { name: "RangeError" },
    "a bad request id is refused before any request",
  );
  assert.deepEqual(badId.calls, []);

  const isInvalidResponse = (error: unknown): boolean =>
    error instanceof ApiRequestError &&
    error.status === 200 &&
    error.code === "INVALID_RESPONSE";
  const junkRequest = recordingApi([{ junk: 1 }]);
  await assert.rejects(
    async () => {
      await postRequest(junkRequest.api, INPUT, "k1");
    },
    isInvalidResponse,
    "an unparseable first answer is INVALID_RESPONSE",
  );
  const junkRound = recordingApi([{ junk: 1 }]);
  await assert.rejects(
    async () => {
      await postRound(junkRound.api, RID, "k2");
    },
    isInvalidResponse,
    "an unparseable round answer is INVALID_RESPONSE",
  );
});

test("C-3d3f296a Rounds follow while errors remain", async () => {
  assert.deepEqual(
    [
      call(() => nextStep(rowAt(1), false)),
      call(() => nextStep(rowAt(1), true)),
      call(() => nextStep(rowAt(5), false)),
      call(() => nextStep(ROW2, false)),
      call(() => nextStep(DENIED, false)),
      call(() => nextStep(PROVIDER, false)),
    ],
    ["continue", "stop", "stop", "stop", "stop", "stop"],
    "only an open errors round under the cap continues",
  );

  const first = recordingApi([ROW1, ROW2, ROW1]);
  const firstControl = controlFor();
  const firstResult = await callAsync<RoundResult>(() =>
    runRounds(first.api, INPUT, firstControl),
  );
  assert.equal(firstResult.error, null);
  assert.deepEqual(firstResult.rounds, [ROW1, ROW2]);
  assert.deepEqual(firstControl.rows, [ROW1, ROW2]);
  assert.deepEqual(firstControl.keys, ["k1", "k2"]);
  assert.deepEqual(first.calls, [
    {
      path: "/author-requests",
      body: INPUT,
      opts: { headers: { "Idempotency-Key": "k1" } },
    },
    {
      path: `/author-requests/${RID}/rounds`,
      body: {},
      opts: { headers: { "Idempotency-Key": "k2" } },
    },
  ]);

  const capped = recordingApi([rowAt(1), rowAt(2), rowAt(3), rowAt(4), rowAt(5), ROW2]);
  const cappedControl = controlFor();
  const cappedResult = await callAsync<RoundResult>(() =>
    runRounds(capped.api, INPUT, cappedControl),
  );
  assert.equal(cappedResult.error, null);
  assert.deepEqual(cappedResult.rounds, [rowAt(1), rowAt(2), rowAt(3), rowAt(4), rowAt(5)]);
  assert.equal(capped.calls.length, 5, "a sixth post is never made");
  assert.deepEqual(cappedControl.keys, ["k1", "k2", "k3", "k4", "k5"]);

  let stopped = false;
  const stopControl = controlFor(() => stopped);
  const originalOnRound = stopControl.onRound;
  stopControl.onRound = (row: AuthorRoundRow): void => {
    originalOnRound(row);
    stopped = true;
  };
  const stoppedApi = recordingApi([rowAt(1), ROW2]);
  const stoppedResult = await callAsync<RoundResult>(() =>
    runRounds(stoppedApi.api, INPUT, stopControl),
  );
  assert.equal(stoppedResult.error, null);
  assert.deepEqual(stoppedResult.rounds, [rowAt(1)]);
  assert.equal(stoppedApi.calls.length, 1);

  const deniedApi = recordingApi([DENIED]);
  const deniedResult = await callAsync<RoundResult>(() =>
    runRounds(deniedApi.api, INPUT, controlFor()),
  );
  assert.equal(deniedResult.error, null);
  assert.deepEqual(deniedResult.rounds, [DENIED]);
  assert.equal(deniedApi.calls.length, 1);
});

test("C-c8cf16f4 A network failure repeats the same key once", async () => {
  const e1 = new ApiRequestError(0, "NETWORK_ERROR", "m");
  const first = recordingApi([e1, ROW2]);
  const firstControl = controlFor();
  const firstResult = await callAsync<RoundResult>(() =>
    runRounds(first.api, INPUT, firstControl),
  );
  assert.equal(firstResult.error, null);
  assert.deepEqual(firstResult.rounds, [ROW2]);
  assert.equal(first.calls.length, 2);
  assert.deepEqual(
    first.calls.map((c) => c.opts),
    [
      { headers: { "Idempotency-Key": "k1" } },
      { headers: { "Idempotency-Key": "k1" } },
    ],
    "the retry uses the same key",
  );
  assert.deepEqual(firstControl.rows, [ROW2]);

  const e2 = new ApiRequestError(0, "NETWORK_ERROR", "m");
  const twice = recordingApi([e1, e2]);
  const twiceResult = await callAsync<RoundResult>(() =>
    runRounds(twice.api, INPUT, controlFor()),
  );
  assert.deepEqual(twiceResult.rounds, []);
  assert.equal(twiceResult.error, e2, "the second network error is returned");
  assert.equal(twice.calls.length, 2);
  assert.deepEqual(
    twice.calls.map((c) => c.opts),
    [
      { headers: { "Idempotency-Key": "k1" } },
      { headers: { "Idempotency-Key": "k1" } },
    ],
  );

  const serverError = new ApiRequestError(500, "INTERNAL", "m");
  const failed = recordingApi([serverError, ROW2]);
  const failedResult = await callAsync<RoundResult>(() =>
    runRounds(failed.api, INPUT, controlFor()),
  );
  assert.deepEqual(failedResult.rounds, []);
  assert.equal(failedResult.error, serverError);
  assert.equal(failed.calls.length, 1, "a non-network error is not retried");
});

test("C-8d7b98b1 Each ending has its sentence", () => {
  const exhausted = { ...rowAt(5), state: "exhausted" as const, endReason: "cap" as const };
  assert.deepEqual(
    [
      call(() => endText(ROW2, false)),
      call(() => endText(exhausted, false)),
      call(() => endText({ ...exhausted, draft: null }, false)),
      call(() => endText(DENIED, false)),
      call(() => endText(PROVIDER, false)),
      call(() => endText(rowAt(1), true)),
      call(() => endText({ ...rowAt(1), draft: null }, true)),
      call(() => endText(ABANDONED, false)),
    ],
    [
      "Draft ready: version 2 (validated). It is in the editor.",
      "No clean draft after 5 rounds. The last draft is in the editor with its problems.",
      "No clean draft after 5 rounds. No draft was saved.",
      "The model call was refused. Policy decision dec_1.",
      "The model call failed (LLM_PROVIDER_ERROR). Try again later.",
      "Stopped after round 1. The latest draft is saved as version 1.",
      "Stopped after round 1. No draft was saved.",
      "Round 2 did not finish. Describe the flow again to start a new request.",
    ],
    "each ending has its own sentence",
  );
  assert.deepEqual(
    call(() => finalRound([rowAt(1), { ...ROW2, draft: null }])),
    { ...ROW2, draft: ROW1.draft },
    "the last round carries the latest saved draft",
  );
  assert.equal(call(() => finalRound([])), null, "no rounds give null");
});

test("C-11df8073 A round reads as lines", () => {
  assert.deepEqual(call(() => roundLines(ROW1)), [
    "Round 1 of 5: 1 error, 1 lint finding",
    'L2_UNKNOWN_BLOCK /nodes/lookup/uses: block "crm.lookup_account@1" is not in the catalogue',
    "Policy lint",
    'LINT_NO_GRANT /nodes/lookup/uses: block "crm.lookup_account@1" has no grant for your roles or your user; ask an administrator for a grant',
    "Reads untrusted data: /nodes/lookup/uses",
    "Reads private data: /nodes/lookup/uses, /nodes/check/context/0",
    "Can send or pay: /nodes/lookup/uses",
  ]);
  assert.deepEqual(call(() => roundLines(ROW2)), [
    "Round 2 of 5: no problems",
    "Reads private data: /nodes/check/context/0",
  ]);
  assert.deepEqual(
    call(() =>
      roundLines({
        ...ROW1,
        outcome: "denied",
        errors: [],
        lint: [],
        capabilities: null,
        warnings: [W1],
        truncated: true,
      }),
    ),
    [
      "Round 1 of 5: the model call was refused",
      "1 warning: W_LETHAL_TRIFECTA",
      "Some findings are not shown.",
    ],
  );
  assert.equal(
    call(() => roundLines({ ...ROW1, outcome: "provider_error" }))[0],
    "Round 1 of 5: the model call failed",
    "a provider error has its summary",
  );
  assert.equal(
    call(() => roundLines(ABANDONED))[0],
    "Round 2 of 5: the round did not finish",
    "an abandoned round has its summary",
  );
  assert.deepEqual(
    call(() =>
      roundLines({
        ...ROW1,
        errors: [{ ...E1, path: "" }],
        lint: [],
        warnings: [],
        capabilities: null,
      }),
    ),
    [
      "Round 1 of 5: 1 error, 0 lint findings",
      'L2_UNKNOWN_BLOCK (document): block "crm.lookup_account@1" is not in the catalogue',
    ],
    "an empty path reads as (document) and zero uses the plural",
  );
});

test("C-6a5508e0 The description is checked first", () => {
  assert.deepEqual(call(() => checkDescription("")), {
    ok: false,
    message: "Describe the flow first.",
  });
  assert.deepEqual(call(() => checkDescription("   ")), {
    ok: false,
    message: "Describe the flow first.",
  });
  assert.deepEqual(call(() => checkDescription("x".repeat(8_000))), { ok: true });
  assert.deepEqual(call(() => checkDescription("x".repeat(8_001))), {
    ok: false,
    message: "The description is over 8,000 characters. Shorten it.",
  });
  assert.deepEqual(call(() => checkDescription("a\u0000b")), {
    ok: false,
    message: "The description cannot hold a null character.",
  });
  assert.deepEqual(call(() => checkDescription(D1)), { ok: true });
});

test("C-974ed53b The placement follows the draft and the editor", () => {
  assert.deepEqual(
    [
      call(() => draftPlacement(ROW2, false)),
      call(() => draftPlacement(ROW2, true)),
      call(() => draftPlacement({ ...ROW2, draft: null }, false)),
      call(() => draftPlacement({ ...ROW2, draft: null }, true)),
      call(() => heldText(ROW2)),
    ],
    [
      "load",
      "hold",
      "none",
      "none",
      "The draft is saved as version 2. Your editor has unsaved changes.",
    ],
    "the draft is loaded only when the editor is clean",
  );
});
