import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";

import { fakeLlmContract } from "./contract.ts";
import type { LlmShape } from "./index.ts";
import { startFakeLlm } from "./index.ts";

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

const KEY_A = "k-" + "a-" + "4f2c";
const BEARER_KB = "Bearer " + "k-" + "b-" + "91d7";

const ROW_NAMES = [
  "anthropic_messages buffered",
  "anthropic_messages stream",
  "openai_responses buffered",
  "openai_responses stream",
  "openai_chat buffered",
  "openai_chat stream",
  "ollama_chat buffered",
  "ollama_chat stream",
  "two credentials are refused",
  "a missing credential is refused",
  "a body that does not parse is refused",
  "a foreign Host is refused",
] as const;

function credential(shape: LlmShape): Record<string, string> {
  if (shape === "anthropic_messages") {
    return { "x-api-key": KEY_A, "anthropic-version": "2023-06-01" };
  }
  if (shape === "ollama_chat") {
    return {};
  }
  return { authorization: BEARER_KB };
}

async function contractRows(target: ContractTarget): Promise<ContractRow[]> {
  let rows: ContractRow[] | undefined;
  await assert.doesNotReject(async () => {
    rows = await fakeLlmContract(target);
  });
  assert.ok(rows !== undefined, "fakeLlmContract resolved with rows");
  return rows;
}

async function startFake(): Promise<ServerHandle> {
  let fake: Awaited<ReturnType<typeof startFakeLlm>> | undefined;
  await assert.doesNotReject(async () => {
    fake = await startFakeLlm({ fallback: { text: "pong" } });
  });
  const started = fake;
  assert.ok(started !== undefined, "fake llm started");
  return { origin: started.origin, close: () => started.close() };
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

async function startEmptyServer(): Promise<ServerHandle> {
  return listen(
    http.createServer((req, res) => {
      req.resume();
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      res.end("{}");
    }),
  );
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

function assertRowNames(rows: readonly ContractRow[]): void {
  assert.deepEqual(
    rows.map((row) => row.name),
    [...ROW_NAMES],
    "the twelve contract rows in order",
  );
}

test("C-71bc01e5 M1 the fake passes all twelve contract rows in order", async () => {
  assert.equal(typeof fakeLlmContract, "function");
  assert.equal(typeof startFakeLlm, "function");
  const fake = await startFake();
  try {
    const rows = await contractRows({ origin: fake.origin, credential });
    assertRowNames(rows);
    for (const row of rows) {
      assert.equal(row.ok, true, `M1 ${row.name} is ok`);
      assert.equal(typeof row.detail, "string", `M1 ${row.name} has a detail`);
    }
  } finally {
    await fake.close();
  }
});

test("C-71bc01e5 M2 a closed port produces unreachable rows", async () => {
  assert.equal(typeof fakeLlmContract, "function");
  const origin = await closedOrigin();
  const rows = await contractRows({ origin, credential });
  assertRowNames(rows);
  for (const row of rows) {
    assert.equal(row.ok, false, `M2 ${row.name} fails`);
    assert.match(row.detail, /^unreachable: /, `M2 ${row.name} has an unreachable detail`);
    assert.match(row.detail, /ECONNREFUSED/, `M2 ${row.name} names ECONNREFUSED`);
  }
});

test("C-71bc01e5 M3 an empty answer server fails all rows with details", async () => {
  assert.equal(typeof fakeLlmContract, "function");
  const mutant = await startEmptyServer();
  try {
    const rows = await contractRows({ origin: mutant.origin, credential });
    assertRowNames(rows);
    for (const row of rows) {
      assert.equal(row.ok, false, `M3 ${row.name} fails`);
      assert.ok(row.detail.length > 0, `M3 ${row.name} has a detail`);
    }
  } finally {
    await mutant.close();
  }
});

test("C-71bc01e5 M4 the usage dropping forwarder fails only the three streaming rows", async () => {
  assert.equal(typeof fakeLlmContract, "function");
  assert.equal(typeof startFakeLlm, "function");
  const fake = await startFake();
  const forwarder = await startForwarder(fake.origin);
  try {
    const rows = await contractRows({
      origin: forwarder.origin,
      host: "llm.fake.test",
      credential,
    });
    assertRowNames(rows);
    const failing = rows.filter((row) => !row.ok).map((row) => row.name);
    assert.deepEqual(
      failing,
      ["anthropic_messages stream", "openai_responses stream", "openai_chat stream"],
      "M4 only the three streaming usage rows fail",
    );
    for (const row of rows) {
      assert.equal(row.ok, !failing.includes(row.name), `M4 ${row.name} verdict`);
    }
  } finally {
    await forwarder.close();
    await fake.close();
  }
});
