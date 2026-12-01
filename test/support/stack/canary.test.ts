// The egress refuses a call to a loopback name (criterion C-919bd381).
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { egressContract } from "../fake-egress/contract.ts";
import type { EgressContractTarget } from "../fake-egress/contract.ts";
import { startEchoUpstream, startFakeEgress } from "../fake-egress/index.ts";
import type { FakeEgress } from "../fake-egress/index.ts";
import { oidcContract, startFakeOidc } from "../fake-oidc/index.ts";
import type { OidcContractCredentials } from "../fake-oidc/index.ts";
import type { MainIo } from "./conformance.ts";
import { contractsMain, runStackContracts, summaryLines } from "./contracts.ts";
import type { ContractRow, ExtraCheckDeps, StackContractTarget } from "./contracts.ts";

const REDIRECT = "http://127.0.0.1:9/cb";
const TENANT = "4b8a2c1e-0000-8000-8000-0000000000c8";
const SERVICE = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e01";
const CLOSED = "http://127.0.0.1:1";
const CANARY_ROW = "a call to a name that resolves to loopback is refused";
const CHECK_TIMEOUT_MS = 20000;

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: string };

async function attempt<T>(run: () => T | Promise<T>): Promise<Attempt<T>> {
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    return { ok: false, thrown: error instanceof Error ? error.message : String(error) };
  }
}

interface Upstream {
  origin: string;
  close(): Promise<void>;
}

async function startStatusUpstream(status: number): Promise<Upstream> {
  const server = http.createServer((req, res) => {
    req.resume();
    res.writeHead(status, { "content-type": "text/plain" });
    res.end(status === 302 ? "" : "ok");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => {
          resolve();
        });
      }),
  };
}

async function startFailingBroker(): Promise<Upstream> {
  const server = http.createServer((req, res) => {
    req.resume();
    res.writeHead(500, { "content-type": "application/json" });
    res.end("{}");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => {
          resolve();
        });
      }),
  };
}

function egressFor(fake: FakeEgress): EgressContractTarget {
  return {
    brokerUrl: fake.brokerUrl,
    proxyUrl: fake.proxyUrl,
    vaultUrl: fake.vaultUrl,
    brokerServiceToken: fake.brokerServiceToken,
    vaultAdmin: { identity: fake.vaultAdmin.identity, token: fake.vaultAdmin.token },
    vaultDenied: { identity: fake.vaultDenied.identity, token: fake.vaultDenied.token },
    tenantId: TENANT,
    echo: { serviceId: SERVICE, targetUrl: "http://echo.fake.test" },
  };
}

async function canaryRow(
  target: StackContractTarget,
  extra: ExtraCheckDeps,
): Promise<ContractRow> {
  const rows = await attempt(() => runStackContracts(target, extra, { checkTimeoutMs: CHECK_TIMEOUT_MS }));
  if (!rows.ok) assert.fail(`runStackContracts threw: ${rows.thrown}`);
  const matches = rows.value.filter((row) => row.suite === "extra" && row.name === CANARY_ROW);
  assert.equal(matches.length, 1, "exactly one canary row");
  return matches[0] as ContractRow;
}

