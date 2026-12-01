// The contract runner reads its target and records one row per check (criterion C-7c2383bc).
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { REALM_CLIENTS } from "../../deploy/realm.ts";
import { egressContract } from "../fake-egress/contract.ts";
import type { EgressContractTarget } from "../fake-egress/contract.ts";
import { startEchoUpstream, startFakeEgress } from "../fake-egress/index.ts";
import { oidcContract, startFakeOidc } from "../fake-oidc/index.ts";
import type { OidcContractCredentials } from "../fake-oidc/index.ts";
import { runStackContracts, stackContractTarget } from "./contracts.ts";
import type { ContractRow, StackContractTarget } from "./contracts.ts";
import { OVERLAY_USERS } from "./project.ts";
import type { OverlayUser } from "./project.ts";

const REDIRECT = "http://127.0.0.1:9/cb";
const TENANT = "4b8a2c1e-0000-8000-8000-0000000000c8";
const SERVICE = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e01";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const EXTRA_NAMES: readonly string[] = [
  "vault ListVersions without an identity is refused",
  "a pre-registered MCP client gets the ursitoare-mcp audience",
  "a client without it gets no such audience",
  "anonymous dynamic registration is refused",
  "a call to a name that resolves to loopback is refused",
];

const EXTRA_DETAILS: readonly string[] = [
  "grpc status 16",
  "aud ursitoare-mcp,account",
  "aud account",
  "status 403",
  "status 502",
];

type Attempt<T> = T | { thrown: string };

async function attempt<T>(run: () => T | Promise<T>): Promise<Attempt<T>> {
  try {
    return await run();
  } catch (error) {
    return { thrown: error instanceof Error ? error.message : String(error) };
  }
}

function isThrown(value: unknown): value is { thrown: string } {
  return typeof value === "object" && value !== null && "thrown" in value;
}

function base64url(text: string): string {
  return Buffer.from(text).toString("base64url");
}

function users(): Record<string, OverlayUser> {
  const out: Record<string, OverlayUser> = {};
  for (const spec of OVERLAY_USERS) out[spec.username] = { ...spec, password: `pw-${spec.username}` };
  return out;
}

function secretsDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "contracts-target-"));
  mkdirSync(join(dir, "secrets"));
  const files: Record<string, string> = {
    oidc_client_secret: "OIDC-SECRET-1",
    mk_issue_token: "ISSUE-TOKEN-1",
    mk_vault_writer_token: "WRITER-TOKEN-1",
    mk_vault_proxy_token: "PROXY-TOKEN-1",
  };
  for (const [name, value] of Object.entries(files)) writeFileSync(join(dir, "secrets", name), `${value}\n`);
  return dir;
}

async function startStubKeycloak(): Promise<{ origin: string; close(): Promise<void> }> {
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      const url = req.url ?? "";
      if (url.endsWith("/protocol/openid-connect/token")) {
        const form = new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
        let id = form.get("client_id") ?? "";
        let secret = form.get("client_secret") ?? "";
        const auth = req.headers.authorization;
        if (auth?.startsWith("Basic ")) {
          const [user = "", pass = ""] = Buffer.from(auth.slice(6), "base64").toString("utf8").split(":");
          id = decodeURIComponent(user);
          secret = decodeURIComponent(pass);
        }
        const aud =
          id === "e2e-mcp-caller" && secret === "MCPSECRET"
            ? ["ursitoare-mcp", "account"]
            : id === "e2e-plain-caller" && secret === "PLAINSECRET"
              ? "account"
              : null;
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
        res.writeHead(403, { "content-type": "application/json" });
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
        server.close(() => {
          resolve();
        });
        server.closeAllConnections();
      }),
  };
}

interface Run {
  rows: ContractRow[];
  oidcNames: string[];
  egressNames: string[];
}

async function runOnFakes(routeCanary: boolean, cleanup: (fn: () => Promise<void>) => void): Promise<Run> {
  const oidc = await startFakeOidc({ now: () => new Date("2026-10-25T12:00:00Z") });
  cleanup(() => oidc.close());
  oidc.registerRedirect(REDIRECT);
  const fake = await startFakeEgress();
  cleanup(() => fake.close());
  const echo = await startEchoUpstream();
  cleanup(() => echo.close());
  fake.addUpstream("echo.fake.test", echo.origin);
  if (routeCanary) fake.addUpstream("loopback-canary.fake.test", echo.origin);
  const keycloak = await startStubKeycloak();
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
      callerSecrets: { "e2e-mcp-caller": "MCPSECRET", "e2e-plain-caller": "PLAINSECRET" },
    }),
  );
  assert.ok(!isThrown(rows), `runStackContracts threw: ${isThrown(rows) ? rows.thrown : ""}`);
  return {
    rows,
    oidcNames: oidcContract(oidc.issuer, credentials).map((c) => c.name),
    egressNames: egressContract(egress).map((c) => c.name),
  };
}

