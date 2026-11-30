import assert from "node:assert/strict";
import http2 from "node:http2";
import type { AddressInfo } from "node:net";
import { test } from "node:test";

import { startFakeEgress } from "./index.ts";
import { callVault, putCredential } from "./vault-client.ts";

const NAMES = [
  "x-mintkey-identity",
  "x-mintkey-token",
  "x-mintkey-service-identity",
  "x-mintkey-service-token",
] as const;

test("C-e6174b1e callVault sends both header pairs and putCredential still succeeds", async () => {
  const seen: Array<Record<string, string | undefined>> = [];
  const server = http2.createServer();
  server.on("stream", (stream, headers) => {
    const row: Record<string, string | undefined> = {};
    for (const name of NAMES) {
      const v = headers[name];
      row[name] = typeof v === "string" ? v : undefined;
    }
    seen.push(row);
    stream.respond({ ":status": 200, "content-type": "application/grpc" }, { waitForTrailers: true });
    stream.on("wantTrailers", () => {
      stream.sendTrailers({ "grpc-status": "0" });
    });
    stream.resume();
    stream.end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const fake = await startFakeEgress();
  try {
    await callVault(url, { identity: "svcid_ursitoare", token: "t-0123" }, Buffer.alloc(0));
    await callVault(url, null, Buffer.alloc(0));
    const put = await putCredential(fake.vaultUrl, fake.vaultAdmin, {
      tenantId: "4b8a2c1e-0000-8000-8000-000000000001",
      serviceId: "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e01",
      authScheme: 1,
      value: Buffer.from("kv-secret-7f3a"),
      headerName: "x-fake-tools-key",
      callerActorId: "carol",
      targetUrl: "http://tools.fake.test",
    });
    assert.deepEqual(seen[0], {
      "x-mintkey-identity": "svcid_ursitoare",
      "x-mintkey-token": "t-0123",
      "x-mintkey-service-identity": "svcid_ursitoare",
      "x-mintkey-service-token": "t-0123",
    });
    assert.deepEqual(seen[1], {
      "x-mintkey-identity": undefined,
      "x-mintkey-token": undefined,
      "x-mintkey-service-identity": undefined,
      "x-mintkey-service-token": undefined,
    });
    assert.equal(put.grpcStatus, 0);
    assert.equal(put.keyVersion, 1);
  } finally {
    await fake.close();
    server.close();
  }
});
