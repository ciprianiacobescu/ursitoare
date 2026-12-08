// The real-provider leg run through the broker and the vault (criterion C-51b29798).
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";

import { mintkeyTenantId } from "../../../src/gateway/index.ts";
import { startFakeEgress } from "../fake-egress/index.ts";
import type { FakeEgress } from "../fake-egress/index.ts";
import { startFakeLlm } from "../fake-llm/index.ts";
import type { FakeLlm, FakeLlmReply, FakeLlmRule } from "../fake-llm/index.ts";
import type { Env, MainIo } from "./conformance.ts";
import { realProviderMain } from "./real-provider.ts";
import type { RealProviderTarget } from "./real-provider.ts";

const OC = { origin: "https://llm.fake.test", model: "free-model-x" };
const OL = { origin: "http://llm.fake.test", model: "qwen3:0.6b", local: true };
const AN = { origin: "https://llm.fake.test", model: "claude-x" };
const LEGS = ["openai_chat", "ollama", "anthropic"] as const;
const TENANT = mintkeyTenantId("real-provider");
const PROVIDER_TEXT = "fake reply from the stack";
const FALLBACK: FakeLlmReply = {
  text: PROVIDER_TEXT,
  usage: { input: 11, output: 6 },
};
const K1 = "leg_" + "key_" + randomBytes(16).toString("hex");
const K2 = "leg_" + "key_" + randomBytes(16).toString("hex");
const WRONG_SERVICE_TOKEN = "brk_" + "wrong_" + randomBytes(8).toString("hex");

type KeySpec = readonly (readonly [string, string])[];

interface TempRig {
  env: Env;
  state: string;
  dir: string;
}

interface FakeRig {
  egress: FakeEgress;
  llm: FakeLlm;
  target: RealProviderTarget;
}

interface Result {
  code: number;
  out: string;
  err: string;
}

interface RigOptions {
  upstream?: boolean;
  fallback?: FakeLlmReply;
  rules?: readonly FakeLlmRule[];
  target?: (egress: FakeEgress) => Partial<RealProviderTarget>;
}

function okLine(leg: string): string {
  return `real-provider ${leg}: ok; tokens 11/6`;
}

function keysFor(first: string, second: string): KeySpec {
  return [
    ["openai_chat", `${first}\n`],
    ["anthropic", `${second}\n`],
  ];
}

function setup(t: TestContext, config: unknown, keys: KeySpec = []): TempRig {
  const root = mkdtempSync(join(tmpdir(), "real-provider-run-"));
  t.after(() => {
    rmSync(root, { recursive: true, force: true });
  });
  const state = join(root, "state");
  const out = join(root, "out");
  const dir = join(out, "r1");
  mkdirSync(state, { recursive: true });
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(state, "real-llm.json"), JSON.stringify(config), { mode: 0o600 });
  if (keys.length > 0) {
    const secrets = join(state, "secrets");
    mkdirSync(secrets, { recursive: true });
    for (const [leg, text] of keys) {
      writeFileSync(join(secrets, `real_llm_${leg}_key`), text, { mode: 0o600 });
    }
  }
  return { env: { STACK_DIR: state, STACK_OUT: out, STACK_RUN: "r1" }, state, dir };
}

function capture(): { io: MainIo; out(): string; err(): string } {
  let out = "";
  let err = "";
  return {
    io: {
      stdout(text: string): void {
        out += text;
      },
      stderr(text: string): void {
        err += text;
      },
    },
    out: () => out,
    err: () => err,
  };
}

async function settle<T>(run: () => Promise<T>): Promise<T> {
  let answer: T | undefined;
  await assert.doesNotReject(async () => {
    answer = await run();
  });
  assert.ok(answer !== undefined, "the call returned");
  return answer as T;
}

async function invoke(argv: readonly string[], env: Env, target: RealProviderTarget): Promise<Result> {
  const cap = capture();
  const code = await settle(() => realProviderMain(argv, env, cap.io, { target }));
  return { code, out: cap.out(), err: cap.err() };
}

