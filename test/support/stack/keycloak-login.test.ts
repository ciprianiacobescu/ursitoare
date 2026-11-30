import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { IncomingHttpHeaders, Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";

import { oidcApi } from "../e2e-stack/oidc-part.ts";
import { startE2eStack } from "../e2e-stack/stack.ts";
import type { E2eStack } from "../e2e-stack/stack.ts";
import { StackLoginError, signInThroughKeycloak } from "./keycloak-login.ts";
import type { StackSession } from "./keycloak-login.ts";

type Outcome<T> = { value: T } | { thrown: unknown };

async function attempt<T>(call: () => Promise<T>): Promise<Outcome<T>> {
  try {
    return { value: await call() };
  } catch (error) {
    return { thrown: error };
  }
}

function valueOf<T>(outcome: Outcome<T>): T {
  if (!("value" in outcome)) {
    const detail =
      outcome.thrown instanceof Error
        ? `${outcome.thrown.name}: ${outcome.thrown.message}`
        : String(outcome.thrown);
    assert.fail(`expected the call to resolve, but it threw ${detail}`);
  }
  return outcome.value;
}

function rejectedOf(outcome: Outcome<unknown>): unknown {
  if (!("thrown" in outcome)) {
    assert.fail("expected the call to reject");
  }
  return outcome.thrown;
}

let stack: E2eStack | undefined;

before(async () => {
  stack = await startE2eStack({ port: 0, controlPort: 0 });
});

after(async () => {
  await stack?.close();
});

function running(): E2eStack {
  assert.ok(stack !== undefined);
  return stack;
}

test("C-2acfa75f: a session from the fake OIDC on the in-process stack", async () => {
  assert.equal(typeof startE2eStack, "function");
  assert.equal(typeof oidcApi, "function");
  assert.equal(typeof signInThroughKeycloak, "function");
  assert.equal(typeof StackLoginError, "function");

  const current = running();
  const fake = oidcApi(current.handles).fake;

  const expected: ReadonlyArray<{ username: string; capability: string }> = [
    { username: "alice", capability: "test_flow" },
    { username: "bob", capability: "read_registry" },
    { username: "carol", capability: "manage_users_roles" },
    { username: "mallory", capability: "test_flow" },
  ];

  const sessions: Record<string, StackSession> = {};
  for (const { username, capability } of expected) {
    const outcome = await attempt(() =>
      signInThroughKeycloak({
        engineOrigin: current.url,
        username,
        password: fake.passwordOf(username),
      }),
    );
    const session = valueOf(outcome);
    sessions[username] = session;
    assert.match(session.cookie, /^ursitoare_session=[A-Za-z0-9_-]+$/);
    assert.match(session.csrfToken, /^[A-Za-z0-9_-]{43}$/);
    assert.ok(session.capabilities.includes(capability), `${username} holds ${capability}`);
  }

  const carol = sessions.carol;
  assert.ok(carol !== undefined);

  const firstMe = valueOf(await attempt(() => carol.request("GET", "/api/v1/me")));
  assert.equal(firstMe.status, 200);
  const firstToken = (firstMe.body as { csrfToken?: unknown }).csrfToken;
  assert.equal(typeof firstToken, "string");

  const secondMe = valueOf(await attempt(() => carol.request("GET", "/api/v1/me")));
  assert.equal(secondMe.status, 200);
  const secondToken = (secondMe.body as { csrfToken?: unknown }).csrfToken;
  assert.equal(typeof secondToken, "string");
  assert.notEqual(firstToken, secondToken);
  assert.equal(carol.csrfToken, secondToken);

  const created = valueOf(
    await attempt(() => carol.request("POST", "/api/v1/teams", { teamId: "t-probe" })),
  );
  assert.deepEqual(created, { status: 201, body: { teamId: "t-probe" } });

  const missing = valueOf(await attempt(() => carol.request("GET", "/api/v1/nope")));
  assert.equal(missing.status, 404);
  assert.equal((missing.body as { error?: { code?: string } }).error?.code, "NOT_FOUND");

  const failures: ReadonlyArray<{
    label: string;
    call: () => Promise<unknown>;
    message: string;
  }> = [
    {
      label: "wrong password",
      call: () =>
        signInThroughKeycloak({ engineOrigin: current.url, username: "carol", password: "wrong" }),
      message: "the provider refused the credentials",
    },
    {
      label: "unknown user",
      call: () =>
        signInThroughKeycloak({ engineOrigin: current.url, username: "nobody", password: "pw" }),
      message: "the provider refused the credentials",
    },
    {
      label: "unreachable engine",
      call: () =>
        signInThroughKeycloak({
          engineOrigin: "http://127.0.0.1:1",
          username: "carol",
          password: fake.passwordOf("carol"),
        }),
      message: "sign-in step login could not be sent",
    },
  ];

  for (const failure of failures) {
    const thrown = rejectedOf(await attempt(failure.call));
    assert.ok(thrown instanceof StackLoginError, `${failure.label} rejects StackLoginError`);
    assert.equal(thrown.code, "STACK_LOGIN_FAILED");
    assert.equal(thrown.message, failure.message);
  }
});

type Row = "F1" | "F2" | "F3" | "F4" | "F5" | "F6" | "F7";

interface TeamRequest {
  method: string;
  path: string;
  headers: IncomingHttpHeaders;
  body: string;
}

interface SignInServers {
  engineOrigin: string;
  providerOrigin: string;
  teamRequests: TeamRequest[];
  close(): Promise<void>;
}

function formMarkup(row: Row, action: string): string {
  const escaped = action.replaceAll("&", "&amp;");
  const username = '<input id="username" name="username" type="text">';
  const password = '<input id="password" name="password" type="password">';
  switch (row) {
    case "F2":
      return `<form id="kc-form-login" method="post" action="${escaped}">${username}${password}</form>`;
    case "F3":
      return `<form id="kc-form-login" onsubmit="login.disabled = true; return true;" action="${escaped}" method="post">${username}</form>`;
    case "F4":
      return "<p>maintenance</p>";
    case "F1":
    case "F5":
    case "F6":
    case "F7":
      return `<form id="kc-form-login" onsubmit="login.disabled = true; return true;" action="${escaped}" method="post">${username}${password}<input type="hidden" name="credentialId" value="c1"></form>`;
  }
}

function closeServer(server: Server): Promise<void> {
  return new Promise<void>((resolve) => {
    server.closeAllConnections();
    server.close(() => resolve());
  });
}

async function listen(server: Server): Promise<number> {
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      server.off("error", reject);
      resolve();
    });
  });
  const address = server.address() as AddressInfo;
  return address.port;
}

