// Exit 12: Path B runs in production mode (criterion C-61cbee8d).
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import http2 from "node:http2";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { STACK_LIMITS, STACK_SERVICES } from "../../deploy/compose.ts";
import type { ContainerSnapshot, MainIo } from "./conformance.ts";
import { conformanceMain, exit12EnvProblems } from "./conformance.ts";
import type { ContractRow, ExtraCheckDeps, StackContractTarget } from "./contracts.ts";
import { EXIT_ROWS, contractProblems, contractsMain, runStackContracts } from "./contracts.ts";

const MIB = 1048576;
const CLOSED = "http://127.0.0.1:1";
const TENANT = "4b8a2c1e-0000-8000-8000-0000000000c8";
const SERVICE = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e01";
const LIST_VERSIONS_ROW = "vault ListVersions without an identity is refused";
const DENIED_PUT_ROW = "vault put with a denied identity is refused";
const EXIT12_EGRESS_NAMES: readonly string[] = [
  "issue needs the service token",
  DENIED_PUT_ROW,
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

function limitBytes(text: string): number {
  const match = /^(\d+)m$/.exec(text);
  if (match === null) throw new Error(`bad limit ${text}`);
  return Number(match[1]) * MIB;
}

const ENV: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "mintkey-broker": {
    MINTKEY_ENV: "production",
    MINTKEY_BROKER_SIGNING_KEY_FILE: "/run/secrets/signing_seed",
  },
  "mintkey-proxy": { MINTKEY_ENV: "production" },
  "mintkey-vault": {
    MINTKEY_ENV: "production",
    MINTKEY_VAULT_KEK_FILE: "/run/secrets/kek",
    MINTKEY_AUD_ENFORCEMENT: "strict",
  },
};

function cleanSnapshot(): ContainerSnapshot[] {
  return STACK_SERVICES.map((service) => ({
    service,
    running: true,
    memoryBytes: limitBytes(STACK_LIMITS[service] ?? ""),
    oomKilled: false,
    restartCount: 0,
    env: ENV[service] ?? {},
  }));
}

function changed(
  service: string,
  changes: Readonly<Record<string, string | undefined>>,
): ContainerSnapshot[] {
  return cleanSnapshot().map((record) => {
    if (record.service !== service) return record;
    const env: Record<string, string> = {};
    for (const [name, value] of Object.entries(record.env)) {
      if (!Object.hasOwn(changes, name)) env[name] = value;
    }
    for (const [name, value] of Object.entries(changes)) {
      if (value !== undefined) env[name] = value;
    }
    return { ...record, env };
  });
}

function envProblems(snapshot: readonly ContainerSnapshot[]): string[] {
  let problems: string[] = [];
  assert.doesNotThrow(() => {
    problems = exit12EnvProblems(snapshot);
  });
  return problems;
}

interface VaultCall {
  path: string;
  token: string | undefined;
}

interface StubVault {
  url: string;
  calls: VaultCall[];
  close(): Promise<void>;
}

