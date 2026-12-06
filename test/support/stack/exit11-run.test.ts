// Exit 11: a rung through the fake egress and the verdict over files (criteria C-cee7bbed, C-7df7325c).
import assert from "node:assert/strict";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";

import { mintkeyTenantId } from "../../../src/gateway/index.ts";
import { STACK_SERVICES } from "../../deploy/compose.ts";
import { startFakeEgress } from "../fake-egress/index.ts";
import type { FakeEgress } from "../fake-egress/index.ts";
import { startFakeLlm } from "../fake-llm/index.ts";
import type { FakeLlm, FakeLlmReply } from "../fake-llm/index.ts";
import type { ContainerSnapshot, Env, MainIo } from "./conformance.ts";
import { exit11Main } from "./exit11.ts";
import type { Exit11Deps, Exit11Target, RungExpect, RungRow } from "./exit11.ts";

const EXPECT: RungExpect = { deltas: 6, cadenceMs: 40 };
const FALLBACK: FakeLlmReply = { text: "fake reply from the stack", chunks: 6, cadenceMs: 40 };
const DUMMY_TARGET: Exit11Target = {
  brokerUrl: "http://127.0.0.1:1",
  proxyUrl: "http://127.0.0.1:1",
  vaultUrl: "http://127.0.0.1:1",
  brokerServiceToken: "broker-placeholder",
  vaultAdmin: { identity: "vault-identity", token: "vault-placeholder" },
  targetUrl: "http://llm.fake.test",
};

type Outcome<T> = { ok: true; value: T } | { ok: false; thrown: string };

async function settle<T>(run: () => Promise<T>): Promise<Outcome<T>> {
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    return { ok: false, thrown: error instanceof Error ? error.message : String(error) };
  }
}

function value<T>(result: Outcome<T>): T {
  if (!result.ok) assert.fail(`the call threw: ${result.thrown}`);
  return result.value;
}

function first<T>(items: readonly T[]): T {
  const item = items[0];
  if (item === undefined) assert.fail("the call answered no record");
  return item;
}

function capture(): { io: MainIo; out(): string; err(): string } {
  let out = "";
  let err = "";
  return {
    io: {
      stdout: (text: string): void => {
        out += text;
      },
      stderr: (text: string): void => {
        err += text;
      },
    },
    out: () => out,
    err: () => err,
  };
}

function tempRun(t: TestContext): { out: string; run: string; dir: string } {
  const out = mkdtempSync(join(tmpdir(), "exit11-run-"));
  const dir = join(out, "r1");
  mkdirSync(dir, { recursive: true });
  t.after(() => {
    rmSync(out, { recursive: true, force: true });
  });
  return { out, run: "r1", dir };
}

interface Rig {
  egress: FakeEgress;
  llm: FakeLlm;
  target: Exit11Target;
}

async function startRig(
  t: TestContext,
  opts: { fallback?: FakeLlmReply; upstream?: boolean; denied?: boolean } = {},
): Promise<Rig> {
  const egress = await startFakeEgress();
  t.after(async () => {
    await egress.close();
  });
  const llm = await startFakeLlm({ fallback: opts.fallback ?? FALLBACK });
  t.after(async () => {
    await llm.close();
  });
  if (opts.upstream !== false) egress.addUpstream("llm.fake.test", llm.origin);
  const admin = opts.denied === true ? egress.vaultDenied : egress.vaultAdmin;
  return {
    egress,
    llm,
    target: {
      brokerUrl: egress.brokerUrl,
      proxyUrl: egress.proxyUrl,
      vaultUrl: egress.vaultUrl,
      brokerServiceToken: egress.brokerServiceToken,
      vaultAdmin: { identity: admin.identity, token: admin.token },
      targetUrl: "http://llm.fake.test",
    },
  };
}

function depsOf(rig: Rig): Exit11Deps {
  return { target: rig.target, expect: EXPECT };
}

