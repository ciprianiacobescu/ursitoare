import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";

import { cassetteOf } from "./cassette.ts";
import { transcriptContract } from "./contract.ts";
import type { FakeLlm, FakeLlmOptions, LlmShape } from "./index.ts";
import { startFakeLlm } from "./index.ts";
import { loadTranscripts } from "./transcripts.ts";
import type { Transcript } from "./transcripts.ts";

interface ContractRow {
  name: string;
  ok: boolean;
  detail: string;
}

interface ContractTarget {
  origin: string;
  host?: string;
  credential: (shape: LlmShape) => Record<string, string>;
}

interface ServerHandle {
  origin: string;
  close: () => Promise<void>;
}

type Attempt<T> = { value: T } | { thrown: unknown };

async function attempt<T>(fn: () => Promise<T> | T): Promise<Attempt<T>> {
  try {
    return { value: await fn() };
  } catch (thrown) {
    return { thrown };
  }
}

function valueOf<T>(result: Attempt<T>, label: string): T {
  assert.ok("value" in result, `${label} threw: ${String((result as { thrown?: unknown }).thrown)}`);
  return result.value;
}

const KEY_A = "k-" + "a-" + "4f2c";
const BEARER = "Bearer " + "k-" + "b-" + "91d7";

const NAMES = [
  "replay anthropic_messages-hello",
  "replay ollama_chat-hello",
  "replay openai_chat-hello",
  "replay openai_chat-no-usage",
  "replay openai_responses-hello",
] as const;

function credential(shape: LlmShape): Record<string, string> {
  if (shape === "anthropic_messages") {
    return { "x-api-key": KEY_A, "anthropic-version": "2023-06-01" };
  }
  if (shape === "ollama_chat") {
    return {};
  }
  return { authorization: BEARER };
}

async function startFake(options: FakeLlmOptions): Promise<FakeLlm> {
  return valueOf(await attempt(() => startFakeLlm(options)), "startFakeLlm");
}

async function contractRows(target: ContractTarget): Promise<ContractRow[]> {
  return valueOf(await attempt(() => transcriptContract(target)), "transcriptContract");
}

async function listen(server: http.Server): Promise<ServerHandle> {
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address();
  assert.ok(address !== null && typeof address !== "string", "mutant listener has a port");
  return {
    origin: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.closeAllConnections();
        server.close((error) => {
          if (error === undefined) {
            resolve();
          } else {
            reject(error);
          }
        });
      }),
  };
}

async function closedOrigin(): Promise<string> {
  const server = await listen(http.createServer());
  await server.close();
  return server.origin;
}

function dropUsageRecords(text: string): string {
  return text
    .split(/\r?\n\r?\n/)
    .filter((record) => record.trim() !== "")
    .filter((record) => !record.includes('"usage"') || record.includes('"usage":null'))
    .map((record) => `${record.trimEnd()}\n\n`)
    .join("");
}

async function startForwarder(upstream: string): Promise<ServerHandle> {
  const url = new URL(upstream);
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      const forwarded = http.request(
        {
          host: url.hostname,
          port: url.port,
          method: req.method,
          path: req.url,
          headers: req.headers,
          agent: false,
        },
        (upstreamRes) => {
          const parts: Buffer[] = [];
          upstreamRes.on("data", (part: Buffer) => parts.push(part));
          upstreamRes.on("end", () => {
            const text = Buffer.concat(parts).toString("utf8");
            const type = String(upstreamRes.headers["content-type"] ?? "");
            const body = type.includes("text/event-stream") ? dropUsageRecords(text) : text;
            const headers: http.OutgoingHttpHeaders = {};
            for (const [name, value] of Object.entries(upstreamRes.headers)) {
              if (name === "content-length" || name === "transfer-encoding" || name === "connection") {
                continue;
              }
              if (value !== undefined) {
                headers[name] = value;
              }
            }
            res.writeHead(upstreamRes.statusCode ?? 502, headers);
            res.end(body);
          });
          upstreamRes.on("error", () => res.destroy());
        },
      );
      forwarded.on("error", () => res.destroy());
      forwarded.end(Buffer.concat(chunks));
    });
    req.on("error", () => res.destroy());
  });
  return listen(server);
}

