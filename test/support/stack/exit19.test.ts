// The exit 19 rows on a stub Keycloak (criterion C-55fe75c6).
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import type { EgressContractTarget } from "../fake-egress/contract.ts";
import { startEchoUpstream, startFakeEgress } from "../fake-egress/index.ts";
import type { OidcContractCredentials } from "../fake-oidc/index.ts";
import { startFakeOidc } from "../fake-oidc/index.ts";
import type { MainIo } from "./conformance.ts";
import { EXIT_ROWS, contractProblems, contractsMain, runStackContracts } from "./contracts.ts";
import type { ContractRow, StackContractTarget } from "./contracts.ts";
import { stackOverlay } from "./keycloak-overlay.ts";
import { OVERLAY_USERS } from "./project.ts";
import type { OverlayUser } from "./project.ts";

const REDIRECT = "http://127.0.0.1:9/cb";
const TENANT = "4b8a2c1e-0000-8000-8000-0000000000c8";
const SERVICE = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e01";
const MCP_SECRET = "MCPSECRET";
const PLAIN_SECRET = "PLAINSECRET";
const WRONG_SECRET = "WRONG";

const MCP_ROW = "a pre-registered MCP client gets the ursitoare-mcp audience";
const PLAIN_ROW = "a client without it gets no such audience";
const REGISTRATION_ROW = "anonymous dynamic registration is refused";
const EXIT19_NAMES: readonly string[] = [MCP_ROW, PLAIN_ROW, REGISTRATION_ROW];

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: string };

async function attempt<T>(run: () => T | Promise<T>): Promise<Attempt<T>> {
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    return { ok: false, thrown: error instanceof Error ? error.message : String(error) };
  }
}

function base64url(text: string): string {
  return Buffer.from(text).toString("base64url");
}

function fixtureUsers(): Record<string, OverlayUser> {
  const users: Record<string, OverlayUser> = {};
  for (const spec of OVERLAY_USERS) users[spec.username] = { ...spec, password: `pw-${spec.username}` };
  return users;
}

const CLIENT_SECRETS = {
  "e2e-mcp-caller": MCP_SECRET,
  "e2e-plain-caller": PLAIN_SECRET,
} as const;

interface KeycloakVariant {
  plainAud: string | readonly string[];
  registrationStatus: number;
}

interface VariantRun {
  variant: KeycloakVariant;
  callerSecrets: Readonly<Record<"e2e-mcp-caller" | "e2e-plain-caller", string>>;
  expected: string[];
}

async function startStubKeycloak(
  variant: KeycloakVariant,
): Promise<{ origin: string; close(): Promise<void> }> {
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      const url = req.url ?? "";
      if (url.endsWith("/protocol/openid-connect/token")) {
        const form = new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
        const clientId = form.get("client_id") ?? "";
        const secret = form.get("client_secret") ?? "";
        let aud: string | readonly string[] | null = null;
        if (clientId === "e2e-mcp-caller" && secret === MCP_SECRET) {
          aud = ["ursitoare-mcp", "account"];
        } else if (clientId === "e2e-plain-caller" && secret === PLAIN_SECRET) {
          aud = variant.plainAud;
        }
        if (aud === null) {
          res.writeHead(401, { "content-type": "application/json" });
          res.end("{}");
          return;
        }
        const token = `eyJhbGciOiJub25lIn0.${base64url(JSON.stringify({ aud }))}.sig`;
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ access_token: token }));
        return;
      }
      if (url.endsWith("/clients-registrations/openid-connect")) {
        res.writeHead(variant.registrationStatus, { "content-type": "application/json" });
        res.end("{}");
        return;
      }
      res.writeHead(404);
      res.end();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  return {
    origin: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => {
          resolve();
        });
      }),
  };
}

async function problemsFor(
  run: VariantRun,
  cleanup: (fn: () => Promise<void>) => void,
): Promise<string[]> {
  const oidc = await startFakeOidc({ now: () => new Date("2026-10-25T12:00:00Z") });
  cleanup(() => oidc.close());
  oidc.registerRedirect(REDIRECT);
  const fake = await startFakeEgress();
  cleanup(() => fake.close());
  const echo = await startEchoUpstream();
  cleanup(() => echo.close());
  fake.addUpstream("echo.fake.test", echo.origin);
  const keycloak = await startStubKeycloak(run.variant);
  cleanup(() => keycloak.close());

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
    brokerUrl: fake.brokerUrl,
    proxyUrl: fake.proxyUrl,
    vaultUrl: fake.vaultUrl,
    brokerServiceToken: fake.brokerServiceToken,
    vaultAdmin: { identity: fake.vaultAdmin.identity, token: fake.vaultAdmin.token },
    vaultDenied: { identity: fake.vaultDenied.identity, token: fake.vaultDenied.token },
    tenantId: TENANT,
    echo: { serviceId: SERVICE, targetUrl: "http://echo.fake.test" },
  };
  const target: StackContractTarget = { oidc: { baseUrl: oidc.issuer, credentials }, egress };
  const rows = await attempt(() =>
    runStackContracts(target, {
      keycloakBackchannel: keycloak.origin,
      callerSecrets: run.callerSecrets,
    }),
  );
  if (!rows.ok) assert.fail(`runStackContracts threw: ${rows.thrown}`);
  return contractProblems(rows.value, EXIT_ROWS[19]);
}

