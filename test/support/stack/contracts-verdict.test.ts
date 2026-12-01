// The contract problems and the verdict mode (criterion C-cbde6ea3).
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import type { MainIo } from "./conformance.ts";
import { contractProblems, contractsMain } from "./contracts.ts";
import type { ContractRow } from "./contracts.ts";

const OIDC_NAMES: readonly string[] = [
  "discovery document",
  "jwks keys",
  "code flow with PKCE",
  "claims of the id token",
  "userinfo with the access token",
  "wrong password shows the error",
  "plain PKCE is refused",
  "code is single use",
  "redirect uri must match exactly",
  "logout ends the session",
];

const EGRESS_NAMES: readonly string[] = [
  "issue needs the service token",
  "issue returns a JWT for the service and tenant",
  "issue enforces the TTL bounds",
  "vault put with the admin identity returns a key version",
  "vault put with a denied identity is refused",
  "proxy refuses a request without a bearer",
  "proxy refuses a token for another service",
  "proxy forwards to the echo service with the injected header",
  "proxy passes a redirect through",
];

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: string };

async function attempt<T>(run: () => T | Promise<T>): Promise<Attempt<T>> {
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    return { ok: false, thrown: error instanceof Error ? error.message : String(error) };
  }
}

// § Verdict rows: discovery document twice (first failed, last passed), no
// jwks keys, code flow with PKCE failed, the other seven passed, egress passed.
function verdictRows(): ContractRow[] {
  const rows: ContractRow[] = [
    { suite: "oidc", name: "discovery document", ok: false, detail: "status 500" },
    { suite: "oidc", name: "discovery document", ok: true, detail: "passed" },
    { suite: "oidc", name: "code flow with PKCE", ok: false, detail: "status 400" },
  ];
  for (const name of OIDC_NAMES) {
    if (name === "discovery document" || name === "jwks keys" || name === "code flow with PKCE") continue;
    rows.push({ suite: "oidc", name, ok: true, detail: "passed" });
  }
  for (const name of EGRESS_NAMES) rows.push({ suite: "egress", name, ok: true, detail: "passed" });
  return rows;
}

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

function runFixture(contents: string | null): RunFixture {
  const out = mkdtempSync(join(tmpdir(), "contracts-verdict-"));
  const run = "20261126T100000Z";
  const dir = join(out, run);
  mkdirSync(dir, { recursive: true });
  const report = join(dir, "contracts.json");
  if (contents !== null) writeFileSync(report, contents);
  return { out, run, report };
}

test("C-cbde6ea3 contractProblems judges the verdict rows", async () => {
  assert.equal(typeof contractProblems, "function");

  const rows = verdictRows();
  const oidc = await attempt(() => contractProblems(rows, [{ suite: "oidc" }]));
  if (!oidc.ok) assert.fail(`contractProblems threw: ${oidc.thrown}`);
  assert.deepEqual(oidc.value, ["jwks keys: no row", "code flow with PKCE: status 400"]);

  const egress = await attempt(() => contractProblems(rows, [{ suite: "egress" }]));
  if (!egress.ok) assert.fail(`contractProblems threw: ${egress.thrown}`);
  assert.deepEqual(egress.value, []);
});

test("C-cbde6ea3 verdict mode judges the report", async () => {
  assert.equal(typeof contractsMain, "function");

  const fixture = runFixture(JSON.stringify(verdictRows()));
  const env = { STACK_OUT: fixture.out, STACK_RUN: fixture.run };

  const oidc = capture();
  const oidcCode = await attempt(() => contractsMain(["verdict", "oidc"], oidc.io, { env }));
  if (!oidcCode.ok) assert.fail(`contractsMain threw: ${oidcCode.thrown}`);
  assert.equal(oidcCode.value, 1);
  assert.equal(oidc.out(), "oidc: jwks keys: no row\noidc: code flow with PKCE: status 400\n");
  assert.equal(oidc.err(), "");

  const egress = capture();
  const egressCode = await attempt(() => contractsMain(["verdict", "egress"], egress.io, { env }));
  if (!egressCode.ok) assert.fail(`contractsMain threw: ${egressCode.thrown}`);
  assert.equal(egressCode.value, 0);
  assert.equal(egress.out(), "egress: ok\n");
  assert.equal(egress.err(), "");
});

test("C-cbde6ea3 verdict mode reports usage and unreadable reports", async () => {
  assert.equal(typeof contractsMain, "function");

  const fixture = runFixture(JSON.stringify(verdictRows()));
  const env = { STACK_OUT: fixture.out, STACK_RUN: fixture.run };

  const nope = capture();
  const nopeCode = await attempt(() => contractsMain(["verdict", "nope"], nope.io, { env }));
  if (!nopeCode.ok) assert.fail(`contractsMain threw: ${nopeCode.thrown}`);
  assert.equal(nopeCode.value, 64);
  assert.equal(nope.out(), "");
  assert.equal(nope.err(), "usage: contracts.ts verdict oidc, egress, exit12, exit19 or c4\n");

  const unknown = capture();
  const unknownCode = await attempt(() => contractsMain(["bogus"], unknown.io, { env }));
  if (!unknownCode.ok) assert.fail(`contractsMain threw: ${unknownCode.thrown}`);
  assert.equal(unknownCode.value, 64);
  assert.equal(unknown.out(), "");
  assert.equal(unknown.err(), "usage: contracts.ts run, flood, bracket, summary, checks or verdict <name>\n");

  const noMode = capture();
  const noModeCode = await attempt(() => contractsMain([], noMode.io, { env }));
  if (!noModeCode.ok) assert.fail(`contractsMain threw: ${noModeCode.thrown}`);
  assert.equal(noModeCode.value, 64);
  assert.equal(noMode.out(), "");
  assert.equal(noMode.err(), "usage: contracts.ts run, flood, bracket, summary, checks or verdict <name>\n");

  const noVariables = capture();
  const noVariablesCode = await attempt(() => contractsMain(["verdict", "oidc"], noVariables.io, { env: {} }));
  if (!noVariablesCode.ok) assert.fail(`contractsMain threw: ${noVariablesCode.thrown}`);
  assert.equal(noVariablesCode.value, 1);
  assert.equal(noVariables.out(), "");
  assert.equal(noVariables.err(), "verdict: STACK_OUT and STACK_RUN are not set\n");

  const broken = runFixture("{");
  const unreadable = capture();
  const unreadableCode = await attempt(() =>
    contractsMain(["verdict", "oidc"], unreadable.io, {
      env: { STACK_OUT: broken.out, STACK_RUN: broken.run },
    }),
  );
  if (!unreadableCode.ok) assert.fail(`contractsMain threw: ${unreadableCode.thrown}`);
  assert.equal(unreadableCode.value, 1);
  assert.equal(unreadable.out(), "");
  assert.equal(unreadable.err(), `verdict: ${broken.report}: not a readable contract report\n`);
});
