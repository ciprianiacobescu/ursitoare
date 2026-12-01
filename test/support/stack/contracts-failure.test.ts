// A failing check never throws (criterion C-1a1ac1b7).
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";

import { egressContract } from "../fake-egress/contract.ts";
import type { EgressContractTarget } from "../fake-egress/contract.ts";
import { startFakeEgress } from "../fake-egress/index.ts";
import { oidcContract, startFakeOidc } from "../fake-oidc/index.ts";
import type { OidcContractCredentials } from "../fake-oidc/index.ts";
import { redactDetail, runStackContracts } from "./contracts.ts";
import type { ContractRow, StackContractTarget } from "./contracts.ts";

const REDIRECT = "http://127.0.0.1:9/cb";
const TENANT = "4b8a2c1e-0000-8000-8000-0000000000c8";
const SERVICE = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e01";
const BROKER_TOKEN = ["SVC", "TOKEN", "1f2e3d4c5b6a"].join("-");
const CHECK_TIMEOUT_MS = 150;
const WAIT_MS = 10000;

const EXTRA_NAMES: readonly string[] = [
  "vault ListVersions without an identity is refused",
  "a pre-registered MCP client gets the ursitoare-mcp audience",
  "a client without it gets no such audience",
  "anonymous dynamic registration is refused",
  "a call to a name that resolves to loopback is refused",
];

const EGRESS_OK_NAMES: readonly string[] = [
  "vault put with the admin identity returns a key version",
  "vault put with a denied identity is refused",
  "proxy refuses a request without a bearer",
];

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: string };

async function attempt<T>(run: () => T | Promise<T>): Promise<Attempt<T>> {
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    return { ok: false, thrown: error instanceof Error ? error.message : String(error) };
  }
}

function scrub(text: string, secrets: readonly string[]): string {
  let returned: string | undefined;
  assert.doesNotThrow(() => {
    returned = redactDetail(text, secrets);
  });
  if (returned === undefined) throw new Error("redactDetail returned no text");
  return returned;
}

function listen(server: http.Server): Promise<string> {
  return new Promise<string>((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
    });
  });
}

async function startSilentServer(): Promise<{ origin: string; close(): Promise<void> }> {
  const server = http.createServer(() => {
    // A request that never answers makes every OIDC check reach the timeout.
  });
  const origin = await listen(server);
  return {
    origin,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => {
          resolve();
        });
      }),
  };
}

async function startFailingBroker(): Promise<{ origin: string; close(): Promise<void> }> {
  const server = http.createServer((req, res) => {
    req.resume();
    const header = req.headers["x-mintkey-service-token"];
    const seen = typeof header === "string" ? header : BROKER_TOKEN;
    res.writeHead(500, { "content-type": "application/json" });
    res.end(JSON.stringify({ seen }));
  });
  const origin = await listen(server);
  return {
    origin,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => {
          resolve();
        });
      }),
  };
}

