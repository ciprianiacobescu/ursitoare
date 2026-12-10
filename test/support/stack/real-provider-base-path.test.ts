// A real-provider leg under a base path: leg checks and the composed call (criterion C-2216b175).
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";

import { startFakeEgress } from "../fake-egress/index.ts";
import type { FakeEgress } from "../fake-egress/index.ts";
import { startFakeLlm } from "../fake-llm/index.ts";
import type { FakeLlm, FakeLlmOptions, FakeLlmReply } from "../fake-llm/index.ts";
import type { Env, MainIo } from "./conformance.ts";
import { legProblems, realProviderMain } from "./real-provider.ts";
import type { RealProviderTarget } from "./real-provider.ts";

const OC = { origin: "https://llm.fake.test", model: "free-model-x" };
const K1 = "leg_" + "key_" + randomBytes(16).toString("hex");
const FALLBACK: FakeLlmReply = {
  text: "fake reply from the stack",
  usage: { input: 11, output: 6 },
};
const OK_LINE = "real-provider openai_chat: ok; tokens 11/6\n";
const BAD_PATHS: readonly unknown[] = ["/a/../b", "zen", "/zen/", 7, ""];

interface TempRig {
  env: Env;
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

function fakeOptions(basePath: string | undefined): FakeLlmOptions {
  return (
    basePath === undefined
      ? { fallback: FALLBACK }
      : { basePath, fallback: FALLBACK }
  ) as unknown as FakeLlmOptions;
}

function problems(config: unknown): string[] {
  assert.equal(typeof legProblems, "function");
  let value: string[] | undefined;
  assert.doesNotThrow(() => {
    value = legProblems(config);
  });
  assert.ok(value !== undefined, "legProblems returned");
  return value as string[];
}

function setup(t: TestContext, config: unknown): TempRig {
  const root = mkdtempSync(join(tmpdir(), "real-provider-base-path-"));
  t.after(() => {
    rmSync(root, { recursive: true, force: true });
  });
  const state = join(root, "state");
  const out = join(root, "out");
  const dir = join(out, "r1");
  mkdirSync(state, { recursive: true });
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(state, "real-llm.json"), JSON.stringify(config), { mode: 0o600 });
  const secrets = join(state, "secrets");
  mkdirSync(secrets, { recursive: true });
  writeFileSync(join(secrets, "real_llm_openai_chat_key"), `${K1}\n`, { mode: 0o600 });
  return { env: { STACK_DIR: state, STACK_OUT: out, STACK_RUN: "r1" }, dir };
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

async function invoke(
  argv: readonly string[],
  env: Env,
  target: RealProviderTarget,
): Promise<Result> {
  const cap = capture();
  const code = await settle(() => realProviderMain(argv, env, cap.io, { target }));
  return { code, out: cap.out(), err: cap.err() };
}

async function withRig<T>(
  basePath: string | undefined,
  body: (rig: FakeRig) => Promise<T>,
): Promise<T> {
  const egress = await startFakeEgress();
  let llm: FakeLlm | undefined;
  try {
    llm = await startFakeLlm(fakeOptions(basePath));
    egress.addUpstream("llm.fake.test", llm.origin);
    const target: RealProviderTarget = {
      brokerUrl: egress.brokerUrl,
      proxyUrl: egress.proxyUrl,
      vaultUrl: egress.vaultUrl,
      brokerServiceToken: egress.brokerServiceToken,
      vaultAdmin: { identity: egress.vaultAdmin.identity, token: egress.vaultAdmin.token },
    };
    return await body({ egress, llm, target });
  } finally {
    await llm?.close();
    await egress.close();
  }
}

function recordOf(dir: string): { legs: { leg: string; ok: boolean; line: string }[] } {
  const text = readFileSync(join(dir, "real-provider.json"), "utf8");
  return JSON.parse(text) as { legs: { leg: string; ok: boolean; line: string }[] };
}

test("C-2216b175 Y1 and Y2 a base path is checked per leg", () => {
  assert.deepEqual(problems({ openai_chat: { ...OC, basePath: "/zen" } }), []);
  for (const basePath of BAD_PATHS) {
    assert.deepEqual(
      problems({ openai_chat: { ...OC, basePath } }),
      ["openai_chat: basePath refused"],
      `the base path ${JSON.stringify(basePath)} is refused`,
    );
  }
});

test("C-2216b175 Y3 a leg under a base path sends the composed path and keeps the origin", async (t) => {
  assert.equal(typeof realProviderMain, "function");
  const temp = setup(t, { openai_chat: { ...OC, basePath: "/zen" } });
  await withRig("/zen", async (rig) => {
    const result = await invoke(["run"], temp.env, rig.target);
    assert.equal(result.code, 0);
    assert.equal(result.out, OK_LINE);
    assert.equal(result.err, "");

    const calls = rig.llm.calls();
    assert.equal(calls.length, 1);
    const call = calls[0];
    assert.ok(call !== undefined, "the fake recorded one call");
    assert.equal(call.shape, "openai_chat");
    assert.equal(call.path, "/zen/v1/chat/completions");
    assert.equal(call.callHeader, "real-provider:openai_chat");

    const credentials = rig.egress.credentials();
    assert.equal(credentials.length, 1);
    assert.equal(credentials[0]?.targetUrl, "https://llm.fake.test");

    assert.deepEqual(recordOf(temp.dir).legs, [
      { leg: "openai_chat", ok: true, line: OK_LINE.trimEnd() },
    ]);
  });
});

test("C-2216b175 Y4 a leg under a base path against a fake without it answers status 404", async (t) => {
  assert.equal(typeof realProviderMain, "function");
  const temp = setup(t, { openai_chat: { ...OC, basePath: "/zen" } });
  await withRig(undefined, async (rig) => {
    const result = await invoke(["run"], temp.env, rig.target);
    assert.equal(result.code, 1);
    assert.equal(result.out, "real-provider openai_chat: status 404\n");
    assert.equal(result.err, "");
    assert.equal(rig.llm.calls().length, 0);
  });
});
