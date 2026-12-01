// Mintkey's real events reach the audit sink (criterion C-640a7f33).
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { SINK_REFUSAL_EVENT, mapMintkeyEvent, refusalEvent } from "../../../src/audit/sink-event.ts";
import { mintkeyTenantId } from "../../../src/gateway/tenant.ts";
import type { EgressContractTarget } from "../fake-egress/contract.ts";
import { startEchoUpstream, startFakeEgress } from "../fake-egress/index.ts";
import type { FakeEgress } from "../fake-egress/index.ts";
import type { MainIo } from "./conformance.ts";
import { stackContractTarget } from "./contracts.ts";
import { OVERLAY_USERS } from "./project.ts";
import type { OverlayUser } from "./project.ts";
import type { StackSession } from "./keycloak-login.ts";
import { countSinkRows, sinkProbe, sinkProbeMain, sinkProblems } from "./sink-probe.ts";
import type { SinkCounts, SinkProbeOpts } from "./sink-probe.ts";

const TENANT = "4b8a2c1e-0000-8000-8000-0000000000c8";
const SERVICE = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e01";
const FOREIGN = "4b8a2c1e-0000-8000-8000-0000000000f1";
const RUN_ID = "20261126T100000Z";

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: string };

async function attempt<T>(run: () => T | Promise<T>): Promise<Attempt<T>> {
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    return { ok: false, thrown: error instanceof Error ? error.message : String(error) };
  }
}

interface Stored {
  eventType: string;
  origin: string;
  payload: Record<string, unknown>;
}

interface StubEngine {
  origin: string;
  close(): Promise<void>;
}