test("C-1a1ac1b7 a failing check never throws", { timeout: 50000 }, async (t) => {
  assert.equal(typeof runStackContracts, "function");
  assert.equal(typeof redactDetail, "function");

  const closers: (() => Promise<void>)[] = [];
  t.after(async () => {
    for (const close of closers) await close();
  });

  const oidc = await startFakeOidc({ now: () => new Date("2026-10-25T12:00:00Z") });
  closers.push(() => oidc.close());
  const fake = await startFakeEgress();
  closers.push(() => fake.close());
  const silent = await startSilentServer();
  closers.push(() => silent.close());
  const broker = await startFailingBroker();
  closers.push(() => broker.close());

  const credentials: OidcContractCredentials = {
    clientId: "ursitoare-engine",
    clientSecret: oidc.clientSecret("ursitoare-engine"),
    redirectUri: REDIRECT,
    username: "alice",
    password: oidc.passwordOf("alice"),
    organization: "org-a",
    groups: ["ursitoare-authors", "team-finance"],
  };
  const egress: EgressContractTarget = {
    brokerUrl: broker.origin,
    proxyUrl: fake.proxyUrl,
    vaultUrl: fake.vaultUrl,
    brokerServiceToken: BROKER_TOKEN,
    vaultAdmin: { identity: fake.vaultAdmin.identity, token: fake.vaultAdmin.token },
    vaultDenied: { identity: fake.vaultDenied.identity, token: fake.vaultDenied.token },
    tenantId: TENANT,
    echo: { serviceId: SERVICE, targetUrl: "http://echo.fake.test" },
  };
  const target: StackContractTarget = { oidc: { baseUrl: silent.origin, credentials }, egress };
  const extra = {
    keycloakBackchannel: "http://127.0.0.1:1",
    callerSecrets: { "e2e-mcp-caller": ["MCP", "SECRET"].join(""), "e2e-plain-caller": ["PLAIN", "SECRET"].join("") },
  } as const;

  const oidcNames = oidcContract(target.oidc.baseUrl, target.oidc.credentials).map((check) => check.name);
  const egressNames = egressContract(target.egress).map((check) => check.name);
  assert.equal(oidcNames.length, 10);
  assert.equal(egressNames.length, 9);

  let timer: ReturnType<typeof setTimeout> | undefined;
  const bound = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`runStackContracts did not settle within ${WAIT_MS} ms`));
    }, WAIT_MS);
  });
  const outcome = await attempt(() =>
    Promise.race([
      runStackContracts(target, extra, { checkTimeoutMs: CHECK_TIMEOUT_MS }),
      bound,
    ]),
  );
  if (timer !== undefined) clearTimeout(timer);
  if (!outcome.ok) assert.fail(`runStackContracts threw: ${outcome.thrown}`);
  const rows: ContractRow[] = outcome.value;

  assert.equal(rows.length, 24);
  assert.deepEqual(
    rows.map((row) => row.name),
    [...oidcNames, ...egressNames, ...EXTRA_NAMES],
  );

  // The silent OIDC server makes every one of the ten checks time out.
  for (const row of rows.slice(0, 10)) {
    assert.equal(row.suite, "oidc");
    assert.equal(row.ok, false);
    assert.equal(row.detail, "timed out after 150 ms");
  }

  // The nine egress rows: three resolve, six reach the broker and fail.
  const egressRows = rows.slice(10, 19);
  assert.equal(egressRows.length, 9);
  assert.equal(egressRows.filter((row) => row.ok).length, 3);
  for (const row of egressRows) {
    if (EGRESS_OK_NAMES.includes(row.name)) {
      assert.equal(row.ok, true);
      assert.equal(row.detail, "passed");
      continue;
    }
    assert.equal(row.ok, false);
    assert.ok(
      row.detail.includes('{"seen":"[redacted]"}'),
      `${row.name}: the broker answer is not scrubbed (${row.detail})`,
    );
  }

  const extraRows = rows.slice(19);
  assert.deepEqual(
    extraRows.map((row) => row.name),
    EXTRA_NAMES,
  );
  assert.deepEqual(
    extraRows.map((row) => row.ok),
    [true, false, false, false, false],
  );
  assert.equal(extraRows[0]?.detail, "grpc status 16");
  assert.equal(extraRows[1]?.detail, "fetch failed");
  assert.equal(extraRows[2]?.detail, "fetch failed");
  assert.equal(extraRows[3]?.detail, "fetch failed");
  assert.equal(extraRows[4]?.detail, "not run: broker answered 500");

  for (const row of rows) {
    assert.ok(!row.detail.includes(BROKER_TOKEN), `${row.name}: the detail holds the broker token`);
    assert.ok(!row.detail.includes(credentials.clientSecret), `${row.name}: the detail holds a secret`);
    assert.ok(!row.detail.includes(credentials.password), `${row.name}: the detail holds a password`);
  }

  // Every detail passes redactDetail: secrets, JWTs and Bearer credentials.
  const jwt = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${Buffer.from('{"a":1}').toString("base64url")}.sig`;
  assert.equal(
    scrub(`x Bearer abc.def ${jwt} tok-123 and\nmore tok-123`, ["tok-123"]),
    "x Bearer [redacted] [redacted] [redacted] and more [redacted]",
  );
  assert.equal(scrub("a".repeat(300), []), "a".repeat(200));
  assert.equal(scrub("plain", [""]), "plain");
  assert.equal(scrub("abcdef", ["abc", "abcdef"]), "[redacted]");

  const seven = [
    ["OIDC", "SECRET-1"].join("-"),
    ["pw", "carol"].join("-"),
    ["ISSUE", "TOKEN-1"].join("-"),
    ["WRITER", "TOKEN-1"].join("-"),
    ["PROXY", "TOKEN-1"].join("-"),
    ["MC", "1"].join("-"),
    ["PC", "1"].join("-"),
  ];
  assert.equal(scrub(seven.join(" "), seven), Array<string>(7).fill("[redacted]").join(" "));
});