function readRow(path: string): RungRow {
  return JSON.parse(readFileSync(path, "utf8")) as RungRow;
}

function snap(over: Readonly<Record<string, number>> = {}): ContainerSnapshot[] {
  return STACK_SERVICES.map((service) => ({
    service,
    running: true,
    memoryBytes: 1,
    oomKilled: false,
    restartCount: over[service] ?? 0,
    env: {},
  }));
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

function put(dir: string, name: string, value: unknown): void {
  writeFileSync(join(dir, name), typeof value === "string" ? value : JSON.stringify(value), {
    mode: 0o600,
  });
}

function base(dir: string, rungs: readonly number[]): void {
  for (const rung of rungs) {
    put(dir, `exit11-${rung}.json`, RR(rung));
    put(dir, `exit11-${rung}-before.json`, snap());
    put(dir, `exit11-${rung}-after.json`, snap());
  }
}

function verdictEnv(t: TestContext): { out: string; run: string; dir: string } {
  const out = mkdtempSync(join(tmpdir(), "exit11-verdict-"));
  const dir = join(out, "r1");
  mkdirSync(dir, { recursive: true });
  t.after(() => {
    rmSync(out, { recursive: true, force: true });
  });
  return { out, run: "r1", dir };
}

test("C-cee7bbed R1 a rung of one call writes its complete row", async (t) => {
  assert.equal(typeof exit11Main, "function");
  const rig = await startRig(t);
  const temp = tempRun(t);
  const cap = capture();

  const code = value(
    await settle(() =>
      exit11Main(["run", "1"], { STACK_OUT: temp.out, STACK_RUN: temp.run }, cap.io, depsOf(rig)),
    ),
  );
  assert.equal(code, 0);
  assert.equal(cap.out(), "exit11 rung 1: ok\n");
  assert.equal(cap.err(), "");

  const path = join(temp.dir, "exit11-1.json");
  const row = readRow(path);
  assert.equal(row.rung, 1);
  assert.equal(row.calls, 1);
  assert.equal(row.complete, 1);
  assert.equal(row.http5xx, 0);
  assert.deepEqual(row.authSeen, ["x-api-key"]);
  assert.deepEqual(row.problems, []);
  assert.equal(row.firstByteMs.length, 1);
  assert.ok((row.spreadMs[0] ?? 0) >= 100, "the six deltas span at least 100 ms");
  assert.equal(statSync(path).mode & 0o777, 0o600);

  const calls = rig.llm.calls();
  assert.equal(calls.length, 1);
  const call = first(calls);
  assert.equal(call.shape, "anthropic_messages");
  assert.equal(call.path, "/v1/messages");
  assert.equal(call.host, "llm.fake.test");
  assert.equal(call.model, "exit11-model");
  assert.equal(call.stream, true);
  assert.equal(call.callHeader, "exit11:1:1");
  assert.equal(call.authSeen, "x-api-key");
  assert.equal(call.system, "");
  assert.equal(call.user, "exit11 ping");
  assert.equal(call.ruleId, null);
  assert.equal(call.status, 200);

  const requests = rig.egress.requests();
  assert.equal(requests.length, 1);
  const forwarded = first(requests);
  assert.equal(forwarded.method, "POST");
  assert.equal(forwarded.host, "llm.fake.test");
  assert.equal(forwarded.path, "/v1/messages");
  assert.equal(forwarded.status, 200);
  assert.equal(forwarded.outcome, "allowed");
  assert.equal(forwarded.headers["x-api-key"], "[credential]");
  assert.equal(forwarded.headers["x-ursitoare-call"], "exit11:1:1");

  const credentials = rig.egress.credentials();
  assert.equal(credentials.length, 1);
  const stored = first(credentials);
  assert.equal(stored.authScheme, "API_KEY_HEADER");
  assert.equal(stored.headerName, "x-api-key");
  assert.equal(stored.targetUrl, "http://llm.fake.test");
  assert.equal(stored.callerActorId, "exit11");
  assert.equal(stored.tenantId, mintkeyTenantId("exit11"));

  const issued = rig.egress.issued();
  assert.equal(issued.length, 1);
  const token = first(issued);
  assert.equal(token.agentId, "exit11");
  assert.equal(token.ttlSeconds, 120);
  assert.equal(token.serviceId, stored.serviceId);
});

test("C-cee7bbed R2 a rung of four calls writes four complete rows", async (t) => {
  assert.equal(typeof exit11Main, "function");
  const rig = await startRig(t);
  const temp = tempRun(t);
  const cap = capture();

  const code = value(
    await settle(() =>
      exit11Main(["run", "4"], { STACK_OUT: temp.out, STACK_RUN: temp.run }, cap.io, depsOf(rig)),
    ),
  );
  assert.equal(code, 0);
  assert.equal(cap.out(), "exit11 rung 4: ok\n");
  assert.equal(cap.err(), "");

  const row = readRow(join(temp.dir, "exit11-4.json"));
  assert.equal(row.rung, 4);
  assert.equal(row.calls, 4);
  assert.equal(row.complete, 4);
  assert.equal(row.http5xx, 0);
  assert.deepEqual(row.authSeen, ["x-api-key", "x-api-key", "x-api-key", "x-api-key"]);
  assert.deepEqual(row.problems, []);

  const calls = rig.llm.calls();
  assert.equal(calls.length, 4);
  assert.deepEqual(
    calls.map((call) => call.callHeader ?? "").sort(),
    ["exit11:4:1", "exit11:4:2", "exit11:4:3", "exit11:4:4"],
  );
  assert.ok(calls.every((call) => call.host === "llm.fake.test"));
  assert.ok(calls.every((call) => call.user === "exit11 ping"));

  const requests = rig.egress.requests();
  assert.equal(requests.length, 4);
  assert.ok(requests.every((request) => request.headers["x-api-key"] === "[credential]"));

  assert.equal(rig.egress.credentials().length, 1);
  assert.equal(rig.egress.issued().length, 4);
});

test("C-cee7bbed R3 a refused vault put fails before any call", async (t) => {
  assert.equal(typeof exit11Main, "function");
  const rig = await startRig(t, { denied: true });
  const temp = tempRun(t);
  const cap = capture();

  const code = value(
    await settle(() =>
      exit11Main(["run", "1"], { STACK_OUT: temp.out, STACK_RUN: temp.run }, cap.io, depsOf(rig)),
    ),
  );
  assert.equal(code, 1);
  assert.equal(cap.out(), "exit11 rung 1: setup: vault put answered grpc status 7\n");
  assert.equal(cap.err(), "");

  assert.deepEqual(readRow(join(temp.dir, "exit11-1.json")), {
    rung: 1,
    calls: 1,
    complete: 0,
    http5xx: 0,
    firstByteMs: [],
    spreadMs: [],
    authSeen: [],
    problems: ["setup: vault put answered grpc status 7"],
  });
  assert.equal(rig.llm.calls().length, 0);
  assert.equal(rig.egress.issued().length, 0);
});

test("C-cee7bbed R4 a 503 answer fails the rung", async (t) => {
  assert.equal(typeof exit11Main, "function");
  const rig = await startRig(t, { fallback: { status: 503 } });
  const temp = tempRun(t);
  const cap = capture();

  const code = value(
    await settle(() =>
      exit11Main(["run", "1"], { STACK_OUT: temp.out, STACK_RUN: temp.run }, cap.io, depsOf(rig)),
    ),
  );
  assert.equal(code, 1);
  assert.equal(cap.out(), "exit11 rung 1: call 1: status 503\n");
  assert.equal(cap.err(), "");

  const row = readRow(join(temp.dir, "exit11-1.json"));
  assert.equal(row.calls, 1);
  assert.equal(row.complete, 0);
  assert.equal(row.http5xx, 1);
  assert.deepEqual(row.authSeen, ["x-api-key"]);
  assert.deepEqual(row.problems, ["call 1: status 503"]);
});

test("C-cee7bbed R5 an instant stream fails on its span", async (t) => {
  assert.equal(typeof exit11Main, "function");
  const rig = await startRig(t, {
    fallback: { text: "fake reply from the stack", chunks: 6, cadenceMs: 0 },
  });
  const temp = tempRun(t);
  const cap = capture();

  const code = value(
    await settle(() =>
      exit11Main(["run", "1"], { STACK_OUT: temp.out, STACK_RUN: temp.run }, cap.io, depsOf(rig)),
    ),
  );
  assert.equal(code, 1);
  assert.match(cap.out(), /^exit11 rung 1: call 1: span \d+ ms under 100 ms\n$/);
  assert.equal(cap.err(), "");

  const row = readRow(join(temp.dir, "exit11-1.json"));
  assert.equal(row.calls, 1);
  assert.equal(row.complete, 0);
  assert.equal(row.http5xx, 0);
  assert.equal(row.problems.length, 1);
  assert.match(row.problems[0] ?? "", /^call 1: span \d+ ms under 100 ms$/);
});

test("C-cee7bbed R6 a closed target answers 502 without a credential", async (t) => {
  assert.equal(typeof exit11Main, "function");
  const rig = await startRig(t, { upstream: false });
  const temp = tempRun(t);
  const cap = capture();

  const code = value(
    await settle(() =>
      exit11Main(["run", "1"], { STACK_OUT: temp.out, STACK_RUN: temp.run }, cap.io, depsOf(rig)),
    ),
  );
  assert.equal(code, 1);
  assert.equal(cap.out(), "exit11 rung 1: call 1: status 502\n");
  assert.equal(cap.err(), "");

  const row = readRow(join(temp.dir, "exit11-1.json"));
  assert.equal(row.calls, 1);
  assert.equal(row.complete, 0);
  assert.equal(row.http5xx, 1);
  assert.deepEqual(row.authSeen, ["none"]);
  assert.deepEqual(row.problems, ["call 1: status 502"]);
});

test("C-cee7bbed R7 a bad mode answers the usage and writes no file", async (t) => {
  assert.equal(typeof exit11Main, "function");
  const temp = tempRun(t);

  for (const argv of [["run", "3"], ["run"], ["run", "1", "2"], ["verdict", "extra"], ["nothing"]]) {
    const cap = capture();
    const code = value(
      await settle(() =>
        exit11Main(
          argv,
          { STACK_OUT: temp.out, STACK_RUN: temp.run },
          cap.io,
          { target: DUMMY_TARGET, expect: EXPECT },
        ),
      ),
    );
    assert.equal(code, 64, argv.join(" "));
    assert.equal(cap.out(), "", argv.join(" "));
    assert.equal(cap.err(), "usage: exit11.ts run <rung>, verdict\n", argv.join(" "));
  }
  assert.deepEqual(readdirSync(temp.dir), []);
});

test("C-cee7bbed R8 a run without its directories fails with its line", async (t) => {
  assert.equal(typeof exit11Main, "function");

  const missing = capture();
  const firstCode = value(
    await settle(() =>
      exit11Main(["run", "1"], {}, missing.io, { target: DUMMY_TARGET, expect: EXPECT }),
    ),
  );
  assert.equal(firstCode, 1);
  assert.equal(missing.out(), "");
  assert.equal(missing.err(), "run: STACK_OUT and STACK_RUN are not set\n");

  const out = mkdtempSync(join(tmpdir(), "exit11-run-"));
  const state = mkdtempSync(join(tmpdir(), "exit11-state-"));
  t.after(() => {
    rmSync(out, { recursive: true, force: true });
    rmSync(state, { recursive: true, force: true });
  });
  const unreadable = capture();
  const env: Env = { STACK_OUT: out, STACK_RUN: "r1", STACK_DIR: state };
  const secondCode = value(
    await settle(() => exit11Main(["run", "1"], env, unreadable.io, { expect: EXPECT })),
  );
  assert.equal(secondCode, 1);
  assert.equal(unreadable.err(), "run: the state directory is unreadable\n");
});

test("C-7df7325c W1 the verdict reads the rung files and stops when one is missing", async (t) => {
  assert.equal(typeof exit11Main, "function");
  const temp = verdictEnv(t);
  base(temp.dir, [1, 2, 4]);
  const cap = capture();

  const code = value(
    await settle(() => exit11Main(["verdict"], { STACK_OUT: temp.out, STACK_RUN: temp.run }, cap.io)),
  );
  assert.equal(code, 0);
  assert.equal(cap.err(), "");
  assert.equal(
    cap.out(),
    [
      "exit11 rung 1: ok",
      "exit11 rung 2: ok",
      "exit11 rung 4: ok",
      "exit11 rung 8: not run",
      "exit11: ok; rung 4",
    ].join("\n") + "\n",
  );
});

test("C-7df7325c W2 a restart in rung four stops the ladder at rung two", async (t) => {
  assert.equal(typeof exit11Main, "function");
  const temp = verdictEnv(t);
  base(temp.dir, [1, 2, 4]);
  put(temp.dir, "exit11-4-after.json", snap({ ursitoare: 1 }));
  const cap = capture();

  const code = value(
    await settle(() => exit11Main(["verdict"], { STACK_OUT: temp.out, STACK_RUN: temp.run }, cap.io)),
  );
  assert.equal(code, 1);
  assert.equal(cap.err(), "");
  assert.equal(
    cap.out(),
    [
      "exit11 rung 1: ok",
      "exit11 rung 2: ok",
      "exit11 rung 4: ursitoare: restarted 1 time(s)",
      "exit11: below rung 4; rung 2",
    ].join("\n") + "\n",
  );
});

test("C-7df7325c W3 a missing snapshot names the file and stops at rung one", async (t) => {
  assert.equal(typeof exit11Main, "function");
  const temp = verdictEnv(t);
  base(temp.dir, [1, 2]);
  unlinkSync(join(temp.dir, "exit11-2-after.json"));
  const cap = capture();

  const code = value(
    await settle(() => exit11Main(["verdict"], { STACK_OUT: temp.out, STACK_RUN: temp.run }, cap.io)),
  );
  assert.equal(code, 1);
  assert.equal(cap.err(), "");
  const missing = join(temp.dir, "exit11-2-after.json");
  assert.equal(
    cap.out(),
    [
      "exit11 rung 1: ok",
      `exit11 rung 2: snapshot: ${missing}: not a readable snapshot`,
      "exit11: below rung 4; rung 1",
    ].join("\n") + "\n",
  );
  assert.ok(cap.out().includes(`exit11 rung 2: snapshot: ${missing}: not a readable snapshot\n`));
});

test("C-7df7325c W4 an unreadable rung file is a problem at rung one", async (t) => {
  assert.equal(typeof exit11Main, "function");
  const temp = verdictEnv(t);
  base(temp.dir, [1]);
  put(temp.dir, "exit11-1.json", "not json");
  const cap = capture();

  const code = value(
    await settle(() => exit11Main(["verdict"], { STACK_OUT: temp.out, STACK_RUN: temp.run }, cap.io)),
  );
  assert.equal(code, 1);
  assert.equal(cap.err(), "");
  assert.equal(
    cap.out(),
    ["exit11 rung 1: the rung file is unreadable", "exit11: below rung 4; rung 0"].join("\n") +
      "\n",
  );
});

test("C-7df7325c W5 a verdict without its directories fails instead of passing", async () => {
  assert.equal(typeof exit11Main, "function");
  const cap = capture();

  const code = value(await settle(() => exit11Main(["verdict"], {}, cap.io)));
  assert.equal(code, 1);
  assert.equal(cap.out(), "");
  assert.equal(cap.err(), "verdict: STACK_OUT and STACK_RUN are not set\n");
});