async function startSignInServers(row: Row): Promise<SignInServers> {
  const teamRequests: TeamRequest[] = [];
  let providerOrigin = "";
  let engineOrigin = "";

  const provider = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://provider");
    if (request.method === "GET" && url.pathname === "/auth") {
      const action = `${providerOrigin}/login-actions/authenticate?session_code=s1&execution=e1&tab_id=t1`;
      response.writeHead(200, {
        "content-type": "text/html; charset=utf-8",
        "set-cookie": ["AUTH_SESSION_ID=abc; Path=/", "KC_RESTART=zzz; Path=/"],
      });
      response.end(`<!doctype html><html><body>${formMarkup(row, action)}</body></html>`);
      return;
    }
    if (request.method === "POST" && url.pathname === "/login-actions/authenticate") {
      const cookie = request.headers.cookie ?? "";
      const cookiesOk =
        cookie.includes("AUTH_SESSION_ID=abc") && cookie.includes("KC_RESTART=zzz");
      const queryOk =
        url.searchParams.get("execution") === "e1" && url.searchParams.get("tab_id") === "t1";
      if (!cookiesOk || !queryOk) {
        response.writeHead(400);
        response.end();
        return;
      }
      const chunks: Buffer[] = [];
      request.on("data", (chunk: Buffer) => chunks.push(chunk));
      request.on("end", () => {
        const form = new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
        const password = form.get("password") ?? "";
        if (password !== "pw-ok") {
          const action = `${providerOrigin}/login-actions/authenticate?session_code=s1&execution=e1&tab_id=t1`;
          response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
          response.end(`<!doctype html><html><body>${formMarkup(row, action)}</body></html>`);
          return;
        }
        let location: string;
        if (row === "F5") {
          location = `${providerOrigin}/elsewhere`;
        } else if (row === "F6") {
          location = `${engineOrigin}/auth/oidc/callback?code=c1&state=s&x=refuse`;
        } else {
          location = `${engineOrigin}/auth/oidc/callback?code=c1&state=s`;
        }
        response.writeHead(302, { location });
        response.end();
      });
      return;
    }
    response.writeHead(404);
    response.end();
  });

  const engine = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://engine");
    if (request.method === "GET" && url.pathname === "/auth/oidc/login") {
      response.writeHead(302, {
        location: `${providerOrigin}/auth?client_id=x`,
        "set-cookie": "ursitoare_login=L1; Path=/auth/oidc",
      });
      response.end();
      return;
    }
    if (request.method === "GET" && url.pathname === "/auth/oidc/callback") {
      const cookie = request.headers.cookie ?? "";
      if (!cookie.includes("ursitoare_login=L1") || url.searchParams.get("x") === "refuse") {
        response.writeHead(302, { location: "/sign-in?error=OIDC_LOGIN_EXPIRED" });
        response.end();
        return;
      }
      response.writeHead(302, {
        location: "/",
        "set-cookie": [
          "ursitoare_login=; Path=/auth/oidc; Max-Age=0",
          "ursitoare_session=S1; Path=/",
        ],
      });
      response.end();
      return;
    }
    if (request.method === "GET" && url.pathname === "/api/v1/me") {
      const cookie = request.headers.cookie ?? "";
      if (!cookie.includes("ursitoare_session=S1")) {
        response.writeHead(401, { "content-type": "application/json" });
        response.end(
          JSON.stringify({ error: { code: "UNAUTHENTICATED", message: "Authentication required" } }),
        );
        return;
      }
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ csrfToken: "CSRF1", capabilities: ["a"] }));
      return;
    }
    if (request.method === "POST" && url.pathname === "/api/v1/teams") {
      const chunks: Buffer[] = [];
      request.on("data", (chunk: Buffer) => chunks.push(chunk));
      request.on("end", () => {
        const body = Buffer.concat(chunks).toString("utf8");
        teamRequests.push({
          method: request.method ?? "",
          path: url.pathname,
          headers: request.headers,
          body,
        });
        response.writeHead(201, { "content-type": "application/json" });
        response.end(JSON.stringify({ echo: body, hdr: request.headers["content-type"] }));
      });
      return;
    }
    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/sign-in")) {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end("<!doctype html><html><body>engine</body></html>");
      return;
    }
    response.writeHead(404);
    response.end();
  });

  const providerPort = await listen(provider);
  providerOrigin = `http://127.0.0.1:${providerPort}`;
  const enginePort = await listen(engine);
  engineOrigin = `http://127.0.0.1:${enginePort}`;

  return {
    engineOrigin,
    providerOrigin,
    teamRequests,
    async close(): Promise<void> {
      await Promise.all([closeServer(engine), closeServer(provider)]);
    },
  };
}

