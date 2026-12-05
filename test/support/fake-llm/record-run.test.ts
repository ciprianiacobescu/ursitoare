import assert from "node:assert/strict";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { SHAPE_PATHS } from "./index.ts";
import type { LlmShape } from "./index.ts";
import { recordMain } from "./record.ts";
import { loadTranscripts, loadTranscriptsFrom } from "./transcripts.ts";
import type { Transcript } from "./transcripts.ts";

const KEY = "k-" + "rec-" + "6d2f41a7";
const SHORT_KEY = "short-k";
const ANTHROPIC_ID = "msg" + "_" + "01XFDUDYJgAACzvnptvVoYEL";

const ROUNDTRIP_NAMES = [
  "anthropic_messages-hello",
  "ollama_chat-hello",
  "openai_chat-hello",
  "openai_responses-hello",
] as const;

interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

interface SeenRequest {
  method: string;
  url: string;
  headers: http.IncomingHttpHeaders;
  body: string;
}

interface Answer {
  status: number;
  type: string;
  text: string;
  headers: Readonly<Record<string, string>>;
}

interface ServerHandle {
  origin: string;
  requests: SeenRequest[];
  close: () => Promise<void>;
}

function tempDir(): string {
  return mkdtempSync(join(tmpdir(), "record-run-"));
}

