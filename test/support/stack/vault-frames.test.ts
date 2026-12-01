// The vault checks of the stack run send well-formed unary gRPC requests. A real gRPC server refuses a unary call whose
// body holds no length-prefixed message with status 13 before any handler or auth check runs, so a check that sends an
// empty body reads the transport's refusal, never the vault's.
import assert from "node:assert/strict";
import http2 from "node:http2";
import type { AddressInfo } from "node:net";
import { test } from "node:test";

import type { StackContractTarget } from "./contracts.ts";
import { floodCheck, listVersionsOutcome } from "./contracts.ts";

interface StrictVault {
  url: string;
  close(): Promise<void>;
}

function messages(body: Buffer): number | undefined {
  let count = 0;
  let at = 0;
  while (at < body.length) {
    if (body.length - at < 5 || body[at] !== 0) return undefined;
    const length = body.readUInt32BE(at + 1);
    if (body.length - at - 5 < length) return undefined;
    at += 5 + length;
    count += 1;
  }
  return count;
}

async function startStrictVault(): Promise<StrictVault> {
  const sessions = new Set<http2.ServerHttp2Session>();
  const server = http2.createServer();
  server.on("session", (session: http2.ServerHttp2Session) => {
    sessions.add(session);
    session.on("close", () => sessions.delete(session));
  });
  server.on("stream", (stream, headers) => {
    const chunks: Buffer[] = [];
    stream.on("data", (chunk: Buffer) => chunks.push(chunk));
    stream.on("end", () => {
      const path = typeof headers[":path"] === "string" ? headers[":path"] : "";
      let status: number;
      let body: Buffer = Buffer.alloc(0);
      if (messages(Buffer.concat(chunks)) !== 1) {
        status = 13;
      } else if (path.endsWith("/grpc.health.v1.Health/Check")) {
        status = 0;
        body = Buffer.from([0, 0, 0, 0, 2, 0x08, 1]);
      } else {
        // PutCredential with a wrong token and ListVersions with none: the vault refuses both as not permitted.
        status = 7;
      }
      stream.respond({ ":status": 200, "content-type": "application/grpc" }, { waitForTrailers: true });
      stream.on("wantTrailers", () => {
        stream.sendTrailers(
          status === 0 ? { "grpc-status": "0" } : { "grpc-status": String(status), "grpc-message": "strict" },
        );
      });
      stream.end(body);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    url,
    close: () =>
      new Promise<void>((resolve) => {
        for (const session of sessions) session.destroy();
        server.close(() => {
          resolve();
        });
      }),
  };
}

test("ListVersions without an identity reaches the vault's own refusal", { timeout: 30000 }, async (t) => {
  const vault = await startStrictVault();
  t.after(() => vault.close());
  const target = { egress: { vaultUrl: vault.url } } as unknown as StackContractTarget;
  assert.deepEqual(await listVersionsOutcome(target), { ok: true, detail: "grpc status 7" });
});

test("the flood check reads SERVING from a vault that decodes requests strictly", { timeout: 30000 }, async (t) => {
  const vault = await startStrictVault();
  t.after(() => vault.close());
  const outcome = await floodCheck(
    vault.url,
    { identity: "svcid_ursitoare", token: "right" },
    { calls: 10, concurrency: 2, healthWaitMs: 500 },
  );
  assert.deepEqual(outcome, { ok: true, detail: "serving after 10 wrong-token calls" });
});
