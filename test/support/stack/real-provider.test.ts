// The real-provider entry: leg checks, modes and the verdict (criterion C-f6586c58).
import assert from "node:assert/strict";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";

import type { Env, MainIo } from "./conformance.ts";
import { legProblems, realProviderMain } from "./real-provider.ts";

const OC = { origin: "https://llm.fake.test", model: "free-model-x" };
const OL = { origin: "http://host.docker.internal:11434", model: "qwen3:0.6b", local: true };
const AN = { origin: "https://api.anthropic.com", model: "claude-x" };

const SKIPPED = "real-provider: skipped (no leg configured)\n";
const USAGE = "usage: real-provider.ts run, verdict\n";
const BAD_RECORD = "verdict: real-provider.json is missing or unreadable\n";
const NO_RUN_DIR = "verdict: STACK_OUT and STACK_RUN are not set\n";

function problems(config: unknown): string[] {
  let value: string[] | undefined;
  assert.doesNotThrow(() => {
    value = legProblems(config);
  });
  assert.ok(value !== undefined, "legProblems returned");
  return value as string[];
}

interface Capture {
  io: MainIo;
  out(): string;
  err(): string;
}

function capture(): Capture {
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

interface Result {
  code: number;
  out: string;
  err: string;
}

async function invoke(argv: readonly string[], env: Env): Promise<Result> {
  const cap = capture();
  let code: number | undefined;
  await assert.doesNotReject(async () => {
    code = await realProviderMain(argv, env, cap.io);
  });
  assert.ok(code !== undefined, "realProviderMain returned a code");
  return { code, out: cap.out(), err: cap.err() };
}

function put(dir: string, name: string, value: unknown): void {
  writeFileSync(join(dir, name), typeof value === "string" ? value : JSON.stringify(value), {
    mode: 0o600,
  });
}

interface Rig {
  env: Env;
  state: string;
  dir: string;
}

function setup(t: TestContext, config?: unknown): Rig {
  const root = mkdtempSync(join(tmpdir(), "real-provider-"));
  t.after(() => {
    rmSync(root, { recursive: true, force: true });
  });
  const state = join(root, "state");
  const out = join(root, "out");
  const dir = join(out, "r1");
  mkdirSync(state, { recursive: true });
  mkdirSync(dir, { recursive: true });
  if (config !== undefined) put(state, "real-llm.json", config);
  return { env: { STACK_DIR: state, STACK_OUT: out, STACK_RUN: "r1" }, state, dir };
}

function row(leg: string, ok: boolean): { leg: string; ok: boolean; line: string } {
  return {
    leg,
    ok,
    line: ok ? `real-provider ${leg}: ok; tokens 11/6` : `real-provider ${leg}: status 503`,
  };
}

test("C-f6586c58 L1 to L5: leg problems answer each config row", () => {
  assert.equal(typeof legProblems, "function");

  assert.deepEqual(problems({}), []);
  assert.deepEqual(problems({ openai_chat: OC, ollama: OL, anthropic: AN }), []);

  for (const config of [[], null, "x"]) {
    assert.deepEqual(problems(config), ["real-llm.json is not an object"]);
  }

  assert.deepEqual(problems({ foo: {} }), ['unknown leg "foo"']);
  assert.deepEqual(problems({ openai_chat: 5 }), ["openai_chat: not an object"]);
  assert.deepEqual(problems({ ["x".repeat(40)]: {} }), [`unknown leg "${"x".repeat(32)}"`]);

  assert.deepEqual(
    problems({ openai_chat: { origin: "https://x.example/p", model: "free-model-x" } }),
    ["openai_chat: origin refused (path)"],
  );
  assert.deepEqual(
    problems({ ollama: { origin: "http://localhost:11434", model: "q", local: true } }),
    ["ollama: origin refused (loopback)"],
  );
  assert.deepEqual(
    problems({ anthropic: { origin: "http://api.anthropic.com", model: "claude-x" } }),
    ["anthropic: origin refused (scheme)"],
  );
  assert.deepEqual(
    problems({ ollama: { origin: "http://host.docker.internal:11434", model: "q" } }),
    ["ollama: origin refused (scheme)"],
  );
  assert.deepEqual(
    problems({ openai_chat: { origin: 5, model: "free-model-x" } }),
    ["openai_chat: origin must be a string"],
  );

  for (const model of ["", "m".repeat(129), 5]) {
    assert.deepEqual(problems({ openai_chat: { origin: "https://llm.fake.test", model } }), [
      "openai_chat: model must be 1 to 128 characters",
    ]);
  }
  assert.deepEqual(
    problems({ openai_chat: { origin: "https://llm.fake.test", model: "m".repeat(128) } }),
    [],
  );
  assert.deepEqual(
    problems({ ollama: { origin: "http://host.docker.internal:11434", model: "q", local: "yes" } }),
    ["ollama: local must be true or false", "ollama: origin refused (scheme)"],
  );
});

test("C-f6586c58 E1 a missing config skips and writes an empty record", async (t) => {
  assert.equal(typeof realProviderMain, "function");
  const rig = setup(t);

  const result = await invoke(["run"], rig.env);
  assert.equal(result.code, 0);
  assert.equal(result.out, SKIPPED);
  assert.equal(result.err, "");
  const path = join(rig.dir, "real-provider.json");
  assert.equal(readFileSync(path, "utf8"), '{"legs":[]}');
  assert.equal(statSync(path).mode & 0o777, 0o600);
});

test("C-f6586c58 E2 config problems are printed and recorded", async (t) => {
  assert.equal(typeof realProviderMain, "function");
  const bad = {
    foo: {},
    openai_chat: { origin: "https://x.example/p", model: "m".repeat(129) },
    ollama: { origin: "http://localhost:11434", model: "q", local: true },
  };
  const lines = [
    'real-provider: unknown leg "foo"',
    "real-provider: openai_chat: origin refused (path)",
    "real-provider: openai_chat: model must be 1 to 128 characters",
    "real-provider: ollama: origin refused (loopback)",
  ];
  const rig = setup(t, bad);

  const result = await invoke(["run"], rig.env);
  assert.equal(result.code, 1);
  assert.equal(result.out, `${lines.join("\n")}\n`);
  assert.equal(result.err, "");
  const record = JSON.parse(readFileSync(join(rig.dir, "real-provider.json"), "utf8")) as {
    legs: { leg: string; ok: boolean; line: string }[];
  };
  assert.deepEqual(
    record.legs,
    lines.map((line) => ({ leg: "config", ok: false, line })),
  );

  const broken = setup(t, "{nope");
  const unreadable = await invoke(["run"], broken.env);
  assert.equal(unreadable.code, 1);
  assert.equal(unreadable.out, "real-provider: real-llm.json is not readable JSON\n");
  assert.equal(unreadable.err, "");
});

test("C-f6586c58 E3 a bad argument list prints its usage and writes no record", async (t) => {
  assert.equal(typeof realProviderMain, "function");
  const rig = setup(t, {});

  for (const argv of [[], ["x"], ["run", "y"], ["verdict", "y"]]) {
    const result = await invoke(argv, rig.env);
    assert.equal(result.code, 64, argv.join(" "));
    assert.equal(result.out, "", argv.join(" "));
    assert.equal(result.err, USAGE, argv.join(" "));
  }
  assert.deepEqual(readdirSync(rig.dir), []);
});

test("C-f6586c58 E4 an unreadable state directory fails the run", async (t) => {
  assert.equal(typeof realProviderMain, "function");
  const rig = setup(t, { openai_chat: OC });

  const result = await invoke(["run"], rig.env);
  assert.equal(result.code, 1);
  assert.equal(result.out, "");
  assert.equal(result.err, "run: the state directory is unreadable\n");
});

test("C-f6586c58 V1 to V3 the verdict reads the record and judges each leg", async (t) => {
  assert.equal(typeof realProviderMain, "function");

  const empty = setup(t);
  put(empty.dir, "real-provider.json", { legs: [] });
  const skipped = await invoke(["verdict"], empty.env);
  assert.equal(skipped.code, 0);
  assert.equal(skipped.out, SKIPPED);
  assert.equal(skipped.err, "");

  const goodRows = [row("openai_chat", true), row("ollama", true)];
  const good = setup(t);
  put(good.dir, "real-provider.json", { legs: goodRows });
  const passed = await invoke(["verdict"], good.env);
  assert.equal(passed.code, 0);
  assert.equal(
    passed.out,
    `${[...goodRows.map((item) => item.line), "real-provider: ok; legs openai_chat,ollama"].join("\n")}\n`,
  );
  assert.equal(passed.err, "");

  const mixedRows = [row("openai_chat", true), row("ollama", false)];
  const mixed = setup(t);
  put(mixed.dir, "real-provider.json", { legs: mixedRows });
  const failed = await invoke(["verdict"], mixed.env);
  assert.equal(failed.code, 1);
  assert.equal(failed.out, `${mixedRows.map((item) => item.line).join("\n")}\n`);
  assert.equal(failed.err, "");
  assert.equal(failed.out.includes("real-provider: ok"), false);
});

test("C-f6586c58 V4 and V5 the verdict refuses unreadable records and a missing run dir", async (t) => {
  assert.equal(typeof realProviderMain, "function");

  for (const value of [undefined, "not json", {}, { legs: 5 }]) {
    const rig = setup(t);
    if (value !== undefined) put(rig.dir, "real-provider.json", value);
    const result = await invoke(["verdict"], rig.env);
    assert.equal(result.code, 1);
    assert.equal(result.out, BAD_RECORD);
    assert.equal(result.err, "");
  }

  const result = await invoke(["verdict"], {});
  assert.equal(result.code, 1);
  assert.equal(result.out, "");
  assert.equal(result.err, NO_RUN_DIR);
});
