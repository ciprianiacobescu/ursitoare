// Exit 11: a call, a rung and the ladder are judged by their rows (criteria C-90aa448b, C-7df7325c).
import assert from "node:assert/strict";
import { test } from "node:test";

import type { RungExpect, RungRow, StreamCall } from "./exit11.ts";
import { callProblems, rungOk, rungRow, rungVerdict } from "./exit11.ts";

const EXPECT: RungExpect = { deltas: 6, cadenceMs: 250 };
const DELTA_AT: readonly number[] = [300, 550, 800, 1050, 1300, 1550];

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: string };

function attempt<T>(run: () => T): Attempt<T> {
  try {
    return { ok: true, value: run() };
  } catch (error) {
    return { ok: false, thrown: error instanceof Error ? error.message : String(error) };
  }
}

function value<T>(result: Attempt<T>): T {
  if (!result.ok) assert.fail(`threw: ${result.thrown}`);
  return result.value;
}

function call(
  n: number,
  rung: number,
  over: Partial<StreamCall> = {},
  deltaAt: readonly number[] = DELTA_AT,
  stops = 1,
): StreamCall {
  const callId = `exit11:${rung}:${n}`;
  const base: StreamCall = {
    n,
    callId,
    status: 200,
    headers: { "x-fake-llm-auth": "x-api-key", "x-fake-llm-call": callId },
    events: [
      { type: "message_start", atMs: 5 },
      { type: "content_block_start", atMs: 5 },
      { type: "ping", atMs: 5 },
      ...deltaAt.map((atMs) => ({ type: "content_block_delta", atMs })),
      { type: "content_block_stop", atMs: 1550 },
      { type: "message_delta", atMs: 1550 },
      ...Array.from({ length: stops }, () => ({ type: "message_stop", atMs: 1550 })),
    ],
    firstByteMs: 5,
  };
  return { ...base, ...over };
}

function RR(rung: number): RungRow {
  return {
    rung,
    calls: rung,
    complete: rung,
    http5xx: 0,
    firstByteMs: [],
    spreadMs: [],
    authSeen: [],
    problems: [],
  };
}

function problemsFor(c: StreamCall): string[] {
  return value(attempt(() => callProblems(c, EXPECT)));
}

test("C-90aa448b call rows K1 to K5: clean status and headers", () => {
  assert.equal(typeof callProblems, "function");

  assert.deepEqual(problemsFor(call(1, 4)), []);
  assert.deepEqual(problemsFor(call(1, 4, { status: 502 })), ["call 1: status 502"]);
  assert.deepEqual(
    problemsFor(
      call(1, 4, {
        headers: { "x-fake-llm-auth": "authorization", "x-fake-llm-call": "exit11:4:1" },
      }),
    ),
    ["call 1: credential header was authorization"],
  );
  assert.deepEqual(
    problemsFor(call(1, 4, { headers: { "x-fake-llm-call": "exit11:4:1" } })),
    ["call 1: credential header was none"],
  );
  assert.deepEqual(
    problemsFor(
      call(1, 4, {
        headers: { "x-fake-llm-auth": "x-api-key", "x-fake-llm-call": "exit11:4:2" },
      }),
    ),
    ["call 1: call header was exit11:4:2"],
  );
});

test("C-90aa448b call rows K6 to K12: span stops error and ordering", () => {
  assert.equal(typeof callProblems, "function");

  assert.deepEqual(problemsFor(call(1, 4, {}, [300, 304, 308, 312, 316, 320])), [
    "call 1: span 20 ms under 625 ms",
  ]);
  assert.deepEqual(problemsFor(call(1, 4, {}, DELTA_AT, 0)), [
    "call 1: message_stop seen 0 times",
  ]);
  assert.deepEqual(problemsFor(call(1, 4, {}, DELTA_AT, 2)), [
    "call 1: message_stop seen 2 times",
  ]);
  assert.deepEqual(problemsFor(call(1, 4, {}, [300, 400, 500, 600, 700, 925])), []);
  assert.deepEqual(problemsFor(call(1, 4, {}, [300, 400, 500, 600, 700, 924])), [
    "call 1: span 624 ms under 625 ms",
  ]);
  assert.deepEqual(problemsFor(call(1, 4, { status: 400 })), ["call 1: status 400"]);
  assert.deepEqual(
    problemsFor(
      call(1, 4, { status: 0, headers: {}, events: [], error: "GATEWAY_UNAVAILABLE header" }),
    ),
    ["call 1: GATEWAY_UNAVAILABLE header"],
  );
  assert.deepEqual(
    problemsFor(
      call(1, 4, {
        headers: { "x-fake-llm-auth": "authorization", "x-fake-llm-call": "exit11:4:2" },
      }),
    ),
    [
      "call 1: credential header was authorization",
      "call 1: call header was exit11:4:2",
    ],
  );
  assert.deepEqual(
    problemsFor(
      call(
        1,
        4,
        {
          headers: { "x-fake-llm-auth": "authorization", "x-fake-llm-call": "exit11:4:2" },
        },
        [300, 304, 308, 312, 316, 320],
      ),
    ),
    [
      "call 1: span 20 ms under 625 ms",
      "call 1: credential header was authorization",
      "call 1: call header was exit11:4:2",
    ],
  );
});

