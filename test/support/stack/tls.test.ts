// The test CA and leaf: chain, host names and a real TLS handshake (criterion C-12a1d6fa).
import assert from "node:assert/strict";
import { X509Certificate } from "node:crypto";
import https from "node:https";
import type { AddressInfo } from "node:net";
import { test } from "node:test";

import { FAKE_HOSTS, createTestCa, issueServerCertificate } from "./tls.ts";

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: unknown };

type Answer = { status: number } | { code: string };

const NOW = new Date("2026-11-25T10:00:00.000Z");

function attempt<T>(call: () => T): Attempt<T> {
  try {
    return { ok: true, value: call() };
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

test("C-12a1d6fa the test certificates verify", async (t) => {
  assert.equal(typeof createTestCa, "function");
  assert.equal(typeof issueServerCertificate, "function");

  const ca = valueOf(attempt(() => createTestCa(NOW)));
  const leaf = valueOf(attempt(() => issueServerCertificate(ca, FAKE_HOSTS, NOW)));

  const caCert = new X509Certificate(ca.certPem);
  const leafCert = new X509Certificate(leaf.certPem);

  assert.deepEqual(FAKE_HOSTS, [
    "tools.fake.test",
    "mcp.fake.test",
    "echo.fake.test",
    "llm.fake.test",
  ]);
  assert.equal(caCert.ca, true, "the CA certificate is a CA");
  assert.equal(leafCert.ca, false, "the leaf certificate is not a CA");
  assert.equal(leafCert.verify(caCert.publicKey), true, "the leaf is signed by the CA");
  assert.equal(caCert.subject.includes("Ursitoare e2e test CA"), true);
  assert.equal(leafCert.checkHost("echo.fake.test"), "echo.fake.test");
  assert.equal(leafCert.checkHost("other.fake.test"), undefined);
  assert.equal(
    leafCert.subjectAltName,
    "DNS:tools.fake.test, DNS:mcp.fake.test, DNS:echo.fake.test, DNS:llm.fake.test",
  );
  assert.equal(caCert.validFrom, "Nov 25 09:00:00 2026 GMT");
  assert.equal(caCert.validTo, "Nov 22 10:00:00 2036 GMT");
  assert.equal(leafCert.validFrom, "Nov 25 09:00:00 2026 GMT");
  assert.equal(leafCert.validTo, "Nov 22 10:00:00 2036 GMT");

  const server = https.createServer(
    { cert: leaf.certPem, key: leaf.keyPem },
    (_request, response) => {
      response.writeHead(200, { "content-type": "text/plain" });
      response.end("ok");
    },
  );
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  });
  const port = (server.address() as AddressInfo).port;

  const trusted = await get(port, { ca: ca.certPem, servername: "tools.fake.test" });
  assert.deepEqual(trusted, { status: 200 }, "a trusted connection answers 200");

  const untrusted = await get(port, { servername: "tools.fake.test" });
  assert.deepEqual(untrusted, { code: "UNABLE_TO_VERIFY_LEAF_SIGNATURE" });

  const wrongHost = await get(port, { ca: ca.certPem, servername: "evil.fake.test" });
  assert.deepEqual(wrongHost, { code: "ERR_TLS_CERT_ALTNAME_INVALID" });
});
