import assert from "node:assert/strict";
import { test } from "node:test";

import { loadConfig } from "./config.ts";
import type { AppConfig, Env } from "./config.ts";
import type { EgressConfig } from "./egress.ts";
import { loadEgressConfig } from "./egress.ts";
import type { SecretReader } from "./secret.ts";

type EgressWithCap = EgressConfig & { readonly streamMaxBytes?: number };
type EgressAppConfig = AppConfig & { readonly egress?: EgressWithCap };

const CAP = "URSITOARE_EGRESS_STREAM_MAX_BYTES";
const BROKER_URL_VARIABLE = "URSITOARE_EGRESS_BROKER_URL";
const PROXY_URL_VARIABLE = "URSITOARE_EGRESS_PROXY_URL";
const BROKER_TOKEN_FILE_VARIABLE = "URSITOARE_EGRESS_BROKER_TOKEN_FILE";
const AGENT_ID_VARIABLE = "URSITOARE_EGRESS_AGENT_ID";

const BROKER_TOKEN = "bt-" + "secret-" + "4d2a";
const CAP_REASON = "must be an integer from 1048576 to 67108864";

const WITH_CAP_KEYS = ["agentId", "brokerToken", "brokerUrl", "proxyUrl", "streamMaxBytes", "vault"];
const WITHOUT_CAP_KEYS = ["agentId", "brokerToken", "brokerUrl", "proxyUrl", "vault"];

function baseEnv(): Env {
  return {
    [BROKER_URL_VARIABLE]: "http://broker.internal:8081/",
    [PROXY_URL_VARIABLE]: "http://kong.internal:8000/v1/call",
    [BROKER_TOKEN_FILE_VARIABLE]: "/s/broker",
  };
}

function fileStore(): Map<string, string> {
  return new Map<string, string>([["/s/broker", `${BROKER_TOKEN}\n`]]);
}

function recordingReader(store: ReadonlyMap<string, string>, calls: string[]): SecretReader {
  return (path) => {
    calls.push(path);
    const contents = store.get(path);
    if (contents === undefined) throw new Error(`missing ${path}`);
    return contents;
  };
}

function egressOf(config: AppConfig): EgressWithCap | undefined {
  return (config as EgressAppConfig)["egress"];
}

function assertCapRefused(env: Env, variable: string, reason: string): void {
  assert.throws(
    () => loadConfig(env, recordingReader(fileStore(), [])),
    (thrown: unknown): boolean => {
      const error = thrown as { name?: string; code?: string; variable?: string; message?: string };
      assert.equal(error.name, "ConfigError");
      assert.equal(error.code, "CONFIG_INVALID");
      assert.equal(error.variable, variable);
      assert.equal(error.message, `${variable}: ${reason}`);
      return true;
    },
  );
}

test("C-351b5bcd the stream cap variable is read as a bounded integer and absent when unset", () => {
  assert.equal(typeof loadConfig, "function");
  assert.equal(typeof loadEgressConfig, "function");

  const rows: ReadonlyArray<readonly [string, number]> = [
    ["2097152", 2097152],
    ["1048576", 1048576],
    ["67108864", 67108864],
    ["8388608", 8388608],
    ["01048576", 1048576],
  ];
  for (const [raw, expected] of rows) {
    const calls: string[] = [];
    const egress = egressOf(loadConfig({ ...baseEnv(), [CAP]: raw }, recordingReader(fileStore(), calls)));
    assert.ok(egress !== undefined, `CAP ${raw} must load an egress config`);
    assert.equal(egress.streamMaxBytes, expected, `CAP ${raw} must read as ${expected}`);
    assert.deepEqual(Object.keys(egress).sort(), WITH_CAP_KEYS, `CAP ${raw} must add the cap key`);
    assert.deepEqual(calls, ["/s/broker"]);
  }

  const directCalls: string[] = [];
  const direct = loadEgressConfig({ ...baseEnv(), [CAP]: "2097152" }, recordingReader(fileStore(), directCalls));
  assert.ok(direct !== undefined);
  assert.equal((direct as EgressWithCap).streamMaxBytes, 2097152);
  assert.deepEqual(directCalls, ["/s/broker"]);

  const unsetCalls: string[] = [];
  const unset = egressOf(loadConfig(baseEnv(), recordingReader(fileStore(), unsetCalls)));
  assert.ok(unset !== undefined);
  assert.equal(Object.hasOwn(unset, "streamMaxBytes"), false);
  assert.deepEqual(Object.keys(unset).sort(), WITHOUT_CAP_KEYS);
  assert.deepEqual(unsetCalls, ["/s/broker"]);

  const emptyCalls: string[] = [];
  const empty = egressOf(loadConfig({ ...baseEnv(), [CAP]: "" }, recordingReader(fileStore(), emptyCalls)));
  assert.ok(empty !== undefined);
  assert.equal(Object.hasOwn(empty, "streamMaxBytes"), false);
  assert.deepEqual(Object.keys(empty).sort(), WITHOUT_CAP_KEYS);
  assert.deepEqual(emptyCalls, ["/s/broker"]);
});

test("C-ed970a29 a stream cap outside the range is refused and the variable alone switches nothing on", () => {
  assert.equal(typeof loadConfig, "function");
  assert.equal(typeof loadEgressConfig, "function");

  const refused = [
    "1048575",
    "67108865",
    "8e6",
    "abc",
    " 2097152",
    "2097152 ",
    "+2097152",
    "2097152.0",
    "-1",
    "0",
    "99999999999999999999",
    "0x200000",
    "2_097_152",
  ];
  for (const raw of refused) {
    assertCapRefused({ ...baseEnv(), [CAP]: raw }, CAP, CAP_REASON);
  }

  for (const raw of ["2097152", "abc"]) {
    const calls: string[] = [];
    const config = loadConfig({ [CAP]: raw }, recordingReader(fileStore(), calls));
    assert.equal(Object.hasOwn(config, "egress"), false, `CAP ${raw} alone must not switch egress on`);
    assert.deepEqual(calls, []);

    const directCalls: string[] = [];
    assert.equal(
      loadEgressConfig({ [CAP]: raw }, recordingReader(fileStore(), directCalls)),
      undefined,
      `CAP ${raw} alone must not load an egress config`,
    );
    assert.deepEqual(directCalls, []);
  }

  assertCapRefused(
    { ...baseEnv(), [PROXY_URL_VARIABLE]: "ftp://p", [CAP]: "abc" },
    PROXY_URL_VARIABLE,
    "must be an http or https URL without credentials, query or fragment",
  );

  assert.throws(
    () => loadConfig({ ...baseEnv(), [BROKER_TOKEN_FILE_VARIABLE]: "/s/none", [CAP]: "abc" }, recordingReader(fileStore(), [])),
    (thrown: unknown): boolean => {
      const error = thrown as { name?: string; code?: string; variable?: string };
      assert.equal(error.name, "ConfigError");
      assert.equal(error.code, "CONFIG_SECRET_EMPTY");
      assert.equal(error.variable, BROKER_TOKEN_FILE_VARIABLE);
      return true;
    },
  );

  assertCapRefused({ ...baseEnv(), [AGENT_ID_VARIABLE]: "eng:1", [CAP]: "abc" }, CAP, CAP_REASON);
});