function writeKey(dir: string, key: string): string {
  const path = join(dir, "key.txt");
  writeFileSync(path, `${key}\n`);
  return path;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function wire(shape: LlmShape, events: readonly unknown[]): string {
  if (shape === "ollama_chat") {
    return events.map((event) => `${JSON.stringify(event)}\n`).join("");
  }
  if (shape === "openai_chat") {
    return events
      .map((event) => `data: ${typeof event === "string" ? event : JSON.stringify(event)}\n\n`)
      .join("");
  }
  return events
    .map((event) => {
      const type = isRecord(event) && typeof event["type"] === "string" ? event["type"] : "";
      return `event: ${type}\ndata: ${JSON.stringify(event)}\n\n`;
    })
    .join("");
}

function contentOf(shape: LlmShape): string {
  return shape === "ollama_chat" ? "application/x-ndjson" : "text/event-stream";
}

async function startServer(answer: Answer): Promise<ServerHandle> {
  const requests: SeenRequest[] = [];
  const server = http.createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      requests.push({
        method: request.method ?? "",
        url: request.url ?? "",
        headers: request.headers,
        body: Buffer.concat(chunks).toString("utf8"),
      });
      response.writeHead(answer.status, {
        "content-type": answer.type,
        ...answer.headers,
      });
      response.end(answer.text);
    });
    request.on("error", () => response.destroy());
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address();
  assert.ok(address !== null && typeof address !== "string", "the server listens on a port");
  return {
    origin: `http://127.0.0.1:${address.port}`,
    requests,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

async function closedOrigin(): Promise<string> {
  const server = await startServer({ status: 200, type: "text/plain", text: "", headers: {} });
  await server.close();
  return server.origin;
}

async function recordOutcome(
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
): Promise<RunResult> {
  let stdout = "";
  let stderr = "";
  const code = await recordMain(argv, env, {
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  });
  return { code, stdout, stderr };
}

function transcriptNamed(transcripts: readonly Transcript[], name: string): Transcript {
  const found = transcripts.find((candidate) => candidate.name === name);
  assert.ok(found !== undefined, `${name} is committed`);
  return found;
}

function withMessage(
  events: readonly unknown[],
  id: string,
  note: string,
): unknown[] {
  return events.map((event) => {
    if (isRecord(event) && event["type"] === "message_start" && isRecord(event["message"])) {
      return { ...event, message: { ...event["message"], id, note } };
    }
    return event;
  });
}

function splitFirstDeltas(events: readonly unknown[], parts: readonly [string, string]): unknown[] {
  let seen = 0;
  return events.map((event) => {
    if (
      seen < 2 &&
      isRecord(event) &&
      event["type"] === "content_block_delta" &&
      isRecord(event["delta"]) &&
      event["delta"]["type"] === "text_delta"
    ) {
      const text = seen === 0 ? parts[0] : parts[1];
      seen += 1;
      return { ...event, delta: { ...event["delta"], text } };
    }
    return event;
  });
}

function messageStartOf(events: readonly unknown[]): Record<string, unknown> {
  const found = events.find((event) => isRecord(event) && event["type"] === "message_start");
  assert.ok(isRecord(found), "the events hold a message_start");
  const message = found["message"];
  assert.ok(isRecord(message), "message_start holds a message");
  return message;
}

test("C-0e2f99cf R4 and R9 record each committed request and the loader reads the roundtrips", async () => {
  const transcripts = loadTranscripts();
  const keyDir = tempDir();
  const outDir = tempDir();
  try {
    await assert.doesNotReject(async () => {
      for (const name of ROUNDTRIP_NAMES) {
        const transcript = transcriptNamed(transcripts, name);
        const server = await startServer({
          status: 200,
          type: contentOf(transcript.shape),
          text: wire(transcript.shape, transcript.response.events),
          headers: {},
        });
        try {
          const result = await recordOutcome([transcript.shape, "roundtrip"], {
            RECORD_KEY_FILE: writeKey(keyDir, KEY),
            RECORD_ORIGIN: server.origin,
            RECORD_MODEL: transcript.request.model,
            RECORD_OUT_DIR: outDir,
          });
          assert.deepEqual(
            result,
            {
              code: 0,
              stdout: `record: ok ${transcript.shape}-roundtrip.json\n`,
              stderr: "",
            },
            `${name} succeeds`,
          );

          assert.equal(server.requests.length, 1, `${name} sends one request`);
          const seen = server.requests[0];
          assert.ok(seen !== undefined, `${name} saw a request`);
          assert.equal(seen.method, "POST", `${name} method`);
          assert.equal(seen.url, SHAPE_PATHS[transcript.shape], `${name} path`);
          assert.equal(seen.headers["content-type"], "application/json", `${name} content type`);
          if (transcript.shape === "anthropic_messages") {
            assert.equal(seen.headers["x-api-key"], KEY, `${name} x-api-key`);
            assert.equal(seen.headers["anthropic-version"], "2023-06-01", `${name} anthropic version`);
            assert.equal(seen.headers["authorization"], undefined, `${name} no bearer`);
          } else {
            assert.equal(seen.headers["authorization"], `Bearer ${KEY}`, `${name} bearer`);
            assert.equal(seen.headers["x-api-key"], undefined, `${name} no x-api-key`);
          }
          assert.deepEqual(
            JSON.parse(seen.body) as unknown,
            transcript.request.body,
            `${name} request body`,
          );

          const file = join(outDir, `${transcript.shape}-roundtrip.json`);
          const text = readFileSync(file, "utf8");
          const parsed: unknown = JSON.parse(text);
          const expected = {
            ...transcript,
            name: `${transcript.shape}-roundtrip`,
            provenance: "recorded",
          };
          assert.deepEqual(parsed, expected, `${name} file content`);
          assert.equal(text, `${JSON.stringify(parsed, null, 2)}\n`, `${name} file layout`);
          assert.equal(statSync(file).mode & 0o777, 0o644, `${name} file mode`);
          assert.ok(!text.includes(KEY), `${name} file holds no key`);
          assert.ok(!result.stdout.includes(KEY), `${name} stdout holds no key`);
          assert.ok(!result.stderr.includes(KEY), `${name} stderr holds no key`);
        } finally {
          await server.close();
        }
      }

      const loaded = loadTranscriptsFrom(outDir);
      const expectedNames = [...ROUNDTRIP_NAMES]
        .map((name) => `${name.replace(/-hello$/, "")}-roundtrip`)
        .sort();
      assert.deepEqual(
        loaded.map((item) => item.name),
        expectedNames,
        "the four roundtrip files in name order",
      );
      for (const item of loaded) {
        assert.equal(item.provenance, "recorded", `${item.name} is recorded`);
        const original = transcriptNamed(
          transcripts,
          item.name.replace(/-roundtrip$/, "-hello"),
        );
        assert.deepEqual(
          item,
          { ...original, name: item.name, provenance: "recorded" },
          `${item.name} equals its transcript`,
        );
      }
    });
  } finally {
    rmSync(keyDir, { recursive: true, force: true });
    rmSync(outDir, { recursive: true, force: true });
  }
});

test("C-0e2f99cf R5 a recording sanitises the ids it sees", async () => {
  const transcript = transcriptNamed(loadTranscripts(), "anthropic_messages-hello");
  const events = withMessage(transcript.response.events, ANTHROPIC_ID, "plain");
  const keyDir = tempDir();
  const outDir = tempDir();
  const server = await startServer({
    status: 200,
    type: "text/event-stream",
    text: wire(transcript.shape, events),
    headers: {},
  });
  try {
    await assert.doesNotReject(async () => {
      const result = await recordOutcome([transcript.shape, "ids"], {
        RECORD_KEY_FILE: writeKey(keyDir, KEY),
        RECORD_ORIGIN: server.origin,
        RECORD_MODEL: transcript.request.model,
        RECORD_OUT_DIR: outDir,
      });
      assert.deepEqual(result, {
        code: 0,
        stdout: `record: ok ${transcript.shape}-ids.json\n`,
        stderr: "",
      });
      const text = readFileSync(join(outDir, `${transcript.shape}-ids.json`), "utf8");
      assert.ok(!text.includes("msg_01X"), "the file holds no provider id");
      assert.ok(!text.includes(KEY), "the file holds no key");
      const parsed: unknown = JSON.parse(text);
      assert.ok(isRecord(parsed) && isRecord(parsed["response"]), "the file is a transcript");
      const recorded = parsed["response"]["events"];
      assert.ok(Array.isArray(recorded), "the file holds events");
      const message = messageStartOf(recorded);
      assert.equal(message["id"], "REDACTED", "the id is replaced");
      assert.equal(message["note"], "plain", "the note stays");
    });
  } finally {
    await server.close();
    rmSync(keyDir, { recursive: true, force: true });
    rmSync(outDir, { recursive: true, force: true });
  }
});

test("C-e192e002 R6 an echoed key refuses the recording", async () => {
  const transcript = transcriptNamed(loadTranscripts(), "anthropic_messages-hello");
  const base = withMessage(transcript.response.events, ANTHROPIC_ID, "plain");
  const cases = [
    {
      label: "the key in a note",
      key: KEY,
      events: withMessage(transcript.response.events, ANTHROPIC_ID, `echo ${KEY}`),
      headers: {},
    },
    {
      label: "a short key in a note",
      key: SHORT_KEY,
      events: withMessage(transcript.response.events, ANTHROPIC_ID, `echo ${SHORT_KEY}`),
      headers: {},
    },
    {
      label: "the key in a response header",
      key: KEY,
      events: base,
      headers: { "x-echo": KEY },
    },
    {
      label: "the key split over two deltas",
      key: KEY,
      events: splitFirstDeltas(base, [KEY.slice(0, 6), KEY.slice(6)]),
      headers: {},
    },
  ] as const;

  await assert.doesNotReject(async () => {
    for (const item of cases) {
      const keyDir = tempDir();
      const outDir = tempDir();
      const server = await startServer({
        status: 200,
        type: "text/event-stream",
        text: wire(transcript.shape, item.events),
        headers: item.headers,
      });
      try {
        const result = await recordOutcome([transcript.shape, "echo"], {
          RECORD_KEY_FILE: writeKey(keyDir, item.key),
          RECORD_ORIGIN: server.origin,
          RECORD_MODEL: transcript.request.model,
          RECORD_OUT_DIR: outDir,
        });
        assert.deepEqual(
          result,
          { code: 1, stdout: "", stderr: "record: key found in output\n" },
          item.label,
        );
        assert.deepEqual(readdirSync(outDir), [], `${item.label} writes nothing`);
      } finally {
        await server.close();
        rmSync(keyDir, { recursive: true, force: true });
        rmSync(outDir, { recursive: true, force: true });
      }
    }
  });
});

test("C-e192e002 R7 a provider refusal prints its status only and writes nothing", async () => {
  await assert.doesNotReject(async () => {
    for (const status of [401, 429, 500] as const) {
      const keyDir = tempDir();
      const outDir = tempDir();
      const server = await startServer({
        status,
        type: "application/json",
        text: `{"error":"bad key ${KEY}"}`,
        headers: {},
      });
      try {
        const result = await recordOutcome(["anthropic_messages", "refused"], {
          RECORD_KEY_FILE: writeKey(keyDir, KEY),
          RECORD_ORIGIN: server.origin,
          RECORD_MODEL: "claude-sonnet-4-5",
          RECORD_OUT_DIR: outDir,
        });
        assert.deepEqual(
          result,
          { code: 1, stdout: "", stderr: `record: provider answered ${status}\n` },
          `status ${status}`,
        );
        assert.deepEqual(readdirSync(outDir), [], `status ${status} writes nothing`);
        assert.ok(!result.stdout.includes("bad key"), `status ${status} stdout holds no body`);
        assert.ok(!result.stderr.includes("bad key"), `status ${status} stderr holds no body`);
      } finally {
        await server.close();
        rmSync(keyDir, { recursive: true, force: true });
        rmSync(outDir, { recursive: true, force: true });
      }
    }
  });
});

test("C-e192e002 R8 unreadable answers and an unreachable origin refuse", async () => {
  const cases = [
    {
      label: "plain text",
      answer: { status: 200, type: "text/plain", text: "not events", headers: {} },
    },
    {
      label: "a broken JSON record",
      answer: { status: 200, type: "text/event-stream", text: "data: {\n\n", headers: {} },
    },
    {
      label: "an empty body",
      answer: { status: 200, type: "text/event-stream", text: "", headers: {} },
    },
  ] as const;

  await assert.doesNotReject(async () => {
    for (const item of cases) {
      const keyDir = tempDir();
      const outDir = tempDir();
      const server = await startServer(item.answer);
      try {
        const result = await recordOutcome(["anthropic_messages", "unreadable"], {
          RECORD_KEY_FILE: writeKey(keyDir, KEY),
          RECORD_ORIGIN: server.origin,
          RECORD_MODEL: "claude-sonnet-4-5",
          RECORD_OUT_DIR: outDir,
        });
        assert.deepEqual(
          result,
          { code: 1, stdout: "", stderr: "record: unreadable answer\n" },
          item.label,
        );
        assert.deepEqual(readdirSync(outDir), [], `${item.label} writes nothing`);
      } finally {
        await server.close();
        rmSync(keyDir, { recursive: true, force: true });
        rmSync(outDir, { recursive: true, force: true });
      }
    }

    const keyDir = tempDir();
    const outDir = tempDir();
    try {
      const result = await recordOutcome(["anthropic_messages", "closed"], {
        RECORD_KEY_FILE: writeKey(keyDir, KEY),
        RECORD_ORIGIN: await closedOrigin(),
        RECORD_MODEL: "claude-sonnet-4-5",
        RECORD_OUT_DIR: outDir,
      });
      assert.deepEqual(result, {
        code: 1,
        stdout: "",
        stderr: "record: unreachable\n",
      });
      assert.deepEqual(readdirSync(outDir), [], "a closed port writes nothing");
    } finally {
      rmSync(keyDir, { recursive: true, force: true });
      rmSync(outDir, { recursive: true, force: true });
    }
  });
});
