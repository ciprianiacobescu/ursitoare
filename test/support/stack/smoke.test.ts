import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { SECRET_FILES } from "../../../src/cli/init-secrets.ts";
import { startEchoUpstream, startFakeEgress } from "../fake-egress/index.ts";
import type { EgressContractTarget, FakeEgress } from "../fake-egress/index.ts";
import { proxySmoke, smokeTarget } from "./smoke.ts";

type Smoke = { ok: boolean; detail: string };

async function attempt<T>(fn: () => Promise<T> | T): Promise<T | { thrown: unknown }> {
  try {
    return await fn();
  } catch (thrown) {
    return { thrown };
  }
}

function targetOf(fake: FakeEgress, over: Partial<EgressContractTarget> = {}): EgressContractTarget {
  return {
    brokerUrl: fake.brokerUrl,
    proxyUrl: fake.proxyUrl,
    vaultUrl: fake.vaultUrl,
    brokerServiceToken: fake.brokerServiceToken,
    vaultAdmin: { identity: fake.vaultAdmin.identity, token: fake.vaultAdmin.token },
    vaultDenied: { identity: fake.vaultDenied.identity, token: fake.vaultDenied.token },
    tenantId: randomUUID(),
    echo: { serviceId: randomUUID(), targetUrl: "http://echo.fake.test" },
    ...over,
  };
}

function listen(server: http.Server): Promise<string> {
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve(`http://127.0.0.1:${typeof address === "object" && address !== null ? address.port : 0}`);
    });
  });
}

test("C-a3c06214 proxySmoke answers ok only when the echo saw the injected header", async (t) => {
  assert.equal(typeof proxySmoke, "function");
  const fake = await startFakeEgress();
  t.after(() => fake.close());
  const echo = await startEchoUpstream();
  t.after(() => echo.close());
  fake.addUpstream("echo.fake.test", echo.origin);

  const good = (await attempt(() => proxySmoke(targetOf(fake)))) as Smoke;
  assert.deepEqual(good, { ok: true, detail: "the echo saw the injected header" });
});

test("C-a3c06214 proxySmoke fails when the echo does not see the header", async (t) => {
  assert.equal(typeof proxySmoke, "function");
  const fake = await startFakeEgress();
  t.after(() => fake.close());
  const blind = http.createServer((req, res) => {
    req.resume();
    res.writeHead(200, { "content-type": "application/json" });
    res.end('{"headers":{}}');
  });
  const origin = await listen(blind);
  t.after(() => {
    blind.closeAllConnections();
    blind.close();
  });
  fake.addUpstream("echo.fake.test", origin);

  const answer = (await attempt(() => proxySmoke(targetOf(fake)))) as Smoke;
  assert.deepEqual(answer, { ok: false, detail: "the echo did not see the injected header" });
});

test("C-a3c06214 proxySmoke reports an unreachable vault and a denied identity", async (t) => {
  assert.equal(typeof proxySmoke, "function");
  const fake = await startFakeEgress();
  t.after(() => fake.close());
  const echo = await startEchoUpstream();
  t.after(() => echo.close());
  fake.addUpstream("echo.fake.test", echo.origin);

  const down = (await attempt(() => proxySmoke(targetOf(fake, { vaultUrl: "http://127.0.0.1:1" })))) as Smoke;
  assert.equal(down.ok, false);
  assert.ok(typeof down.detail === "string" && down.detail.startsWith("unreachable or failed"), String(down.detail));

  const denied = (await attempt(() => proxySmoke(targetOf(fake, { vaultAdmin: fake.vaultDenied })))) as Smoke;
  assert.deepEqual(denied, { ok: false, detail: "vault put answered grpc status 7" });
  for (const answer of [down, denied]) {
    for (const secret of [fake.brokerServiceToken, fake.vaultAdmin.token, fake.vaultDenied.token]) {
      assert.ok(!String(answer.detail).includes(secret));
    }
  }
});

test("C-a3c06214 smokeTarget builds the target from the secret files", async () => {
  assert.equal(typeof smokeTarget, "function");
  const dir = mkdtempSync(join(tmpdir(), "smoke-"));
  mkdirSync(join(dir, "secrets"));
  for (const spec of SECRET_FILES) writeFileSync(join(dir, "secrets", spec.name), `val-${spec.name}`, { mode: 0o600 });

  const target = (await attempt(() => smokeTarget(dir))) as EgressContractTarget;
  assert.equal(target.brokerUrl, "http://mintkey-broker:8083");
  assert.equal(target.proxyUrl, "http://mintkey-proxy:8086");
  assert.equal(target.vaultUrl, "http://mintkey-vault:8084");
  assert.equal(target.brokerServiceToken, "val-mk_issue_token");
  assert.deepEqual(target.vaultAdmin, { identity: "svcid_ursitoare", token: "val-mk_vault_writer_token" });
  assert.deepEqual(target.vaultDenied, { identity: "svcid_proxy", token: "val-mk_vault_proxy_token" });
  assert.equal(target.echo?.targetUrl, "https://echo.fake.test");
  assert.match(String(target.tenantId), /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
});
