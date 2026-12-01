// Restarts, OOM kills and the wrong-token flood (criterion C-b208781f).
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import http2 from "node:http2";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { STACK_LIMITS, STACK_SERVICES } from "../../deploy/compose.ts";
import type { ContainerSnapshot, MainIo } from "./conformance.ts";
import { restartProblems } from "./conformance.ts";
import type { ContractRow, ExtraCheckDeps, StackContractTarget } from "./contracts.ts";
import { contractsMain, floodCheck, runStackContracts, stackContractTarget } from "./contracts.ts";
import type { OverlayUser } from "./project.ts";
import { OVERLAY_USERS } from "./project.ts";

const MIB = 1048576;
const CLOSED = "http://127.0.0.1:1";
const TENANT = "4b8a2c1e-0000-8000-8000-0000000000c8";
const SERVICE = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e01";
const FLOOD_ROW = "the vault serves after a wrong-token flood";
const CANARY_ROW = "a call to a name that resolves to loopback is refused";
const RUN_ID = "20261126T100000Z";

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: string };

async function attempt<T>(run: () => T | Promise<T>): Promise<Attempt<T>> {
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    return { ok: false, thrown: error instanceof Error ? error.message : String(error) };
  }
}

function limitBytes(text: string): number {
  const match = /^(\d+)m$/.exec(text);
  if (match === null) throw new Error(`bad limit ${text}`);
  return Number(match[1]) * MIB;
}

function cleanSnapshot(): ContainerSnapshot[] {
  return STACK_SERVICES.map((service) => ({
    service,
    running: true,
    memoryBytes: limitBytes(STACK_LIMITS[service] ?? ""),
    oomKilled: false,
    restartCount: 0,
    env: {},
  }));
}

function changed(
  changes: Readonly<Record<string, { restartCount?: number; oomKilled?: boolean }>>,
): ContainerSnapshot[] {
  return cleanSnapshot().map((record) => {
    const change = changes[record.service];
    return change === undefined ? record : { ...record, ...change };
  });
}

function restartRows(
  before: readonly ContainerSnapshot[],
  after: readonly ContainerSnapshot[],
  exclude: readonly string[],
): string[] {
  let problems: string[] | undefined;
  assert.doesNotThrow(() => {
    problems = restartProblems(before, after, { exclude });
  });
  if (problems === undefined) assert.fail("restartProblems returned no problems");
  return problems;
}

test("C-b208781f restarts, OOM kills and the flood: the restart rows", () => {
  assert.equal(typeof restartProblems, "function");

  const clean = cleanSnapshot();
  assert.deepEqual(restartRows(clean, cleanSnapshot(), ["ursitoare"]), []);

  const twoAndThree = changed({
    "mintkey-proxy": { restartCount: 2 },
    ursitoare: { restartCount: 3 },
  });
  assert.deepEqual(restartRows(clean, twoAndThree, ["ursitoare"]), [
    "mintkey-proxy: restarted 2 time(s)",
  ]);
  assert.deepEqual(restartRows(clean, twoAndThree, []), [
    "ursitoare: restarted 3 time(s)",
    "mintkey-proxy: restarted 2 time(s)",
  ]);

  const oom = changed({ ursitoare: { oomKilled: true } });
  assert.deepEqual(restartRows(clean, oom, ["ursitoare"]), ["ursitoare: OOM killed"]);

  const withoutPostgres = cleanSnapshot().filter((record) => record.service !== "postgres");
  assert.deepEqual(restartRows(clean, withoutPostgres, []), [
    "postgres: missing from the after snapshot",
  ]);

  const beforeWithoutKeycloak = cleanSnapshot().filter((record) => record.service !== "keycloak");
  assert.deepEqual(restartRows(beforeWithoutKeycloak, cleanSnapshot(), []), [
    "keycloak: missing from the before snapshot",
  ]);
});

interface VaultCall {
  path: string;
  identity: string | undefined;
  token: string | undefined;
}

interface StubVault {
  url: string;
  calls: VaultCall[];
  close(): Promise<void>;
}