async function startStubVault(listVersionsStatus: number): Promise<StubVault> {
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
      const token =
        typeof headers["x-mintkey-token"] === "string" ? headers["x-mintkey-token"] : undefined;
      calls.push({ path, token });
      let status = 12;
      if (path.endsWith("/ListVersions")) status = listVersionsStatus;
      else if (path.endsWith("/PutCredential")) status = 16;
      else if (path.endsWith("/grpc.health.v1.Health/Check")) status = 0;
      stream.respond({ ":status": 200, "content-type": "application/grpc" }, { waitForTrailers: true });
      stream.on("wantTrailers", () => {
        stream.sendTrailers(
          status === 0
            ? { "grpc-status": "0" }
            : { "grpc-status": String(status), "grpc-message": "stub" },
        );
      });
      stream.end();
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

async function listVersionsRow(vaultUrl: string): Promise<ContractRow> {
  const { target, extra } = targetFor(vaultUrl);
  const rows = await runStackContracts(target, extra, { checkTimeoutMs: 5000 });
  const matches = rows.filter((row) => row.suite === "extra" && row.name === LIST_VERSIONS_ROW);
  assert.equal(matches.length, 1);
  return matches[0] as ContractRow;
}

test("C-61cbee8d exit 12 environment and refusal rows: environment table", () => {
  assert.equal(typeof exit12EnvProblems, "function");

  assert.deepEqual(envProblems(cleanSnapshot()), []);
  assert.deepEqual(envProblems(changed("mintkey-vault", { MINTKEY_ENV: "development" })), [
    "mintkey-vault: MINTKEY_ENV is not production",
  ]);
  assert.deepEqual(envProblems(changed("mintkey-vault", { MINTKEY_VAULT_KEK_FILE: undefined })), [
    "mintkey-vault: MINTKEY_VAULT_KEK_FILE is not set",
  ]);
  assert.deepEqual(
    envProblems(changed("mintkey-broker", { MINTKEY_BROKER_SIGNING_KEY_FILE: undefined })),
    ["mintkey-broker: MINTKEY_BROKER_SIGNING_KEY_FILE is not set"],
  );
  assert.deepEqual(envProblems(changed("mintkey-proxy", { MINTKEY_AUD_ENFORCEMENT: "permissive" })), [
    "mintkey-proxy: MINTKEY_AUD_ENFORCEMENT is permissive",
  ]);
  assert.deepEqual(envProblems([]), [
    "mintkey-broker: no snapshot",
    "mintkey-proxy: no snapshot",
    "mintkey-vault: no snapshot",
  ]);
});

test(
  "C-61cbee8d exit 12 environment and refusal rows: exit rows and the refusal",
  { timeout: 120000 },
  async (t) => {
    assert.equal(typeof contractProblems, "function");
    assert.equal(typeof runStackContracts, "function");

    const flat = EXIT_ROWS[12].flatMap((want) =>
      want.names.map((name) => ({ suite: want.suite, name })),
    );
    assert.deepEqual(
      flat.map((entry) => entry.name).sort(),
      [...EXIT12_EGRESS_NAMES, LIST_VERSIONS_ROW].sort(),
    );
    for (const entry of flat) {
      assert.equal(entry.suite, entry.name === LIST_VERSIONS_ROW ? "extra" : "egress");
    }

    const rows: ContractRow[] = [
      ...EXIT12_EGRESS_NAMES.map((name) => ({
        suite: "egress" as const,
        name,
        ok: name !== DENIED_PUT_ROW,
        detail: name === DENIED_PUT_ROW ? "grpc status 0" : "passed",
      })),
      { suite: "extra" as const, name: LIST_VERSIONS_ROW, ok: true, detail: "grpc status 16" },
    ];
    assert.deepEqual(contractProblems(rows, EXIT_ROWS[12]), [
      `${DENIED_PUT_ROW}: grpc status 0`,
    ]);
    const okRows = rows.map((row) => ({ ...row, ok: true, detail: "passed" }));
    assert.deepEqual(contractProblems(okRows, EXIT_ROWS[12]), []);

    const closers: (() => Promise<void>)[] = [];
    t.after(async () => {
      for (const close of closers) await close();
    });

    const variants: readonly { status: number; ok: boolean; detail: string }[] = [
      { status: 16, ok: true, detail: "grpc status 16" },
      { status: 7, ok: true, detail: "grpc status 7" },
      { status: 0, ok: false, detail: "grpc status 0" },
      { status: 12, ok: false, detail: "grpc status 12" },
    ];
    for (const variant of variants) {
      const vault = await startStubVault(variant.status);
      closers.push(() => vault.close());
      const row = await attempt(() => listVersionsRow(vault.url));
      if (!row.ok) assert.fail(`runStackContracts threw: ${row.thrown}`);
      assert.equal(row.value.ok, variant.ok);
      assert.equal(row.value.detail, variant.detail);
      assert.ok(
        vault.calls.some((call) => call.path.endsWith("/ListVersions") && call.token === undefined),
        "the ListVersions call carried no identity",
      );
    }

    const closing = await startStubVault(16);
    const closedUrl = closing.url;
    await closing.close();
    const closed = await attempt(() => listVersionsRow(closedUrl));
    if (!closed.ok) assert.fail(`runStackContracts threw: ${closed.thrown}`);
    assert.equal(closed.value.ok, false);
    assert.notEqual(closed.value.detail, "");
  },
);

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

function runFixture(snapshot: unknown): { out: string; run: string; dir: string } {
  const out = mkdtempSync(join(tmpdir(), "exit12-conformance-"));
  const run = "20261126T100000Z";
  const dir = join(out, run);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "before.json"), JSON.stringify(snapshot));
  return { out, run, dir };
}