test("C-90aa448b rung rows Q1 to Q4: row shape and rungOk", () => {
  assert.equal(typeof rungRow, "function");
  assert.equal(typeof rungOk, "function");

  const partial = value(
    attempt(() =>
      rungRow(
        2,
        [call(1, 2), call(2, 2, { status: 502, headers: {}, events: [], firstByteMs: 0 })],
        EXPECT,
        [],
      ),
    ),
  );
  assert.deepEqual(partial, {
    rung: 2,
    calls: 2,
    complete: 1,
    http5xx: 1,
    firstByteMs: [5, 0],
    spreadMs: [1250, 0],
    authSeen: ["x-api-key", "none"],
    problems: ["call 2: status 502"],
  });
  assert.equal(value(attempt(() => rungOk(partial))), false);

  const refused = value(
    attempt(() => rungRow(1, [], EXPECT, ["setup: vault put answered grpc status 7"])),
  );
  assert.deepEqual(refused, {
    rung: 1,
    calls: 1,
    complete: 0,
    http5xx: 0,
    firstByteMs: [],
    spreadMs: [],
    authSeen: [],
    problems: ["setup: vault put answered grpc status 7"],
  });
  assert.equal(value(attempt(() => rungOk(refused))), false);

  assert.equal(value(attempt(() => rungOk(RR(4)))), true);
  for (const row of [
    { ...RR(4), complete: 3 },
    { ...RR(4), http5xx: 1 },
    { ...RR(4), problems: ["x"] },
  ]) {
    assert.equal(value(attempt(() => rungOk(row))), false);
  }
});

test("C-7df7325c verdict rows V1 to V3: clean restart and failing rung", () => {
  assert.equal(typeof rungVerdict, "function");

  const clean = value(
    attempt(() => rungVerdict([RR(1), RR(2), RR(4), RR(8), RR(16)], {})),
  );
  assert.equal(clean.highest, 16);
  assert.equal(clean.pass, true);
  assert.deepEqual(clean.lines, [
    "exit11 rung 1: ok",
    "exit11 rung 2: ok",
    "exit11 rung 4: ok",
    "exit11 rung 8: ok",
    "exit11 rung 16: ok",
    "exit11: ok; rung 16",
  ]);

  const restart = value(
    attempt(() =>
      rungVerdict([RR(1), RR(2), RR(4), RR(8), RR(16)], {
        8: ["mintkey-proxy: restarted 1 time(s)"],
      }),
    ),
  );
  assert.equal(restart.highest, 4);
  assert.equal(restart.pass, true);
  assert.deepEqual(restart.lines, [
    "exit11 rung 1: ok",
    "exit11 rung 2: ok",
    "exit11 rung 4: ok",
    "exit11 rung 8: mintkey-proxy: restarted 1 time(s)",
    "exit11: ok; rung 4",
  ]);

  const failing = value(
    attempt(() =>
      rungVerdict(
        [
          RR(1),
          RR(2),
          { ...RR(4), complete: 3, http5xx: 1, problems: ["call 2: status 502"] },
          RR(8),
          RR(16),
        ],
        {},
      ),
    ),
  );
  assert.equal(failing.highest, 2);
  assert.equal(failing.pass, false);
  assert.deepEqual(failing.lines, [
    "exit11 rung 1: ok",
    "exit11 rung 2: ok",
    "exit11 rung 4: call 2: status 502",
    "exit11: below rung 4; rung 2",
  ]);
});

test("C-7df7325c verdict rows V4 to V7: missing rungs restarts and incomplete", () => {
  assert.equal(typeof rungVerdict, "function");

  const none = value(attempt(() => rungVerdict([], {})));
  assert.equal(none.highest, 0);
  assert.equal(none.pass, false);
  assert.deepEqual(none.lines, [
    "exit11 rung 1: not run",
    "exit11: below rung 4; rung 0",
  ]);

  const short = value(attempt(() => rungVerdict([RR(1), RR(2), RR(4)], {})));
  assert.equal(short.highest, 4);
  assert.equal(short.pass, true);
  assert.deepEqual(short.lines, [
    "exit11 rung 1: ok",
    "exit11 rung 2: ok",
    "exit11 rung 4: ok",
    "exit11 rung 8: not run",
    "exit11: ok; rung 4",
  ]);

  const oom = value(
    attempt(() => rungVerdict([RR(1)], { 1: ["ursitoare: OOM killed"] })),
  );
  assert.equal(oom.highest, 0);
  assert.equal(oom.pass, false);
  assert.deepEqual(oom.lines, [
    "exit11 rung 1: ursitoare: OOM killed",
    "exit11: below rung 4; rung 0",
  ]);

  const incomplete = value(
    attempt(() => rungVerdict([RR(1), { ...RR(2), complete: 1 }], {})),
  );
  assert.equal(incomplete.highest, 1);
  assert.equal(incomplete.pass, false);
  assert.deepEqual(incomplete.lines, [
    "exit11 rung 1: ok",
    "exit11 rung 2: incomplete",
    "exit11: below rung 4; rung 1",
  ]);
});
