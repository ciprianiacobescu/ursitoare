// The fakes behind one TLS front (criterion C-82c6f077).
import assert from "node:assert/strict";
import http from "node:http";
import https from "node:https";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { test } from "node:test";

import { createTestCa, FAKE_HOSTS, issueServerCertificate } from "./tls.ts";
import { fakeRoute, startStackFakes } from "./fakes-main.ts";

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: unknown };

function attempt<T>(call: () => T): Attempt<T> {
  try {
    return { ok: true, value: call() };
  } catch (error) {
    return { ok: false, thrown: error };
  }
}

async function attemptAsync<T>(call: () => Promise<T>): Promise<Attempt<T>> {
  try {
    return { ok: true, value: await call() };
  } catch (error) {
    return { ok: false, thrown: error };
  }
}

function valueOf<T>(result: Attempt<T>): T {
  if (!result.ok) {
    assert.fail(`the call threw: ${String(result.thrown)}`);
  }
  return result.value;
}

async function valueOfAsync<T>(result: Promise<Attempt<T>>): Promise<T> {
  const r = await result;
  if (!r.ok) {
    assert.fail(`the call threw: ${String(r.thrown)}`);
  }
  return r.value;
}

const NOW = new Date("2026-11-25T10:00:00.000Z");

function closedPort(): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    const server = http.createServer();
    server.listen(0, "127.0.0.1", () => {
      const port = (server.address() as AddressInfo).port;
      server.close(() => resolve(port));
    });
    server.on("error", reject);
  });
}

function httpsJson(
  port: number,
  options: https.RequestOptions,
  body?: string,
): Promise<{ status: number; json: unknown; text: string }> {
  return new Promise((resolve, reject) => {
    const req = https.request(
      { host: "127.0.0.1", port, agent: false, ...options },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          let json: unknown;
          try {
            json = JSON.parse(text);
          } catch {
            json = null;
          }
          resolve({ status: res.statusCode ?? 0, json, text });
        });
      },
    );
    req.on("error", reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

function httpsStream(
  port: number,
  options: https.RequestOptions,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const req = https.request(
      { host: "127.0.0.1", port, agent: false, ...options },
      (res) => {
        const chunks: string[] = [];
        res.on("data", (c: Buffer) => chunks.push(c.toString("utf8")));
        res.on("end", () => resolve(chunks.join("")));
        res.on("error", reject);
      },
    );
    req.on("error", reject);
    req.end();
  });
}