test("C-61cbee8d exit 12 environment and refusal rows: conformance exit12 mode", async () => {
  assert.equal(typeof conformanceMain, "function");

  const clean = runFixture(cleanSnapshot());
  assert.ok(existsSync(join(clean.dir, "before.json")), "the clean before.json was written");
  const cleanIo = capture();
  const cleanCode = await attempt(() =>
    conformanceMain(["exit12"], cleanIo.io, { env: { STACK_OUT: clean.out, STACK_RUN: clean.run } }),
  );
  if (!cleanCode.ok) assert.fail(`conformanceMain threw: ${cleanCode.thrown}`);
  assert.equal(cleanCode.value, 0);
  assert.equal(cleanIo.out(), "exit12: ok\n");
  assert.equal(cleanIo.err(), "");

  const broken = runFixture(changed("mintkey-vault", { MINTKEY_ENV: "development" }));
  assert.ok(existsSync(join(broken.dir, "before.json")), "the broken before.json was written");
  const brokenIo = capture();
  const brokenCode = await attempt(() =>
    conformanceMain(["exit12"], brokenIo.io, {
      env: { STACK_OUT: broken.out, STACK_RUN: broken.run },
    }),
  );
  if (!brokenCode.ok) assert.fail(`conformanceMain threw: ${brokenCode.thrown}`);
  assert.equal(brokenCode.value, 1);
  assert.equal(brokenIo.out(), "exit12: mintkey-vault: MINTKEY_ENV is not production\n");
  assert.equal(brokenIo.err(), "");

  const noVariables = capture();
  const noVariablesCode = await attempt(() =>
    conformanceMain(["exit12"], noVariables.io, { env: {} }),
  );
  if (!noVariablesCode.ok) assert.fail(`conformanceMain threw: ${noVariablesCode.thrown}`);
  assert.equal(noVariablesCode.value, 1);
  assert.equal(noVariables.out(), "");
  assert.equal(noVariables.err(), "exit12: STACK_OUT and STACK_RUN are not set\n");

  const missing = mkdtempSync(join(tmpdir(), "exit12-missing-"));
  const run = "20261126T100000Z";
  mkdirSync(join(missing, run), { recursive: true });
  const missingIo = capture();
  const missingCode = await attempt(() =>
    conformanceMain(["exit12"], missingIo.io, { env: { STACK_OUT: missing, STACK_RUN: run } }),
  );
  if (!missingCode.ok) assert.fail(`conformanceMain threw: ${missingCode.thrown}`);
  assert.equal(missingCode.value, 1);
  assert.equal(missingIo.out(), "");
  assert.equal(missingIo.err(), `exit12: ${join(missing, run, "before.json")}: not a readable snapshot\n`);
});

function reportFixture(rows: readonly ContractRow[]): { out: string; run: string; report: string } {
  const out = mkdtempSync(join(tmpdir(), "exit12-verdict-"));
  const run = "20261126T100000Z";
  const dir = join(out, run);
  mkdirSync(dir, { recursive: true });
  const report = join(dir, "contracts.json");
  writeFileSync(report, JSON.stringify(rows));
  return { out, run, report };
}

test("C-61cbee8d exit 12 environment and refusal rows: verdict exit12 mode", async () => {
  assert.equal(typeof contractsMain, "function");

  const okRows: ContractRow[] = [
    ...EXIT12_EGRESS_NAMES.map((name) => ({
      suite: "egress" as const,
      name,
      ok: true,
      detail: "passed",
    })),
    { suite: "extra" as const, name: LIST_VERSIONS_ROW, ok: true, detail: "grpc status 16" },
  ];
  const ok = reportFixture(okRows);
  assert.ok(existsSync(ok.report), "the contracts.json was written");
  const okIo = capture();
  const okCode = await attempt(() =>
    contractsMain(["verdict", "exit12"], okIo.io, { env: { STACK_OUT: ok.out, STACK_RUN: ok.run } }),
  );
  if (!okCode.ok) assert.fail(`contractsMain threw: ${okCode.thrown}`);
  assert.equal(okCode.value, 0);
  assert.equal(okIo.out(), "exit12: ok\n");
  assert.equal(okIo.err(), "");

  const badRows = okRows.map((row) =>
    row.name === DENIED_PUT_ROW ? { ...row, ok: false, detail: "grpc status 0" } : row,
  );
  const bad = reportFixture(badRows);
  const badIo = capture();
  const badCode = await attempt(() =>
    contractsMain(["verdict", "exit12"], badIo.io, {
      env: { STACK_OUT: bad.out, STACK_RUN: bad.run },
    }),
  );
  if (!badCode.ok) assert.fail(`contractsMain threw: ${badCode.thrown}`);
  assert.equal(badCode.value, 1);
  assert.equal(badIo.out(), `exit12: ${DENIED_PUT_ROW}: grpc status 0\n`);
  assert.equal(badIo.err(), "");
});