function grpcFrame(payload: Buffer): Buffer {
  return Buffer.concat([Buffer.from([0, 0, 0, 0, payload.length]), payload]);
}

async function startStubVault(opts: { health?: number }): Promise<StubVault> {
  const calls: VaultCall[] = [];
  const sessions = new Set<http2.ServerHttp2Session>();
  const server = http2.createServer();
  server.on("session", (session: http2.ServerHttp2Session) => {
    sessions.add(session);
    session.on("close", () => sessions.delete(session));
  });
  server.on("stream", (stream, headers) => {
    stream.on("data", () => {});
    stream.on("end", () => {
      const path = typeof headers[":path"] === "string" ? headers[":path"] : "";
      const identity =
        typeof headers["x-mintkey-identity"] === "string" ? headers["x-mintkey-identity"] : undefined;
      const token = typeof headers["x-mintkey-token"] === "string" ? headers["x-mintkey-token"] : undefined;
      calls.push({ path, identity, token });
      let status = 0;
      let body: Uint8Array = Buffer.alloc(0);
      if (path.endsWith("/PutCredential")) {
        status = 16;
      } else if (path.endsWith("/ListVersions")) {
        status = 16;
      } else if (path.endsWith("/grpc.health.v1.Health/Check")) {
        status = 0;
        if (opts.health !== undefined) body = grpcFrame(Buffer.from([0x08, opts.health]));
      }
      stream.respond({ ":status": 200, "content-type": "application/grpc" }, { waitForTrailers: true });
      stream.on("wantTrailers", () => {
        stream.sendTrailers(
          status === 0
            ? { "grpc-status": "0" }
            : { "grpc-status": String(status), "grpc-message": "stub" },
        );
      });
      stream.end(body);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    url,
    calls,
    close: () =>
      new Promise<void>((resolve) => {
        for (const session of sessions) session.destroy();
        server.close(() => {
          resolve();
        });
      }),
  };
}

test("C-b208781f restarts, OOM kills and the flood: the flood health rows", { timeout: 60000 }, async (t) => {
  assert.equal(typeof floodCheck, "function");

  const who = { identity: "svcid_ursitoare", token: ["RIGHT", "TOKEN"].join("-") };

  const serving = await startStubVault({ health: 1 });
  t.after(() => serving.close());
  const served = await attempt(() => floodCheck(serving.url, who, { calls: 20, concurrency: 4, healthWaitMs: 500 }));
  if (!served.ok) assert.fail(`floodCheck threw: ${served.thrown}`);
  assert.deepEqual(served.value, { ok: true, detail: "serving after 20 wrong-token calls" });

  const puts = serving.calls.filter((call) => call.path.endsWith("/PutCredential"));
  const health = serving.calls.filter((call) => call.path.endsWith("/grpc.health.v1.Health/Check"));
  assert.equal(puts.length, 20);
  assert.equal(health.length, 1);
  for (const call of puts) {
    assert.ok(
      call.token !== undefined && call.token.startsWith("wrong-") && call.token !== who.token,
      `a PutCredential call carried ${String(call.token)}, not a wrong token`,
    );
  }
  assert.equal(health[0]?.identity, undefined, "the health call carried no identity");
  assert.equal(health[0]?.token, undefined, "the health call carried no token");

  const notServing = await startStubVault({ health: 2 });
  t.after(() => notServing.close());
  const notServed = await attempt(() =>
    floodCheck(notServing.url, who, { calls: 20, concurrency: 4, healthWaitMs: 500 }),
  );
  if (!notServed.ok) assert.fail(`floodCheck threw: ${notServed.thrown}`);
  assert.deepEqual(notServed.value, {
    ok: false,
    detail: "not serving within 500 ms (health did not report SERVING)",
  });

  const closing = await startStubVault({ health: 1 });
  const closedUrl = closing.url;
  await closing.close();
  const unreachable = await attempt(() =>
    floodCheck(closedUrl, who, { calls: 20, concurrency: 4, healthWaitMs: 500 }),
  );
  if (!unreachable.ok) assert.fail(`floodCheck threw: ${unreachable.thrown}`);
  assert.deepEqual(unreachable.value, {
    ok: false,
    detail: "not serving within 500 ms (health unreachable)",
  });
});

function targetFor(vaultUrl: string): { target: StackContractTarget; extra: ExtraCheckDeps } {
  return {
    target: {
      oidc: {
        baseUrl: CLOSED,
        credentials: {
          clientId: "ursitoare-engine",
          clientSecret: "client-secret",
          redirectUri: "http://127.0.0.1:9/cb",
          username: "alice",
          password: "alice-password",
          organization: "org-a",
          groups: ["ursitoare-authors"],
        },
      },
      egress: {
        brokerUrl: CLOSED,
        proxyUrl: CLOSED,
        vaultUrl,
        brokerServiceToken: "issue-token",
        vaultAdmin: { identity: "svcid_ursitoare", token: "writer-token" },
        vaultDenied: { identity: "svcid_proxy", token: "proxy-token" },
        tenantId: TENANT,
        echo: { serviceId: SERVICE, targetUrl: "http://echo.fake.test" },
      },
    },
    extra: {
      keycloakBackchannel: CLOSED,
      callerSecrets: {
        "e2e-mcp-caller": "mcp-caller-secret",
        "e2e-plain-caller": "plain-caller-secret",
      },
    },
  };
}

test("C-b208781f restarts, OOM kills and the flood: the flood run adds its row", { timeout: 120000 }, async (t) => {
  assert.equal(typeof runStackContracts, "function");

  const vault = await startStubVault({ health: 1 });
  t.after(() => vault.close());
  const { target, extra } = targetFor(vault.url);

  const outcome = await attempt(() => runStackContracts(target, extra, { flood: true, checkTimeoutMs: 5000 }));
  if (!outcome.ok) assert.fail(`runStackContracts threw: ${outcome.thrown}`);
  const rows = outcome.value;

  assert.equal(rows.length, 25);
  assert.deepEqual(rows[20], {
    suite: "extra",
    name: FLOOD_ROW,
    ok: true,
    detail: "serving after 200 wrong-token calls",
  });

  const withoutFlood = await attempt(() =>
    runStackContracts(target, extra, { flood: false, checkTimeoutMs: 5000 }),
  );
  if (!withoutFlood.ok) assert.fail(`runStackContracts threw: ${withoutFlood.thrown}`);
  assert.equal(withoutFlood.value.length, 24);
  assert.equal(withoutFlood.value.some((row) => row.name === FLOOD_ROW), false);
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

interface RunDir {
  out: string;
  run: string;
  dir: string;
}

function makeRunDir(): RunDir {
  const out = mkdtempSync(join(tmpdir(), "restart-run-"));
  const dir = join(out, RUN_ID);
  mkdirSync(dir, { recursive: true });
  return { out, run: RUN_ID, dir };
}

function writeJson(path: string, value: unknown): void {
  writeFileSync(path, JSON.stringify(value));
}

function fixtureUsers(): Record<string, OverlayUser> {
  const users: Record<string, OverlayUser> = {};
  for (const spec of OVERLAY_USERS) users[spec.username] = { ...spec, password: `pw-${spec.username}` };
  return users;
}

interface StackDir {
  dir: string;
  users: Record<string, OverlayUser>;
}

function makeStackDir(): StackDir {
  const dir = mkdtempSync(join(tmpdir(), "restart-stack-"));
  mkdirSync(join(dir, "secrets"), { recursive: true });
  const secrets: Readonly<Record<string, string>> = {
    oidc_client_secret: "OIDC-SECRET-1",
    mk_issue_token: "ISSUE-TOKEN-1",
    mk_vault_writer_token: "WRITER-TOKEN-1",
    mk_vault_proxy_token: "PROXY-TOKEN-1",
  };
  for (const [name, value] of Object.entries(secrets)) {
    writeFileSync(join(dir, "secrets", name), `${value}\n`);
  }
  const users = fixtureUsers();
  writeJson(join(dir, "users.json"), users);
  writeJson(join(dir, "clients.json"), { "e2e-mcp-caller": "MC-1", "e2e-plain-caller": "PC-1" });
  return { dir, users };
}

function withoutServiceId(target: StackContractTarget): StackContractTarget {
  return {
    ...target,
    egress: { ...target.egress, echo: { ...target.egress.echo, serviceId: "service-id" } },
  };
}

function contractRows(): ContractRow[] {
  return [
    { suite: "oidc", name: "discovery document", ok: true, detail: "passed" },
    { suite: "extra", name: FLOOD_ROW, ok: true, detail: "serving after 200 wrong-token calls" },
    { suite: "extra", name: CANARY_ROW, ok: false, detail: "status 200" },
  ];
}

interface RunCall {
  target: StackContractTarget;
  extra: ExtraCheckDeps;
  opts: { flood?: boolean; checkTimeoutMs?: number } | undefined;
}

test("C-b208781f restarts, OOM kills and the flood: the run mode records the target", async () => {
  assert.equal(typeof contractsMain, "function");

  const stack = makeStackDir();
  assert.ok(existsSync(join(stack.dir, "secrets", "mk_issue_token")));
  const run = makeRunDir();
  const rows = contractRows();
  const calls: RunCall[] = [];
  const runChecks: typeof runStackContracts = async (target, extra, opts) => {
    calls.push({ target, extra, opts });
    return rows;
  };

  const io = capture();
  const env = { STACK_OUT: run.out, STACK_RUN: run.run, STACK_DIR: stack.dir };
  const code = await attempt(() => contractsMain(["run"], io.io, { env, runChecks }));
  if (!code.ok) assert.fail(`contractsMain threw: ${code.thrown}`);
  assert.equal(code.value, 0);
  assert.equal(io.out(), "contracts: 3 rows, 1 not ok\n");
  assert.equal(io.err(), "");

  assert.equal(calls.length, 1);
  const call = calls[0];
  if (call === undefined) assert.fail("runChecks was not called");
  assert.deepEqual(call.opts, { flood: false });
  assert.deepEqual(call.extra, {
    keycloakBackchannel: "http://keycloak:8080",
    callerSecrets: { "e2e-mcp-caller": "MC-1", "e2e-plain-caller": "PC-1" },
  });
  assert.match(call.target.egress.echo.serviceId, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  assert.deepEqual(withoutServiceId(call.target), withoutServiceId(stackContractTarget(stack.dir, stack.users)));

  const report = join(run.dir, "contracts.json");
  assert.ok(existsSync(report), "contracts.json was written");
  assert.deepEqual(JSON.parse(readFileSync(report, "utf8")), rows);
  assert.equal(statSync(report).mode & 0o777, 0o600);

  const missingStack = join(mkdtempSync(join(tmpdir(), "restart-missing-")), "nope");
  const unreadableRun = makeRunDir();
  const unreadableIo = capture();
  const unreadable = await attempt(() =>
    contractsMain(["run"], unreadableIo.io, {
      env: { STACK_OUT: unreadableRun.out, STACK_RUN: unreadableRun.run, STACK_DIR: missingStack },
      runChecks,
    }),
  );
  if (!unreadable.ok) assert.fail(`contractsMain threw: ${unreadable.thrown}`);
  assert.equal(unreadable.value, 1);
  assert.equal(unreadableIo.out(), "");
  assert.equal(unreadableIo.err(), "run: the state directory is unreadable\n");
  assert.equal(calls.length, 1, "an unreadable state directory runs no check");
});

interface FloodCall {
  vaultUrl: string;
  who: { identity: string; token: string };
}

test("C-b208781f restarts, OOM kills and the flood: the flood and bracket modes", { timeout: 60000 }, async () => {
  assert.equal(typeof contractsMain, "function");

  const stack = makeStackDir();
  const run = makeRunDir();
  const report = join(run.dir, "contracts.json");
  writeJson(report, contractRows());
  assert.ok(existsSync(report));

  const calls: FloodCall[] = [];
  const flood: typeof floodCheck = async (vaultUrl, who) => {
    calls.push({ vaultUrl, who });
    return { ok: false, detail: "not serving within 500 ms (health unreachable)" };
  };
  const env = { STACK_OUT: run.out, STACK_RUN: run.run, STACK_DIR: stack.dir };
  const io = capture();
  const code = await attempt(() => contractsMain(["flood"], io.io, { env, flood }));
  if (!code.ok) assert.fail(`contractsMain threw: ${code.thrown}`);
  assert.equal(code.value, 0);
  assert.equal(io.out(), "contracts: flood row not ok\n");
  assert.equal(io.err(), "");
  assert.deepEqual(calls, [
    { vaultUrl: "http://mintkey-vault:8084", who: { identity: "svcid_ursitoare", token: "wrong" } },
  ]);

  const replaced = JSON.parse(readFileSync(report, "utf8")) as ContractRow[];
  const floodRows = replaced.filter((row) => row.suite === "extra" && row.name === FLOOD_ROW);
  assert.equal(floodRows.length, 1, "the flood row is replaced, not duplicated");
  assert.deepEqual(floodRows[0], {
    suite: "extra",
    name: FLOOD_ROW,
    ok: false,
    detail: "not serving within 500 ms (health unreachable)",
  });

  const addRun = makeRunDir();
  const addReport = join(addRun.dir, "contracts.json");
  const rowsWithoutFlood = contractRows().filter((row) => row.name !== FLOOD_ROW);
  writeJson(addReport, rowsWithoutFlood);
  const addCalls: FloodCall[] = [];
  const addFlood: typeof floodCheck = async (vaultUrl, who) => {
    addCalls.push({ vaultUrl, who });
    return { ok: true, detail: "serving after 200 wrong-token calls" };
  };
  const addIo = capture();
  const add = await attempt(() =>
    contractsMain(["flood"], addIo.io, {
      env: { STACK_OUT: addRun.out, STACK_RUN: addRun.run, STACK_DIR: stack.dir },
      flood: addFlood,
    }),
  );
  if (!add.ok) assert.fail(`contractsMain threw: ${add.thrown}`);
  assert.equal(add.value, 0);
  assert.equal(addIo.out(), "contracts: flood row ok\n");
  const added = JSON.parse(readFileSync(addReport, "utf8")) as ContractRow[];
  assert.equal(added.filter((row) => row.name === FLOOD_ROW).length, 1);
  assert.equal(added.length, rowsWithoutFlood.length + 1);

  const bracketRun = makeRunDir();
  const bracketReport = join(bracketRun.dir, "contracts.json");
  writeJson(bracketReport, contractRows());
  writeJson(join(bracketRun.dir, "flood-before.json"), cleanSnapshot());
  writeJson(
    join(bracketRun.dir, "flood-after.json"),
    changed({ "mintkey-broker": { restartCount: 1 } }),
  );
  const bracketIo = capture();
  const bracket = await attempt(() =>
    contractsMain(["bracket"], bracketIo.io, {
      env: { STACK_OUT: bracketRun.out, STACK_RUN: bracketRun.run },
    }),
  );
  if (!bracket.ok) assert.fail(`contractsMain threw: ${bracket.thrown}`);
  assert.equal(bracket.value, 0);
  assert.equal(bracketIo.out(), "contracts: bracket 1 problems\n");
  assert.equal(bracketIo.err(), "");
  const bracketed = JSON.parse(readFileSync(bracketReport, "utf8")) as ContractRow[];
  const bracketedFlood = bracketed.find((row) => row.name === FLOOD_ROW);
  assert.deepEqual(bracketedFlood, {
    suite: "extra",
    name: FLOOD_ROW,
    ok: false,
    detail: "restart or OOM kill: mintkey-broker: restarted 1 time(s)",
  });

  const noFloodRun = makeRunDir();
  writeJson(join(noFloodRun.dir, "contracts.json"), rowsWithoutFlood);
  writeJson(join(noFloodRun.dir, "flood-before.json"), cleanSnapshot());
  writeJson(join(noFloodRun.dir, "flood-after.json"), cleanSnapshot());
  const noFloodIo = capture();
  const noFlood = await attempt(() =>
    contractsMain(["bracket"], noFloodIo.io, {
      env: { STACK_OUT: noFloodRun.out, STACK_RUN: noFloodRun.run },
    }),
  );
  if (!noFlood.ok) assert.fail(`contractsMain threw: ${noFlood.thrown}`);
  assert.equal(noFlood.value, 1);
  assert.equal(noFloodIo.out(), "");
  assert.equal(noFloodIo.err(), "bracket: the report has no flood row\n");
});

test("C-b208781f restarts, OOM kills and the flood: the summary and checks modes", async () => {
  assert.equal(typeof contractsMain, "function");

  const run = makeRunDir();
  const report = join(run.dir, "contracts.json");
  const rows = contractRows();
  writeJson(report, rows);
  writeJson(join(run.dir, "before.json"), cleanSnapshot());
  writeJson(
    join(run.dir, "after.json"),
    changed({ "mintkey-broker": { restartCount: 2 }, ursitoare: { restartCount: 3 } }),
  );
  const junit = join(run.dir, "conformance-junit.xml");
  writeFileSync(junit, "<x/>");
  chmodSync(junit, 0o644);

  const summaryIo = capture();
  const summary = await attempt(() =>
    contractsMain(["summary"], summaryIo.io, {
      env: { STACK_OUT: run.out, STACK_RUN: run.run },
    }),
  );
  if (!summary.ok) assert.fail(`contractsMain threw: ${summary.thrown}`);
  assert.equal(summary.value, 0);
  assert.equal(
    summaryIo.out(),
    [
      "ok oidc: discovery document (passed)",
      `ok extra: ${FLOOD_ROW} (serving after 200 wrong-token calls)`,
      `not ok extra: ${CANARY_ROW} (status 200)`,
    ].join("\n") + "\n",
  );
  assert.equal(summaryIo.err(), "");

  const checksIo = capture();
  const checks = await attempt(() =>
    contractsMain(["checks"], checksIo.io, {
      env: { STACK_OUT: run.out, STACK_RUN: run.run },
    }),
  );
  if (!checks.ok) assert.fail(`contractsMain threw: ${checks.thrown}`);
  assert.equal(checks.value, 1);
  const expected = [
    "ok oidc: discovery document (passed)",
    `ok extra: ${FLOOD_ROW} (serving after 200 wrong-token calls)`,
    `not ok extra: ${CANARY_ROW} (status 200)`,
    "limits of the six sum to 2368 MiB (limits, not usage)",
    "restarts: mintkey-broker: restarted 2 time(s)",
  ].join("\n") + "\n";
  assert.equal(checksIo.out(), expected);
  assert.equal(checksIo.err(), "");
  const summaryFile = join(run.dir, "summary.txt");
  assert.ok(existsSync(summaryFile), "summary.txt was written");
  assert.equal(readFileSync(summaryFile, "utf8"), expected);
  assert.equal(statSync(summaryFile).mode & 0o777, 0o600);
  assert.equal(statSync(junit).mode & 0o777, 0o600);

  const cleanRun = makeRunDir();
  writeJson(join(cleanRun.dir, "contracts.json"), rows);
  writeJson(join(cleanRun.dir, "before.json"), cleanSnapshot());
  writeJson(join(cleanRun.dir, "after.json"), cleanSnapshot());
  const cleanIo = capture();
  const clean = await attempt(() =>
    contractsMain(["checks"], cleanIo.io, {
      env: { STACK_OUT: cleanRun.out, STACK_RUN: cleanRun.run },
    }),
  );
  if (!clean.ok) assert.fail(`contractsMain threw: ${clean.thrown}`);
  assert.equal(clean.value, 0);
  const cleanExpected = [
    "ok oidc: discovery document (passed)",
    `ok extra: ${FLOOD_ROW} (serving after 200 wrong-token calls)`,
    `not ok extra: ${CANARY_ROW} (status 200)`,
    "limits of the six sum to 2368 MiB (limits, not usage)",
    "restarts: none; no OOM kill",
  ].join("\n") + "\n";
  assert.equal(cleanIo.out(), cleanExpected);
  assert.equal(cleanIo.err(), "");
  assert.equal(readFileSync(join(cleanRun.dir, "summary.txt"), "utf8"), cleanExpected);
});