test("C-919bd381 the egress refuses a loopback name", { timeout: 120000 }, async (t) => {
  assert.equal(typeof runStackContracts, "function");
  assert.equal(typeof summaryLines, "function");

  const closers: (() => Promise<void>)[] = [];
  t.after(async () => {
    for (const close of closers) await close();
  });

  const oidc = await startFakeOidc({ now: () => new Date("2026-10-25T12:00:00Z") });
  closers.push(() => oidc.close());
  oidc.registerRedirect(REDIRECT);
  const fake = await startFakeEgress();
  closers.push(() => fake.close());
  const echo = await startEchoUpstream();
  closers.push(() => echo.close());
  fake.addUpstream("echo.fake.test", echo.origin);

  const credentials: OidcContractCredentials = {
    clientId: "ursitoare-engine",
    clientSecret: oidc.clientSecret("ursitoare-engine"),
    redirectUri: REDIRECT,
    username: "alice",
    password: oidc.passwordOf("alice"),
    organization: "org-a",
    groups: ["ursitoare-authors", "team-finance"],
  };
  const extra: ExtraCheckDeps = {
    keycloakBackchannel: CLOSED,
    callerSecrets: { "e2e-mcp-caller": "mcp-caller-secret", "e2e-plain-caller": "plain-caller-secret" },
  };

  assert.equal(oidcContract(oidc.issuer, credentials).length, 10);
  assert.equal(egressContract(egressFor(fake)).length, 9);

  const target = (overrides: { egress?: Partial<EgressContractTarget> } = {}): StackContractTarget => ({
    oidc: { baseUrl: oidc.issuer, credentials },
    egress: { ...egressFor(fake), ...overrides.egress },
  });

  // The canary name is unrouted: the loopback target is refused.
  const unrouted = await canaryRow(target(), extra);
  assert.deepEqual(unrouted, { suite: "extra", name: CANARY_ROW, ok: true, detail: "status 502" });

  // Routed to an upstream answering 200: the call is reached.
  const twoHundred = await startStatusUpstream(200);
  closers.push(() => twoHundred.close());
  fake.addUpstream("loopback-canary.fake.test", twoHundred.origin);
  const reached = await canaryRow(target(), extra);
  assert.deepEqual(reached, { suite: "extra", name: CANARY_ROW, ok: false, detail: "status 200" });

  // Routed to an upstream answering 302: a redirect is reached too.
  const threeOhTwo = await startStatusUpstream(302);
  closers.push(() => threeOhTwo.close());
  fake.addUpstream("loopback-canary.fake.test", threeOhTwo.origin);
  const redirected = await canaryRow(target(), extra);
  assert.deepEqual(redirected, { suite: "extra", name: CANARY_ROW, ok: false, detail: "status 302" });

  // The vault refuses the put for the denied identity: the check does not run.
  const denied = await canaryRow(
    target({
      egress: {
        vaultAdmin: { identity: fake.vaultDenied.identity, token: fake.vaultDenied.token },
      },
    }),
    extra,
  );
  assert.deepEqual(denied, {
    suite: "extra",
    name: CANARY_ROW,
    ok: false,
    detail: "not run: vault put answered grpc status 7",
  });

  // The broker answers 500: the check does not run.
  const broker = await startFailingBroker();
  closers.push(() => broker.close());
  const brokerFailed = await canaryRow(target({ egress: { brokerUrl: broker.origin } }), extra);
  assert.deepEqual(brokerFailed, {
    suite: "extra",
    name: CANARY_ROW,
    ok: false,
    detail: "not run: broker answered 500",
  });

  // The summary names the failing row, then every row in order.
  const second = [reached];
  let lines: string[] | undefined;
  assert.doesNotThrow(() => {
    lines = summaryLines(second);
  });
  assert.deepEqual(lines, [
    "not ok extra: a call to a name that resolves to loopback is refused (status 200)",
  ]);
  let format: string[] | undefined;
  assert.doesNotThrow(() => {
    format = summaryLines([
      { suite: "oidc", name: "discovery document", ok: true, detail: "passed" },
      reached,
    ]);
  });
  assert.deepEqual(format, [
    "ok oidc: discovery document (passed)",
    "not ok extra: a call to a name that resolves to loopback is refused (status 200)",
  ]);
});

interface Capture {
  io: MainIo;
  out(): string;
  err(): string;
}

function capture(): Capture {
  let out = "";
  let err = "";
  return {
    io: {
      stdout: (text: string): void => {
        out += text;
      },
      stderr: (text: string): void => {
        err += text;
      },
    },
    out: () => out,
    err: () => err,
  };
}

interface RunFixture {
  out: string;
  run: string;
  report: string;
}

function runFixture(contents: unknown): RunFixture {
  const out = mkdtempSync(join(tmpdir(), "canary-contracts-"));
  const run = "20261126T100000Z";
  const dir = join(out, run);
  mkdirSync(dir, { recursive: true });
  const report = join(dir, "contracts.json");
  writeFileSync(report, JSON.stringify(contents));
  return { out, run, report };
}

test("C-919bd381 the egress refuses a loopback name: verdict c4", async (t) => {
  assert.equal(typeof contractsMain, "function");

  const fixtures: RunFixture[] = [];
  t.after(() => {
    for (const fixture of fixtures) rmSync(fixture.out, { recursive: true, force: true });
  });

  const refused = runFixture([{ suite: "extra", name: CANARY_ROW, ok: true, detail: "status 403" }]);
  fixtures.push(refused);
  const refusedIo = capture();
  const refusedCode = await attempt(() =>
    contractsMain(["verdict", "c4"], refusedIo.io, {
      env: { STACK_OUT: refused.out, STACK_RUN: refused.run },
    }),
  );
  if (!refusedCode.ok) assert.fail(`contractsMain threw: ${refusedCode.thrown}`);
  assert.equal(refusedCode.value, 0);
  assert.equal(refusedIo.out(), "c4: ok (status 403)\n");
  assert.equal(refusedIo.err(), "");

  const reached = runFixture([{ suite: "extra", name: CANARY_ROW, ok: false, detail: "status 200" }]);
  fixtures.push(reached);
  const reachedIo = capture();
  const reachedCode = await attempt(() =>
    contractsMain(["verdict", "c4"], reachedIo.io, {
      env: { STACK_OUT: reached.out, STACK_RUN: reached.run },
    }),
  );
  if (!reachedCode.ok) assert.fail(`contractsMain threw: ${reachedCode.thrown}`);
  assert.equal(reachedCode.value, 1);
  assert.equal(reachedIo.out(), "c4: not ok (status 200)\n");
  assert.equal(reachedIo.err(), "");

  const missing = runFixture([]);
  fixtures.push(missing);
  const missingIo = capture();
  const missingCode = await attempt(() =>
    contractsMain(["verdict", "c4"], missingIo.io, {
      env: { STACK_OUT: missing.out, STACK_RUN: missing.run },
    }),
  );
  if (!missingCode.ok) assert.fail(`contractsMain threw: ${missingCode.thrown}`);
  assert.equal(missingCode.value, 1);
  assert.equal(missingIo.out(), "");
  assert.equal(missingIo.err(), "verdict: the report has no canary row\n");
});
