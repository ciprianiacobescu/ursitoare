// llm.fake.test behind the TLS front (criterion C-262ca3fb).
import assert from "node:assert/strict";
import type { IncomingHttpHeaders } from "node:http";
import https from "node:https";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { createTestCa, FAKE_HOSTS, issueServerCertificate } from "./tls.ts";
import { fakeRoute, startStackFakes } from "./fakes-main.ts";

const NOW = new Date("2026-11-25T10:00:00.000Z");

const DELTAS: readonly string[] = ["fake ", "repl", "y fr", "om t", "he s", "tack"];

interface Arrival {
  readonly at: number;
  readonly text: string;
}

interface Reply {
  readonly status: number;
  readonly headers: IncomingHttpHeaders;
  readonly body: string;
  readonly arrivals: Arrival[];
}

function certFiles(): { certFile: string; keyFile: string; caPem: string } {
  const ca = createTestCa(NOW);
  const leaf = issueServerCertificate(ca, FAKE_HOSTS, NOW);
  const dir = mkdtempSync(join(tmpdir(), "stack-fakes-llm-"));
  const certFile = join(dir, "cert.pem");
  const keyFile = join(dir, "key.pem");
  writeFileSync(certFile, leaf.certPem, { mode: 0o600 });
  writeFileSync(keyFile, leaf.keyPem, { mode: 0o600 });
  return { certFile, keyFile, caPem: ca.certPem };
}

function ping(port: number, caPem: string, host: string): Promise<Reply> {
  const body = JSON.stringify({
    model: "m",
    max_tokens: 8,
    stream: true,
    messages: [{ role: "user", content: "ping" }],
  });
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        host: "127.0.0.1",
        port,
        method: "POST",
        path: "/v1/messages",
        agent: false,
        servername: "llm.fake.test",
        ca: caPem,
        rejectUnauthorized: true,
        headers: {
          host,
          "content-type": "application/json",
          "x-api-key": "k",
          "anthropic-version": "2023-06-01",
          "x-ursitoare-call": "front:1",
        },
      },
      (res) => {
        const arrivals: Arrival[] = [];
        const pieces: string[] = [];
        let buffer = "";
        res.setEncoding("utf8");
        res.on("data", (chunk: string) => {
          pieces.push(chunk);
          buffer += chunk;
          let index = buffer.indexOf("\n\n");
          while (index !== -1) {
            arrivals.push({ at: Date.now(), text: buffer.slice(0, index) });
            buffer = buffer.slice(index + 2);
            index = buffer.indexOf("\n\n");
          }
        });
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: pieces.join(""),
            arrivals,
          });
        });
        res.on("error", reject);
      },
    );
    req.on("error", reject);
    req.end(body);
  });
}

function deltaOf(block: string): string | null {
  if (!block.includes("content_block_delta")) {
    return null;
  }
  const data = block.split("\n").find((line) => line.startsWith("data:"));
  if (data === undefined) {
    return null;
  }
  const parsed = JSON.parse(data.slice(5).trim()) as { delta?: { text?: string } };
  return parsed.delta?.text ?? null;
}

function assertStream(reply: Reply): void {
  assert.equal(reply.status, 200);
  assert.equal(reply.arrivals.length, 12);
  const deltas = reply.arrivals.filter((a) => deltaOf(a.text) !== null);
  assert.deepEqual(
    deltas.map((a) => deltaOf(a.text)),
    DELTAS,
  );
}

test("C-262ca3fb fakeRoute answers llm for llm.fake.test", () => {
  assert.equal(fakeRoute("llm.fake.test"), "llm");
  assert.equal(fakeRoute("LLM.fake.test:443"), "llm");
  assert.equal(fakeRoute("llm.fake.test.evil"), null);
});

test("C-262ca3fb F7 the stream arrives as written by Host llm.fake.test", async (t) => {
  const { certFile, keyFile, caPem } = certFiles();
  const fakes = await startStackFakes({ certFile, keyFile, port: 0 });
  t.after(async () => {
    await fakes.close();
  });
  const reply = await ping(fakes.port, caPem, "llm.fake.test");
  assertStream(reply);
  assert.equal(reply.headers["content-type"], "text/event-stream");
  assert.equal(reply.headers["x-fake-llm-auth"], "x-api-key");
  assert.equal(reply.headers["x-fake-llm-call"], "front:1");
  const deltas = reply.arrivals.filter((a) => deltaOf(a.text) !== null);
  const first = deltas[0] as Arrival;
  const last = deltas[deltas.length - 1] as Arrival;
  assert.ok(last.at - first.at >= 625, "first to last delta spans at least 625 ms");
});

test("C-262ca3fb F8 the server name routes when the Host header does not", async (t) => {
  const { certFile, keyFile, caPem } = certFiles();
  const fakes = await startStackFakes({ certFile, keyFile, port: 0 });
  t.after(async () => {
    await fakes.close();
  });
  const reply = await ping(fakes.port, caPem, "127.0.0.1");
  assertStream(reply);
});

test("C-262ca3fb F9 a dead llm upstream answers bad_gateway", async (t) => {
  const { certFile, keyFile, caPem } = certFiles();
  const fakes = await startStackFakes({
    certFile,
    keyFile,
    port: 0,
    upstreams: { llm: "http://127.0.0.1:1" } as unknown as { echo?: string },
  });
  t.after(async () => {
    await fakes.close();
  });
  const reply = await ping(fakes.port, caPem, "llm.fake.test");
  assert.equal(reply.status, 502);
  assert.deepEqual(JSON.parse(reply.body), { error: "bad_gateway" });
});