async function withRig<T>(opts: RigOptions, body: (rig: FakeRig) => Promise<T>): Promise<T> {
  const egress = await startFakeEgress();
  let llm: FakeLlm | undefined;
  try {
    llm = await startFakeLlm({ fallback: opts.fallback ?? FALLBACK });
    if (opts.upstream !== false) egress.addUpstream("llm.fake.test", llm.origin);
    for (const rule of opts.rules ?? []) llm.addRule(rule);
    const base: RealProviderTarget = {
      brokerUrl: egress.brokerUrl,
      proxyUrl: egress.proxyUrl,
      vaultUrl: egress.vaultUrl,
      brokerServiceToken: egress.brokerServiceToken,
      vaultAdmin: { identity: egress.vaultAdmin.identity, token: egress.vaultAdmin.token },
    };
    const over = opts.target?.(egress);
    const target = over === undefined ? base : { ...base, ...over };
    return await body({ egress, llm, target });
  } finally {
    await llm?.close();
    await egress.close();
  }
}

async function runLegs(
  t: TestContext,
  config: unknown,
  keys: KeySpec,
  body: (result: Result, rig: FakeRig, temp: TempRig) => Promise<void> | void,
  opts: RigOptions = {},
): Promise<void> {
  const temp = setup(t, config, keys);
  await withRig(opts, async (rig) => {
    const result = await invoke(["run"], temp.env, rig.target);
    await body(result, rig, temp);
  });
}

function recordOf(dir: string): { legs: { leg: string; ok: boolean; line: string }[] } {
  const text = readFileSync(join(dir, "real-provider.json"), "utf8");
  return JSON.parse(text) as { legs: { leg: string; ok: boolean; line: string }[] };
}

function callFields(call: {
  shape: string;
  path: string;
  host: string;
  model: string;
  stream: boolean;
  callHeader: string | null;
  authSeen: string;
  system: string;
  user: string;
  status: number;
}): Record<string, unknown> {
  return {
    shape: call.shape,
    path: call.path,
    host: call.host,
    model: call.model,
    stream: call.stream,
    callHeader: call.callHeader,
    authSeen: call.authSeen,
    system: call.system,
    user: call.user,
    status: call.status,
  };
}

test("C-51b29798 G1 three legs print their ok lines and record them", async (t) => {
  assert.equal(typeof realProviderMain, "function");
  await runLegs(t, { anthropic: AN, ollama: OL, openai_chat: OC }, keysFor(K1, K2), (result, _rig, temp) => {
    assert.equal(result.code, 0);
    assert.equal(
      result.out,
      LEGS.map((leg) => `${okLine(leg)}\n`).join(""),
    );
    assert.equal(result.err, "");
    const path = join(temp.dir, "real-provider.json");
    assert.deepEqual(
      recordOf(temp.dir).legs,
      LEGS.map((leg) => ({ leg, ok: true, line: okLine(leg) })),
    );
    assert.equal(statSync(path).mode & 0o777, 0o600);
  });
});

test("C-51b29798 G2 the fake LLM sees one fixed stream call per leg", async (t) => {
  assert.equal(typeof realProviderMain, "function");
  await runLegs(t, { anthropic: AN, ollama: OL, openai_chat: OC }, keysFor(K1, K2), (result, rig) => {
    assert.equal(result.code, 0);
    const calls = rig.llm.calls();
    assert.equal(calls.length, 3);
    const first = calls[0];
    const second = calls[1];
    const third = calls[2];
    assert.ok(first !== undefined && second !== undefined && third !== undefined);
    assert.deepEqual(callFields(first), {
      shape: "openai_chat",
      path: "/v1/chat/completions",
      host: "llm.fake.test",
      model: "free-model-x",
      stream: true,
      callHeader: "real-provider:openai_chat",
      authSeen: "authorization",
      system: "",
      user: "Say hello.",
      status: 200,
    });
    assert.deepEqual(callFields(second), {
      shape: "ollama_chat",
      path: "/api/chat",
      host: "llm.fake.test",
      model: "qwen3:0.6b",
      stream: true,
      callHeader: "real-provider:ollama",
      authSeen: "none",
      system: "",
      user: "Say hello.",
      status: 200,
    });
    assert.deepEqual(callFields(third), {
      shape: "anthropic_messages",
      path: "/v1/messages",
      host: "llm.fake.test",
      model: "claude-x",
      stream: true,
      callHeader: "real-provider:anthropic",
      authSeen: "x-api-key",
      system: "",
      user: "Say hello.",
      status: 200,
    });
    assert.match(first.bodySha256, /^380150af/);
    assert.match(second.bodySha256, /^a27902f3/);
  });
});