test("C-7c2383bc a target from files and every row", { timeout: 120000 }, async (t) => {
  assert.equal(typeof stackContractTarget, "function");
  assert.equal(typeof runStackContracts, "function");

  const closers: (() => Promise<void>)[] = [];
  const dir = secretsDir();
  const dirNoToken = secretsDir();
  t.after(async () => {
    for (const close of closers) await close();
    rmSync(dir, { recursive: true, force: true });
    rmSync(dirNoToken, { recursive: true, force: true });
  });
  assert.ok(existsSync(join(dir, "secrets", "mk_issue_token")), "the secret files were written");

  // The target of the four secret files.
  const all = users();
  const first = await attempt(() => stackContractTarget(dir, all));
  const second = await attempt(() => stackContractTarget(dir, all));
  assert.ok(!isThrown(first), `stackContractTarget threw: ${isThrown(first) ? first.thrown : ""}`);
  assert.ok(!isThrown(second), "the second call threw");
  assert.match(first.egress.echo.serviceId, UUID);
  assert.equal(first.oidc.credentials.clientId, REALM_CLIENTS[0]);
  const expectedEgress = {
    brokerUrl: "http://mintkey-broker:8083",
    proxyUrl: "http://mintkey-proxy:8086",
    vaultUrl: "http://mintkey-vault:8084",
    brokerServiceToken: "ISSUE-TOKEN-1",
    vaultAdmin: { identity: "svcid_ursitoare", token: "WRITER-TOKEN-1" },
    vaultDenied: { identity: "svcid_proxy", token: "PROXY-TOKEN-1" },
    tenantId: TENANT,
  };
  assert.deepEqual(
    { ...first, egress: { ...first.egress, echo: { ...first.egress.echo, serviceId: "<uuid>" } } },
    {
      oidc: {
        baseUrl: "http://localhost:8180/realms/ursitoare",
        credentials: {
          clientId: "ursitoare-engine",
          clientSecret: "OIDC-SECRET-1",
          redirectUri: "http://127.0.0.1:8080/auth/oidc/callback",
          username: "carol",
          password: "pw-carol",
          organization: "org-a",
          groups: ["ursitoare-admins"],
        },
      },
      egress: { ...expectedEgress, echo: { serviceId: "<uuid>", targetUrl: "https://echo.fake.test" } },
    },
  );
  // The two calls differ only in the UUID.
  assert.deepEqual(
    { ...second, egress: { ...second.egress, echo: { ...second.egress.echo, serviceId: "" } } },
    { ...first, egress: { ...first.egress, echo: { ...first.egress.echo, serviceId: "" } } },
  );

  // No carol.
  const withoutCarol: Record<string, OverlayUser> = { ...all };
  delete withoutCarol["carol"];
  const noCarol = await attempt(() => stackContractTarget(dir, withoutCarol));
  assert.ok(isThrown(noCarol), "a users list without carol must throw");
  assert.equal(noCarol.thrown, "stackContractTarget: users has no carol");

  // A missing secret file.
  for (const [name, value] of [
    ["oidc_client_secret", "OIDC-SECRET-1"],
    ["mk_vault_writer_token", "WRITER-TOKEN-1"],
    ["mk_vault_proxy_token", "PROXY-TOKEN-1"],
  ] as const) {
    writeFileSync(join(dirNoToken, "secrets", name), `${value}\n`);
  }
  const noToken = await attempt(() => stackContractTarget(dirNoToken, all));
  assert.ok(isThrown(noToken), "a missing mk_issue_token must throw");
  assert.match(noToken.thrown, /mk_issue_token/);
  for (const secret of ["OIDC-SECRET-1", "WRITER-TOKEN-1", "PROXY-TOKEN-1", "pw-carol"]) {
    assert.ok(!noToken.thrown.includes(secret), "the error holds no secret");
  }

  // Every row on the in-process stack, the canary unrouted.
  const unrouted = await runOnFakes(false, (fn) => closers.push(fn));
  const names = [...unrouted.oidcNames, ...unrouted.egressNames, ...EXTRA_NAMES];
  assert.equal(unrouted.oidcNames.length, 10);
  assert.equal(unrouted.egressNames.length, 9);
  assert.deepEqual(
    unrouted.rows.map((r) => r.name),
    names,
  );
  assert.deepEqual(
    unrouted.rows.map((r) => r.suite),
    [...Array<"oidc">(10).fill("oidc"), ...Array<"egress">(9).fill("egress"), ...Array<"extra">(5).fill("extra")],
  );
  assert.deepEqual(
    unrouted.rows.map((r) => r.ok),
    names.map(() => true),
  );
  assert.deepEqual(
    unrouted.rows.slice(0, 19).map((r) => r.detail),
    Array<string>(19).fill("passed"),
  );
  assert.deepEqual(
    unrouted.rows.slice(19).map((r) => r.detail),
    EXTRA_DETAILS,
  );

  // The canary routed to the echo upstream is reached.
  const routed = await runOnFakes(true, (fn) => closers.push(fn));
  assert.equal(routed.rows.length, 24);
  assert.deepEqual(routed.rows.slice(0, 23), unrouted.rows.slice(0, 23));
  assert.deepEqual(routed.rows[23], {
    suite: "extra",
    name: "a call to a name that resolves to loopback is refused",
    ok: false,
    detail: "status 200",
  });
});