function transcript(name: string, transcripts: readonly Transcript[]): Transcript {
  const found = transcripts.find((candidate) => candidate.name === name);
  assert.ok(found !== undefined, name);
  return found;
}

function assertRows(rows: readonly ContractRow[]): void {
  assert.deepEqual(
    rows.map((row) => row.name),
    [...NAMES],
    "the five contract rows in transcript order",
  );
}

function detailOf(rows: readonly ContractRow[], name: string): ContractRow {
  const found = rows.find((row) => row.name === name);
  assert.ok(found !== undefined, name);
  return found;
}

test("C-2d3e5b8d C1 a cassette-only fake passes all five transcript rows", async () => {
  assert.equal(typeof transcriptContract, "function");
  assert.equal(typeof startFakeLlm, "function");
  assert.equal(typeof cassetteOf, "function");
  assert.equal(typeof loadTranscripts, "function");
  const transcripts = loadTranscripts();
  const fake = await startFake({ cassette: cassetteOf(transcripts), cassetteOnly: true });
  try {
    const rows = await contractRows({ origin: fake.origin, host: "llm.fake.test", credential });
    assertRows(rows);
    assert.deepEqual(
      rows.map((row) => row.ok),
      [true, true, true, true, true],
      "all five rows pass",
    );
    assert.deepEqual(
      rows.map((row) => row.detail),
      ["9 events", "4 events", "7 events", "5 events", "11 events"],
      "each pass names its event count",
    );
  } finally {
    await fake.close();
  }
});

test("C-2d3e5b8d C2 an empty cassette and a foreign host fail every row", async () => {
  assert.equal(typeof transcriptContract, "function");
  assert.equal(typeof startFakeLlm, "function");
  assert.equal(typeof cassetteOf, "function");
  assert.equal(typeof loadTranscripts, "function");

  const empty = await startFake({ cassette: { version: 1, entries: [] }, cassetteOnly: true });
  try {
    const rows = await contractRows({ origin: empty.origin, host: "llm.fake.test", credential });
    assertRows(rows);
    for (const row of rows) {
      assert.equal(row.ok, false, `${row.name} fails`);
      assert.equal(row.detail, "status: 409, not 200", `${row.name} miss detail`);
    }
  } finally {
    await empty.close();
  }

  const transcripts = loadTranscripts();
  const fake = await startFake({ cassette: cassetteOf(transcripts), cassetteOnly: true });
  try {
    const rows = await contractRows({ origin: fake.origin, host: "evil.test", credential });
    assertRows(rows);
    for (const row of rows) {
      assert.equal(row.ok, false, `${row.name} fails`);
      assert.equal(row.detail, "status: 421, not 200", `${row.name} foreign host detail`);
    }
  } finally {
    await fake.close();
  }
});

test("C-2d3e5b8d C3 a closed port gives unreachable rows", async () => {
  assert.equal(typeof transcriptContract, "function");
  const origin = await closedOrigin();
  const rows = await contractRows({ origin, host: "llm.fake.test", credential });
  assertRows(rows);
  for (const row of rows) {
    assert.equal(row.ok, false, `${row.name} fails`);
    assert.equal(row.detail, "unreachable: ECONNREFUSED", `${row.name} unreachable detail`);
  }
});