test("C-51b29798 G3 the vault holds three credentials and the proxy forwards them", async (t) => {
  assert.equal(typeof realProviderMain, "function");
  await runLegs(t, { anthropic: AN, ollama: OL, openai_chat: OC }, keysFor(K1, K2), (result, rig) => {
    assert.equal(result.code, 0);
    const credentials = rig.egress.credentials();
    assert.equal(credentials.length, 3);
    assert.deepEqual(
      credentials
        .map((item) => `${item.authScheme}:${item.headerName ?? "null"}:${item.targetUrl}`)
        .sort(),
      [
        "API_KEY_HEADER:x-api-key:https://llm.fake.test",
        "API_KEY_HEADER:x-ursitoare-placeholder:http://llm.fake.test",
        "BEARER_TOKEN:null:https://llm.fake.test",
      ],
    );
    for (const stored of credentials) {
      assert.equal(stored.tenantId, TENANT);
      assert.equal(stored.callerActorId, "real-provider");
      assert.equal(stored.keyVersion, 1);
    }

    const requests = rig.egress.requests();
    assert.equal(requests.length, 3);
    const credentialHeaders = [
      ["openai_chat", "authorization", "/v1/chat/completions"],
      ["ollama", "x-ursitoare-placeholder", "/api/chat"],
      ["anthropic", "x-api-key", "/v1/messages"],
    ] as const;
    for (const [leg, header, path] of credentialHeaders) {
      const forwarded = requests.find((item) => item.headers["x-ursitoare-call"] === `real-provider:${leg}`);
      assert.ok(forwarded !== undefined, `the proxy forwarded ${leg}`);
      assert.equal(forwarded.method, "POST");
      assert.equal(forwarded.host, "llm.fake.test");
      assert.equal(forwarded.path, path);
      assert.equal(forwarded.status, 200);
      assert.equal(forwarded.outcome, "allowed");
      assert.equal(forwarded.headers[header], "[credential]");
    }
    const anthropic = requests.find(
      (item) => item.headers["x-ursitoare-call"] === "real-provider:anthropic",
    );
    assert.ok(anthropic !== undefined);
    assert.equal(anthropic.headers["anthropic-version"], "2023-06-01");

    const issued = rig.egress.issued();
    assert.equal(issued.length, 3);
    for (const token of issued) {
      assert.equal(token.agentId, "real-provider");
      assert.equal(token.tenantId, TENANT);
      assert.equal(token.ttlSeconds, 60);
      assert.ok(credentials.some((stored) => stored.serviceId === token.serviceId));
    }
  });
});

test("C-51b29798 G4 no key text reaches the output or the records", async (t) => {
  assert.equal(typeof realProviderMain, "function");
  await runLegs(t, { anthropic: AN, ollama: OL, openai_chat: OC }, keysFor(K1, K2), (result, rig, temp) => {
    assert.equal(result.code, 0);
    assert.equal(rig.llm.calls().length, 3);
    const printed = [result.out, result.err, readFileSync(join(temp.dir, "real-provider.json"), "utf8")];
    for (const text of printed) {
      assert.equal(text.includes(K1), false);
      assert.equal(text.includes(K2), false);
      assert.equal(text.includes(PROVIDER_TEXT), false);
      assert.equal(text.includes("Say hello."), false);
      assert.equal(text.includes("[credential]"), false);
    }
    const records = [
      JSON.stringify(rig.llm.calls()),
      JSON.stringify(rig.egress.requests()),
      JSON.stringify(rig.egress.credentials()),
    ];
    for (const text of records) {
      assert.equal(text.includes(K1), false);
      assert.equal(text.includes(K2), false);
    }
  });
});