async function readBody(req: http.IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

async function startStubEngine(tokens: () => { broker: string }): Promise<StubEngine> {
  const stored: Stored[] = [];
  const tenant = mintkeyTenantId("tenant_e2e");
  const server = http.createServer((req, res) => {
    void (async (): Promise<void> => {
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      if (req.method === "POST" && url.pathname === "/v1/internal/audit/emit") {
        const body = JSON.parse(await readBody(req)) as {
          event_type: string;
          tenant_id: string;
          actor_type: string;
        };
        const header = String(req.headers["x-mintkey-service-token"] ?? "");
        const emitter = header === tokens().broker ? "broker" : "proxy";
        const mapped = mapMintkeyEvent(body, emitter, tenant);
        if (mapped.ok) {
          stored.push({ eventType: mapped.event.eventType, origin: "mintkey", payload: { ...mapped.event.payload } });
        } else {
          const event = refusalEvent(emitter, mapped.reason, body.event_type);
          stored.push({ eventType: SINK_REFUSAL_EVENT, origin: "ursitoare", payload: { ...event.payload } });
        }
        res.writeHead(202, { "content-type": "application/json" });
        res.end("{}");
        return;
      }
      req.resume();
      res.writeHead(200, { "content-type": "application/json" });
      if (url.pathname === "/api/v1/me") {
        res.end(JSON.stringify({ tenant: { id: "tenant_e2e" } }));
      } else if (url.pathname === "/api/v1/audit") {
        const type = url.searchParams.get("event_type");
        res.end(JSON.stringify({ items: stored.filter((row) => row.eventType === type), next_cursor: null }));
      } else {
        res.end("{}");
      }
    })();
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

function carol(): OverlayUser {
  const spec = OVERLAY_USERS.find((user) => user.username === "carol");
  if (spec === undefined) assert.fail("carol is not an overlay user");
  return { ...spec, password: "pw-carol" };
}

function signInOn(origin: string): NonNullable<SinkProbeOpts["signIn"]> {
  return async (): Promise<StackSession> => ({
    cookie: "",
    csrfToken: "",
    capabilities: [],
    request: async (method, path, body, headers) => {
      const response = await fetch(new URL(path, origin), {
        method,
        headers: { "content-type": "application/json", ...headers },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const text = await response.text();
      return { status: response.status, body: text === "" ? null : (JSON.parse(text) as unknown) };
    },
  });
}

function row(eventType: string, origin: string, emitter: string, reason?: string): object {
  return { eventType, origin, payload: reason === undefined ? { emitter } : { emitter, reason } };
}

test("C-640a7f33 the sink probe counts three rows: countSinkRows and sinkProblems", async () => {
  assert.equal(typeof countSinkRows, "function");
  assert.equal(typeof sinkProblems, "function");

  const counted = await attempt(() =>
    countSinkRows({
      issued: [
        row("token.issued", "mintkey", "broker"),
        row("token.issued", "ursitoare", "broker"),
        row("token.issued", "mintkey", "proxy"),
      ],
      proxy: [
        row("proxy.hit", "mintkey", "proxy"),
        row("proxy.error", "mintkey", "proxy"),
        row("proxy.hit", "mintkey", "broker"),
      ],
      refused: [
        row(SINK_REFUSAL_EVENT, "ursitoare", "broker", "tenant_mismatch"),
        row(SINK_REFUSAL_EVENT, "ursitoare", "broker", "event_type"),
        row(SINK_REFUSAL_EVENT, "ursitoare", "proxy", "tenant_mismatch"),
      ],
    }),
  );
  assert.deepEqual(counted, { ok: true, value: { broker: 1, proxy: 2, mismatch: 1 } });

  const zero: SinkCounts = { broker: 0, proxy: 0, mismatch: 0 };
  const silent = await attempt(() => sinkProblems(zero, zero, 30000));
  assert.deepEqual(silent, {
    ok: true,
    value: [
      "token.issued: no new row from the broker with origin mintkey within 30000 ms",
      "proxy.hit or proxy.error: no new row from the proxy with origin mintkey within 30000 ms",
      "audit.sink_refused: no new tenant_mismatch row from the broker within 30000 ms",
    ],
  });
  const proxyOnly = await attempt(() =>
    sinkProblems({ broker: 1, proxy: 1, mismatch: 1 }, { broker: 2, proxy: 1, mismatch: 3 }, 500),
  );
  assert.deepEqual(proxyOnly, {
    ok: true,
    value: ["proxy.hit or proxy.error: no new row from the proxy with origin mintkey within 500 ms"],
  });
  const risen = await attempt(() =>
    sinkProblems({ broker: 1, proxy: 1, mismatch: 1 }, { broker: 2, proxy: 2, mismatch: 2 }, 500),
  );
  assert.deepEqual(risen, { ok: true, value: [] });
});

test("C-640a7f33 the sink probe counts three rows: two broker events and one proxy event", { timeout: 60000 }, async (t) => {
  assert.equal(typeof sinkProbe, "function");

  const holder: { fake?: FakeEgress } = {};
  const engine = await startStubEngine(() => ({ broker: holder.fake?.brokerServiceToken ?? "" }));
  t.after(() => engine.close());
  const fake = await startFakeEgress({ auditSink: engine.origin });
  holder.fake = fake;
  t.after(() => fake.close());
  const echo = await startEchoUpstream();
  t.after(() => echo.close());
  fake.addUpstream("echo.fake.test", echo.origin);

  const result = await attempt(() =>
    sinkProbe({
      engineOrigin: engine.origin,
      user: carol(),
      egress: egressFor(fake),
      foreignTenantUuid: FOREIGN,
      pollMs: 20,
      timeoutMs: 500,
      signIn: signInOn(engine.origin),
    }),
  );
  assert.deepEqual(result, {
    ok: true,
    value: {
      tenantId: "tenant_e2e",
      before: { broker: 0, proxy: 0, mismatch: 0 },
      after: { broker: 1, proxy: 1, mismatch: 1 },
      problems: [],
    },
  });
});

test("C-640a7f33 the sink probe counts three rows: a silent sink", { timeout: 60000 }, async (t) => {
  assert.equal(typeof sinkProbe, "function");

  const engine = await startStubEngine(() => ({ broker: "" }));
  t.after(() => engine.close());
  const fake = await startFakeEgress();
  t.after(() => fake.close());
  const echo = await startEchoUpstream();
  t.after(() => echo.close());
  fake.addUpstream("echo.fake.test", echo.origin);

  const result = await attempt(() =>
    sinkProbe({
      engineOrigin: engine.origin,
      user: carol(),
      egress: egressFor(fake),
      foreignTenantUuid: FOREIGN,
      pollMs: 20,
      timeoutMs: 500,
      signIn: signInOn(engine.origin),
    }),
  );
  assert.deepEqual(result, {
    ok: true,
    value: {
      tenantId: "tenant_e2e",
      before: { broker: 0, proxy: 0, mismatch: 0 },
      after: { broker: 0, proxy: 0, mismatch: 0 },
      problems: [
        "token.issued: no new row from the broker with origin mintkey within 500 ms",
        "proxy.hit or proxy.error: no new row from the proxy with origin mintkey within 500 ms",
        "audit.sink_refused: no new tenant_mismatch row from the broker within 500 ms",
      ],
    },
  });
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

function makeStackDir(): { dir: string; users: Record<string, OverlayUser> } {
  const dir = mkdtempSync(join(tmpdir(), "sink-stack-"));
  mkdirSync(join(dir, "secrets"), { recursive: true });
  const secrets: Readonly<Record<string, string>> = {
    oidc_client_secret: "OIDC-SECRET-1",
    mk_issue_token: "ISSUE-TOKEN-1",
    mk_vault_writer_token: "WRITER-TOKEN-1",
    mk_vault_proxy_token: "PROXY-TOKEN-1",
  };
  for (const [name, value] of Object.entries(secrets)) writeFileSync(join(dir, "secrets", name), `${value}\n`);
  const users: Record<string, OverlayUser> = {};
  for (const spec of OVERLAY_USERS) users[spec.username] = { ...spec, password: `pw-${spec.username}` };
  writeFileSync(join(dir, "users.json"), JSON.stringify(users));
  writeFileSync(join(dir, "clients.json"), JSON.stringify({ "e2e-mcp-caller": "MC-1", "e2e-plain-caller": "PC-1" }));
  return { dir, users };
}

test("C-640a7f33 the sink probe counts three rows: the entry file", { timeout: 60000 }, async () => {
  assert.equal(typeof sinkProbeMain, "function");

  const stack = makeStackDir();
  const out = mkdtempSync(join(tmpdir(), "sink-run-"));
  mkdirSync(join(out, RUN_ID), { recursive: true });
  const env = { STACK_OUT: out, STACK_RUN: RUN_ID, STACK_DIR: stack.dir };

  const calls: SinkProbeOpts[] = [];
  let problems: string[] = [];
  const probe: typeof sinkProbe = async (opts) => {
    calls.push(opts);
    const zero: SinkCounts = { broker: 0, proxy: 0, mismatch: 0 };
    return { tenantId: "tenant_x", before: zero, after: { broker: 1, proxy: 1, mismatch: 1 }, problems };
  };

  const okIo = capture();
  const ok = await attempt(() => sinkProbeMain([], okIo.io, { env, probe }));
  assert.deepEqual(ok, { ok: true, value: 0 });
  assert.equal(okIo.out(), "sink: ok (tenant tenant_x)\n");
  assert.equal(okIo.err(), "");

  assert.equal(calls.length, 1);
  const call = calls[0];
  if (call === undefined) assert.fail("probe was not called");
  assert.equal(call.engineOrigin, "http://127.0.0.1:8080");
  assert.deepEqual(call.user, stack.users["carol"]);
  assert.equal(call.foreignTenantUuid, FOREIGN);
  assert.equal(call.signIn, undefined);
  const expected = stackContractTarget(stack.dir, stack.users).egress;
  assert.deepEqual(
    { ...call.egress, echo: { ...call.egress.echo, serviceId: "" } },
    { ...expected, echo: { ...expected.echo, serviceId: "" } },
  );

  problems = ["first problem", "second problem"];
  const badIo = capture();
  const bad = await attempt(() => sinkProbeMain([], badIo.io, { env, probe }));
  assert.deepEqual(bad, { ok: true, value: 1 });
  assert.equal(badIo.out() + badIo.err(), "sink: first problem\nsink: second problem\n");

  const missing = join(mkdtempSync(join(tmpdir(), "sink-missing-")), "nope");
  const unreadableIo = capture();
  const before = calls.length;
  const unreadable = await attempt(() =>
    sinkProbeMain([], unreadableIo.io, { env: { ...env, STACK_DIR: missing }, probe }),
  );
  assert.deepEqual(unreadable, { ok: true, value: 1 });
  assert.equal(unreadableIo.err(), "sink: the state directory is unreadable\n");
  assert.equal(calls.length, before, "an unreadable state directory runs no probe");
});