test("C-82c6f077 the fakes sit behind one TLS front", async (t) => {
  assert.equal(typeof fakeRoute, "function");
  assert.equal(typeof startStackFakes, "function");
  assert.equal(existsSync("test/support/stack/fakes-main.ts"), true);

  // fakeRoute table
  assert.equal(valueOf(attempt(() => fakeRoute("tools.fake.test"))), "tools");
  assert.equal(valueOf(attempt(() => fakeRoute("MCP.fake.test:443"))), "mcp");
  assert.equal(valueOf(attempt(() => fakeRoute("echo.fake.test:8443"))), "echo");
  assert.equal(valueOf(attempt(() => fakeRoute("tools.fake.test.evil"))), null);
  assert.equal(valueOf(attempt(() => fakeRoute("fake.test"))), null);
  assert.equal(valueOf(attempt(() => fakeRoute("127.0.0.1:443"))), null);
  assert.equal(valueOf(attempt(() => fakeRoute("tools.fake.test:abc"))), null);
  assert.equal(valueOf(attempt(() => fakeRoute(""))), null);
  assert.equal(valueOf(attempt(() => fakeRoute(undefined))), null);

  // prepare cert files
  const ca = valueOf(attempt(() => createTestCa(NOW)));
  const leaf = valueOf(attempt(() => issueServerCertificate(ca, FAKE_HOSTS, NOW)));
  const dir = mkdtempSync(join(tmpdir(), "stack-fakes-"));
  const certFile = join(dir, "cert.pem");
  const keyFile = join(dir, "key.pem");
  writeFileSync(certFile, leaf.certPem, { mode: 0o600 });
  writeFileSync(keyFile, leaf.keyPem, { mode: 0o600 });

  // F1
  {
    const fakes = await valueOfAsync(attemptAsync(() => startStackFakes({ certFile, keyFile, port: 0 })));
    t.after(async () => {
      await fakes.close();
    });
    const r = await httpsJson(fakes.port, {
      method: "GET",
      path: "/x?q=1",
      servername: "echo.fake.test",
      headers: { host: "mintkey-proxy:8086" },
      ca: ca.certPem,
      rejectUnauthorized: true,
    });
    assert.equal(r.status, 200);
    const j = r.json as { path: string; query: string; headers: { host: string } };
    assert.equal(j.path, "/x");
    assert.equal(j.query, "q=1");
    assert.equal(j.headers.host, "echo.fake.test");
  }

  // F2
  {
    const fakes = await valueOfAsync(attemptAsync(() => startStackFakes({ certFile, keyFile, port: 0 })));
    t.after(async () => {
      await fakes.close();
    });
    const r = await httpsJson(fakes.port, {
      method: "GET",
      path: "/health",
      servername: "echo.fake.test",
      headers: { host: "tools.fake.test" },
      ca: ca.certPem,
      rejectUnauthorized: true,
    });
    assert.equal(r.status, 404);
    assert.deepEqual(r.json, { error: "not_found" });
  }

  // F3
  {
    const fakes = await valueOfAsync(attemptAsync(() => startStackFakes({ certFile, keyFile, port: 0 })));
    t.after(async () => {
      await fakes.close();
    });
    const r = await httpsJson(fakes.port, {
      method: "GET",
      path: "/",
      servername: "other.example",
      headers: { host: "other.test" },
      ca: ca.certPem,
      rejectUnauthorized: false,
    });
    assert.equal(r.status, 421);
    assert.deepEqual(r.json, { error: "misdirected_request" });
  }

  // F4
  {
    const fakes = await valueOfAsync(attemptAsync(() => startStackFakes({ certFile, keyFile, port: 0 })));
    t.after(async () => {
      await fakes.close();
    });
    const r = await httpsJson(fakes.port, {
      method: "POST",
      path: "/x",
      servername: "echo.fake.test",
      headers: { host: "echo.fake.test", "content-type": "text/plain", "content-length": "3" },
      ca: ca.certPem,
      rejectUnauthorized: true,
    }, "abc");
    assert.equal(r.status, 200);
    const j = r.json as { bodySha256: string };
    assert.equal(j.bodySha256, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  }

  // F5
  {
    const upstreamServer = http.createServer((req, res) => {
      res.writeHead(200, { "content-type": "text/plain" });
      res.write("one");
      setTimeout(() => {
        res.end("two");
      }, 50);
    });
    await new Promise<void>((resolve) => upstreamServer.listen(0, "127.0.0.1", resolve));
    const upstreamPort = (upstreamServer.address() as AddressInfo).port;
    const upstreamOrigin = `http://127.0.0.1:${upstreamPort}`;

    const fakes = await valueOfAsync(
      attemptAsync(() => startStackFakes({ certFile, keyFile, port: 0, upstreams: { echo: upstreamOrigin } })),
    );
    t.after(async () => {
      await fakes.close();
      await new Promise<void>((resolve) => upstreamServer.close(() => resolve()));
    });

    const text = await httpsStream(fakes.port, {
      method: "GET",
      path: "/",
      servername: "echo.fake.test",
      headers: { host: "echo.fake.test" },
      ca: ca.certPem,
      rejectUnauthorized: true,
    });
    assert.ok(text.indexOf("one") < text.indexOf("two"), "one before two");
    upstreamServer.close();
  }

  // F6
  {
    const cp = await closedPort();
    const fakes = await valueOfAsync(
      attemptAsync(() => startStackFakes({ certFile, keyFile, port: 0, upstreams: { echo: `http://127.0.0.1:${cp}` } })),
    );
    t.after(async () => {
      await fakes.close();
    });
    const r = await httpsJson(fakes.port, {
      method: "GET",
      path: "/",
      servername: "echo.fake.test",
      headers: { host: "echo.fake.test" },
      ca: ca.certPem,
      rejectUnauthorized: true,
    });
    assert.equal(r.status, 502);
    assert.deepEqual(r.json, { error: "bad_gateway" });
  }

  // close() refuses connection
  {
    const fakes = await valueOfAsync(attemptAsync(() => startStackFakes({ certFile, keyFile, port: 0 })));
    const port = fakes.port;
    await fakes.close();
    await assert.rejects(
      async () => {
        await httpsJson(port, {
          method: "GET",
          path: "/",
          servername: "echo.fake.test",
          headers: { host: "echo.fake.test" },
          ca: ca.certPem,
          rejectUnauthorized: true,
        });
      },
      /ECONNREFUSED|socket hang up|closed/,
    );
  }
});
