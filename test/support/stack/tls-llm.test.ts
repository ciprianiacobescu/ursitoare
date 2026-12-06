// The certificate for FAKE_HOSTS verifies each of its four names (criterion C-335107e7).
import assert from "node:assert/strict";
import { X509Certificate } from "node:crypto";
import https from "node:https";
import type { AddressInfo } from "node:net";
import { test } from "node:test";

import { FAKE_HOSTS, createTestCa, issueServerCertificate } from "./tls.ts";

type Answer = { status: number } | { code: string };

const NOW = new Date("2026-11-25T10:00:00.000Z");
const NAMES = ["tools.fake.test", "mcp.fake.test", "echo.fake.test", "llm.fake.test"];

function get(port: number, options: https.RequestOptions): Promise<Answer> {
  return new Promise<Answer>((resolve) => {
    const request = https.request(
      { host: "127.0.0.1", port, path: "/", method: "GET", agent: false, ...options },
      (response) => {
        response.resume();
        response.on("end", () => resolve({ status: response.statusCode ?? 0 }));
      },
    );
    request.on("error", (error: NodeJS.ErrnoException) => resolve({ code: error.code ?? "error" }));
    request.end();
  });
}

test("C-335107e7 the certificate for FAKE_HOSTS verifies each of its four names", async (t) => {
  assert.deepEqual(FAKE_HOSTS, NAMES);
  const ca = createTestCa(NOW);
  const leaf = issueServerCertificate(ca, FAKE_HOSTS, NOW);
  const cert = new X509Certificate(leaf.certPem);
  for (const name of NAMES) {
    assert.equal(cert.checkHost(name), name);
  }
  assert.equal(cert.checkHost("llm.fake.test.evil"), undefined);
  assert.equal(cert.checkHost("other.fake.test"), undefined);

  const server = https.createServer({ cert: leaf.certPem, key: leaf.keyPem }, (_request, response) => {
    response.writeHead(200);
    response.end("ok");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  });
  const port = (server.address() as AddressInfo).port;

  assert.deepEqual(await get(port, { ca: ca.certPem, servername: "llm.fake.test" }), { status: 200 });
  assert.deepEqual(await get(port, { ca: ca.certPem, servername: "evil.fake.test" }), {
    code: "ERR_TLS_CERT_ALTNAME_INVALID",
  });
});