test("C-2d3e5b8d C4 a usage-dropping forwarder fails the three usage rows with order details", async () => {
  assert.equal(typeof transcriptContract, "function");
  assert.equal(typeof startFakeLlm, "function");
  assert.equal(typeof cassetteOf, "function");
  assert.equal(typeof loadTranscripts, "function");
  const transcripts = loadTranscripts();
  const fake = await startFake({ cassette: cassetteOf(transcripts), cassetteOnly: true });
  const forwarder = await startForwarder(fake.origin);
  try {
    const rows = await contractRows({
      origin: forwarder.origin,
      host: "llm.fake.test",
      credential,
    });
    assertRows(rows);
    assert.deepEqual(
      rows.filter((row) => !row.ok).map((row) => row.name),
      [
        "replay anthropic_messages-hello",
        "replay openai_chat-hello",
        "replay openai_responses-hello",
      ],
      "only the three usage-stream rows fail",
    );
    for (const name of [
      "replay anthropic_messages-hello",
      "replay openai_chat-hello",
      "replay openai_responses-hello",
    ]) {
      const row = detailOf(rows, name);
      assert.equal(row.ok, false, `${name} fails`);
      assert.ok(row.detail.startsWith("order: "), `${name} order detail: ${row.detail}`);
    }
    for (const name of ["replay ollama_chat-hello", "replay openai_chat-no-usage"]) {
      assert.equal(detailOf(rows, name).ok, true, `${name} still passes`);
    }
  } finally {
    await forwarder.close();
    await fake.close();
  }
});

test("C-2d3e5b8d C5 a cassette whose text differs fails every row with a text detail", async () => {
  assert.equal(typeof transcriptContract, "function");
  assert.equal(typeof startFakeLlm, "function");
  assert.equal(typeof cassetteOf, "function");
  assert.equal(typeof loadTranscripts, "function");
  const transcripts = loadTranscripts();
  const altered = transcripts.map(
    (item: Transcript): Transcript => ({
      ...item,
      response: { ...item.response, text: item.response.text.replace("!", "?") },
    }),
  );
  const fake = await startFake({ cassette: cassetteOf(altered), cassetteOnly: true });
  try {
    const rows = await contractRows({ origin: fake.origin, host: "llm.fake.test", credential });
    assertRows(rows);
    for (const row of rows) {
      assert.equal(row.ok, false, `${row.name} fails`);
      assert.ok(row.detail.startsWith("text: "), `${row.name} text detail: ${row.detail}`);
    }
    assert.equal(
      detailOf(rows, "replay anthropic_messages-hello").detail,
      'text: "Hello there?", not "Hello there!"',
      "the anthropic row names both texts",
    );
  } finally {
    await fake.close();
  }
});

test("C-2d3e5b8d C6 a cassette whose usage differs fails the four usage rows and passes the no-usage row", async () => {
  assert.equal(typeof transcriptContract, "function");
  assert.equal(typeof startFakeLlm, "function");
  assert.equal(typeof cassetteOf, "function");
  assert.equal(typeof loadTranscripts, "function");
  const transcripts = loadTranscripts();
  const altered = transcripts.map(
    (item: Transcript): Transcript => ({
      ...item,
      response: { ...item.response, usage: { input: 1, output: 1 } },
    }),
  );
  const fake = await startFake({ cassette: cassetteOf(altered), cassetteOnly: true });
  try {
    const rows = await contractRows({ origin: fake.origin, host: "llm.fake.test", credential });
    assertRows(rows);
    for (const name of [
      "replay anthropic_messages-hello",
      "replay ollama_chat-hello",
      "replay openai_chat-hello",
      "replay openai_responses-hello",
    ]) {
      const row = detailOf(rows, name);
      assert.equal(row.ok, false, `${name} fails`);
      assert.ok(row.detail.startsWith("usage: "), `${name} usage detail: ${row.detail}`);
    }
    assert.equal(
      detailOf(rows, "replay anthropic_messages-hello").detail,
      'usage: {"input":1,"output":1}, not {"input":9,"output":3}',
      "the anthropic row names both usages",
    );
    assert.equal(
      detailOf(rows, "replay openai_chat-no-usage").ok,
      true,
      "the no-usage row still passes when only usage differs",
    );
    assert.equal(transcript("openai_chat-no-usage", transcripts).response.usage, null);
  } finally {
    await fake.close();
  }
});