test("C-55fe75c6 the exit 19 rows on a stub", { timeout: 120000 }, async (t) => {
  assert.equal(typeof runStackContracts, "function");
  assert.equal(typeof contractProblems, "function");
  assert.equal(typeof stackOverlay, "function");

  const closers: (() => Promise<void>)[] = [];
  t.after(async () => {
    for (const close of closers) await close();
  });

  // EXIT_ROWS[19] names the three Keycloak rows.
  assert.deepEqual(
    EXIT_ROWS[19].flatMap((want) => [...want.names]).sort(),
    [...EXIT19_NAMES].sort(),
  );
  for (const want of EXIT_ROWS[19]) assert.equal(want.suite, "extra");

  // The overlay lists the caller clients in order, with the MCP audience only on the first.
  const overlay = stackOverlay(fixtureUsers(), CLIENT_SECRETS);
  assert.equal(overlay.clients[0]?.clientId, "e2e-mcp-caller");
  assert.equal(overlay.clients[0]?.mcpAudience, true);
  assert.equal(overlay.clients[1]?.clientId, "e2e-plain-caller");
  assert.equal(overlay.clients[1]?.mcpAudience, false);

  const variants: readonly VariantRun[] = [
    {
      variant: { plainAud: "account", registrationStatus: 403 },
      callerSecrets: { "e2e-mcp-caller": MCP_SECRET, "e2e-plain-caller": PLAIN_SECRET },
      expected: [],
    },
    {
      variant: { plainAud: "account", registrationStatus: 403 },
      callerSecrets: { "e2e-mcp-caller": WRONG_SECRET, "e2e-plain-caller": PLAIN_SECRET },
      expected: [`${MCP_ROW}: token request answered 401`],
    },
    {
      variant: { plainAud: ["account", "ursitoare-mcp"], registrationStatus: 403 },
      callerSecrets: { "e2e-mcp-caller": MCP_SECRET, "e2e-plain-caller": PLAIN_SECRET },
      expected: [`${PLAIN_ROW}: aud account,ursitoare-mcp`],
    },
    {
      variant: { plainAud: "account", registrationStatus: 201 },
      callerSecrets: { "e2e-mcp-caller": MCP_SECRET, "e2e-plain-caller": PLAIN_SECRET },
      expected: [`${REGISTRATION_ROW}: status 201`],
    },
  ];

  for (const run of variants) {
    const problems = await problemsFor(run, (fn) => closers.push(fn));
    assert.deepEqual(problems, run.expected);
  }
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
}

function runFixture(rows: readonly ContractRow[]): RunFixture {
  const out = mkdtempSync(join(tmpdir(), "exit19-verdict-"));
  const run = "20261126T100000Z";
  const dir = join(out, run);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "contracts.json"), JSON.stringify(rows));
  return { out, run };
}

test("C-55fe75c6 verdict exit19 judges the report", async () => {
  assert.equal(typeof contractsMain, "function");

  const okRows: ContractRow[] = EXIT19_NAMES.map((name) => ({ suite: "extra", name, ok: true, detail: "passed" }));
  const okFixture = runFixture(okRows);
  const ok = capture();
  const okCode = await attempt(() =>
    contractsMain(["verdict", "exit19"], ok.io, {
      env: { STACK_OUT: okFixture.out, STACK_RUN: okFixture.run },
    }),
  );
  if (!okCode.ok) assert.fail(`contractsMain threw: ${okCode.thrown}`);
  assert.equal(okCode.value, 0);
  assert.equal(ok.out(), "exit19: ok\n");
  assert.equal(ok.err(), "");

  const badRows: ContractRow[] = okRows.map((row) =>
    row.name === REGISTRATION_ROW ? { ...row, ok: false, detail: "status 201" } : row,
  );
  const badFixture = runFixture(badRows);
  const bad = capture();
  const badCode = await attempt(() =>
    contractsMain(["verdict", "exit19"], bad.io, {
      env: { STACK_OUT: badFixture.out, STACK_RUN: badFixture.run },
    }),
  );
  if (!badCode.ok) assert.fail(`contractsMain threw: ${badCode.thrown}`);
  assert.equal(badCode.value, 1);
  assert.equal(bad.out(), `exit19: ${REGISTRATION_ROW}: status 201\n`);
  assert.equal(bad.err(), "");
});