test("C-51b29798 G5 an unusable or missing key file names its leg", async (t) => {
  assert.equal(typeof realProviderMain, "function");
  for (const text of ["a b\n", "\n", undefined]) {
    const keys: KeySpec = text === undefined ? [] : [["openai_chat", text]];
    await runLegs(t, { openai_chat: OC }, keys, (result, rig) => {
      assert.equal(result.code, 1);
      assert.equal(result.out, "real-provider openai_chat: no usable key file\n");
      assert.equal(result.err, "");
      assert.equal(rig.llm.calls().length, 0);
      assert.equal(rig.egress.credentials().length, 0);
      assert.equal(rig.egress.issued().length, 0);
    });
  }
});

test("C-51b29798 G6 each setup failure names its stage", async (t) => {
  assert.equal(typeof realProviderMain, "function");
  const key: KeySpec = [["openai_chat", `${K1}\n`]];
  const cases: readonly { expected: string; target: (egress: FakeEgress) => Partial<RealProviderTarget> }[] = [
    {
      expected: "vault put answered grpc status 7",
      target: (egress) => ({
        vaultAdmin: { identity: egress.vaultDenied.identity, token: egress.vaultDenied.token },
      }),
    },
    { expected: "GATEWAY_TOKEN_REFUSED", target: () => ({ brokerServiceToken: WRONG_SERVICE_TOKEN }) },
    { expected: "GATEWAY_UNAVAILABLE token", target: () => ({ brokerUrl: "http://127.0.0.1:1" }) },
    { expected: "failed", target: () => ({ vaultUrl: "http://127.0.0.1:1" }) },
  ];
  for (const item of cases) {
    await runLegs(
      t,
      { openai_chat: OC },
      key,
      (result, rig) => {
        assert.equal(result.code, 1);
        assert.equal(result.out, `real-provider openai_chat: ${item.expected}\n`);
        assert.equal(result.err, "");
        assert.equal(rig.llm.calls().length, 0);
        assert.equal(rig.egress.credentials().length, 0);
        assert.equal(rig.egress.issued().length, 0);
      },
      { target: item.target },
    );
  }
});

test("C-51b29798 G7 a failed provider call names its status or stream stage", async (t) => {
  assert.equal(typeof realProviderMain, "function");
  const key: KeySpec = [["openai_chat", `${K1}\n`]];
  for (const status of [503, 429]) {
    await runLegs(
      t,
      { openai_chat: OC },
      key,
      (result, rig) => {
        assert.equal(result.code, 1);
        assert.equal(result.out, `real-provider openai_chat: status ${status}\n`);
        assert.equal(result.err, "");
        assert.equal(rig.llm.calls().length, 1);
      },
      {
        rules: [
          { id: `s${status}`, when: { model: "free-model-x" }, reply: { status } },
        ],
      },
    );
  }

  await runLegs(
    t,
    { openai_chat: { origin: "https://other.fake.test", model: "free-model-x" } },
    key,
    (result, rig) => {
      assert.equal(result.code, 1);
      assert.equal(result.out, "real-provider openai_chat: status 502\n");
      assert.equal(result.err, "");
      assert.equal(rig.llm.calls().length, 0);
    },
  );

  await runLegs(
    t,
    { openai_chat: OC },
    key,
    (result) => {
      assert.equal(result.code, 1);
      assert.equal(result.out, "real-provider openai_chat: GATEWAY_UNAVAILABLE body\n");
      assert.equal(result.err, "");
    },
    {
      rules: [
        {
          id: "cut-stream",
          when: { model: "free-model-x" },
          reply: { text: "abcdefg", dropAfterEvents: 2 },
        },
      ],
    },
  );
});

test("C-51b29798 G8 a failing leg does not stop the next leg", async (t) => {
  assert.equal(typeof realProviderMain, "function");
  await runLegs(t, { openai_chat: OC, ollama: OL }, [], (result, rig, temp) => {
    assert.equal(result.code, 1);
    assert.equal(
      result.out,
      `real-provider openai_chat: no usable key file\n${okLine("ollama")}\n`,
    );
    assert.equal(result.err, "");
    assert.deepEqual(
      recordOf(temp.dir).legs,
      [
        {
          leg: "openai_chat",
          ok: false,
          line: "real-provider openai_chat: no usable key file",
        },
        { leg: "ollama", ok: true, line: okLine("ollama") },
      ],
    );
    const calls = rig.llm.calls();
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.shape, "ollama_chat");
  });
});