test("C-1ed4fe46: the sign-in forms and refusals", async () => {
  assert.equal(typeof signInThroughKeycloak, "function");
  assert.equal(typeof StackLoginError, "function");

  for (const row of ["F1", "F2"] as const) {
    const servers = await startSignInServers(row);
    try {
      const outcome = await attempt(() =>
        signInThroughKeycloak({
          engineOrigin: servers.engineOrigin,
          username: "alice",
          password: "pw-ok",
        }),
      );
      const session = valueOf(outcome);
      assert.equal(session.cookie, "ursitoare_session=S1");
      assert.equal(session.csrfToken, "CSRF1");

      const sent = valueOf(
        await attempt(() => session.request("POST", "/api/v1/teams", { teamId: "finance" })),
      );
      assert.equal(sent.status, 201);

      const recorded = servers.teamRequests[0];
      assert.ok(recorded !== undefined, `${row} reaches the engine once`);
      assert.equal(recorded.method, "POST");
      assert.equal(recorded.path, "/api/v1/teams");
      assert.equal(recorded.headers["x-csrf-token"], "CSRF1");
      assert.equal(recorded.headers["content-type"], "application/json");
      assert.ok((recorded.headers.cookie ?? "").includes("ursitoare_session=S1"));
      assert.deepEqual(JSON.parse(recorded.body), { teamId: "finance" });
    } finally {
      await servers.close();
    }
  }

  const failures: ReadonlyArray<{ row: Row; code: string; message: string }> = [
    {
      row: "F3",
      code: "STACK_LOGIN_TWO_STEP",
      message: "the login form has no password field",
    },
    {
      row: "F4",
      code: "STACK_LOGIN_FAILED",
      message: "the provider page has no login form",
    },
    {
      row: "F5",
      code: "STACK_LOGIN_FAILED",
      message: "the provider redirected outside the engine",
    },
    {
      row: "F6",
      code: "STACK_LOGIN_FAILED",
      message: "the engine refused the sign-in",
    },
    {
      row: "F7",
      code: "STACK_LOGIN_FAILED",
      message: "the provider refused the credentials",
    },
  ];

  for (const failure of failures) {
    const servers = await startSignInServers(failure.row);
    try {
      const password = failure.row === "F7" ? "bad" : "pw-ok";
      const thrown = rejectedOf(
        await attempt(() =>
          signInThroughKeycloak({
            engineOrigin: servers.engineOrigin,
            username: "alice",
            password,
          }),
        ),
      );
      assert.ok(thrown instanceof StackLoginError, `${failure.row} rejects StackLoginError`);
      assert.equal(thrown.code, failure.code, `${failure.row} code`);
      assert.equal(thrown.message, failure.message, `${failure.row} message`);
    } finally {
      await servers.close();
    }
  }
});
