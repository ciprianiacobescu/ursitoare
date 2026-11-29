// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import { createServer } from "node:http";
import type { ServerResponse } from "node:http";
import type { AddressInfo, Socket } from "node:net";

export interface RecordedRequest {
  method: string;
  path: string;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

export interface FakeAdminOptions {
  adminUser?: string;
  adminPassword: string;
  groups?: readonly string[];
  organizations?: readonly { alias: string; members?: readonly string[] }[];
  users?: readonly { username: string; groups?: readonly string[] }[];
  clients?: readonly string[];
  missingRealm?: boolean;
  failOn?: { method: string; path: string; status: number };
  hang?: boolean;
}

export interface FakeAdminSnapshot {
  groups: string[];
  organizations: { alias: string; members: string[] }[];
  users: {
    username: string;
    groups: string[];
    password: string | null;
    email: string | null;
    firstName: string | null;
    lastName: string | null;
  }[];
  clients: {
    clientId: string;
    secret: string | null;
    serviceAccounts: boolean;
    standardFlow: boolean;
    audiences: string[];
  }[];
}

export interface FakeAdmin {
  url: string;
  token: string;
  requests: readonly RecordedRequest[];
  snapshot(): FakeAdminSnapshot;
  close(): Promise<void>;
}

const TOKEN = "tok-fake-admin-0001";
const REALM_PREFIX = "/admin/realms/ursitoare";

interface StoredGroup { id: string; name: string }
interface StoredUser {
  id: string;
  username: string;
  groups: string[];
  password: string | null;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
}
interface StoredOrg { id: string; alias: string; members: string[] }
interface StoredClient { id: string; clientId: string; secret: string | null; serviceAccounts: boolean; standardFlow: boolean; audiences: string[] }

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

export async function startFakeAdmin(opts: FakeAdminOptions): Promise<FakeAdmin> {
  const adminUser = opts.adminUser ?? "admin";
  let counter = 0;
  const nextId = (prefix: string): string => {
    counter += 1;
    return `${prefix}-${String(counter).padStart(4, "0")}`;
  };

  const groups: StoredGroup[] = [];
  const users: StoredUser[] = [];
  const orgs: StoredOrg[] = [];
  const clients: StoredClient[] = [];

  for (const name of opts.groups ?? ["ursitoare-admins", "ursitoare-authors", "team-default"]) {
    groups.push({ id: nextId("grp"), name });
  }
  for (const u of opts.users ?? [{ username: "owner", groups: ["ursitoare-admins", "ursitoare-authors", "team-default"] }]) {
    users.push({ id: nextId("usr"), username: u.username, groups: [...(u.groups ?? [])], password: null, email: null, firstName: null, lastName: null });
  }
  for (const o of opts.organizations ?? [{ alias: "home", members: ["owner"] }]) {
    orgs.push({ id: nextId("org"), alias: o.alias, members: [...(o.members ?? [])] });
  }
  for (const clientId of opts.clients ?? ["ursitoare-engine", "ursitoare-mcp"]) {
    clients.push({ id: nextId("cli"), clientId, secret: null, serviceAccounts: false, standardFlow: true, audiences: [] });
  }

  const requests: RecordedRequest[] = [];
  const sockets = new Set<Socket>();

  const send = (res: ServerResponse, status: number, body?: unknown, headers: Record<string, string> = {}): void => {
    if (body === undefined) {
      res.writeHead(status, headers);
      res.end();
      return;
    }
    res.writeHead(status, { "content-type": "application/json", ...headers });
    res.end(JSON.stringify(body));
  };

  const route = (method: string, path: string, rawBody: string, res: ServerResponse): void => {
    const sub = path.slice(REALM_PREFIX.length);
    const parts = sub.split("/").filter((p) => p !== "");
    const collection = parts[0];
    const parsed = (): unknown => {
      try {
        return JSON.parse(rawBody) as unknown;
      } catch {
        return undefined;
      }
    };
    const created = (id: string): void => send(res, 201, undefined, { location: `${REALM_PREFIX}/${collection}/${id}` });

    if (method === "GET") {
      if (parts.length === 1) {
        if (collection === "groups") return send(res, 200, groups.map((g) => ({ id: g.id, name: g.name, path: `/${g.name}` })));
        if (collection === "organizations") return send(res, 200, orgs.map((o) => ({ id: o.id, alias: o.alias, name: o.alias })));
        if (collection === "users") return send(res, 200, users.map((u) => ({ id: u.id, username: u.username })));
        if (collection === "clients") return send(res, 200, clients.map((c) => ({ id: c.id, clientId: c.clientId })));
      }
      if (parts.length === 3 && collection === "organizations" && parts[2] === "members") {
        const org = orgs.find((o) => o.id === parts[1]);
        if (!org) return send(res, 404);
        return send(res, 200, org.members.map((m) => ({ id: users.find((u) => u.username === m)?.id ?? m, username: m })));
      }
      if (parts.length === 3 && collection === "users" && parts[2] === "groups") {
        const user = users.find((u) => u.id === parts[1]);
        if (!user) return send(res, 404);
        return send(res, 200, user.groups.map((name) => ({ id: groups.find((g) => g.name === name)?.id ?? name, name, path: `/${name}` })));
      }
      return send(res, 404);
    }

    if (method === "POST" && parts.length === 1) {
      const body = asRecord(parsed());
      if (collection === "groups") {
        const name = asString(body["name"]);
        if (name === null) return send(res, 400);
        if (groups.some((g) => g.name === name)) return send(res, 409);
        const id = nextId("grp");
        groups.push({ id, name });
        return created(id);
      }
      if (collection === "organizations") {
        const alias = asString(body["alias"]);
        if (alias === null) return send(res, 400);
        if (orgs.some((o) => o.alias === alias)) return send(res, 409);
        const id = nextId("org");
        orgs.push({ id, alias, members: [] });
        return created(id);
      }
      if (collection === "clients") {
        const clientId = asString(body["clientId"]);
        if (clientId === null) return send(res, 400);
        if (clients.some((c) => c.clientId === clientId)) return send(res, 409);
        const mappers = Array.isArray(body["protocolMappers"]) ? (body["protocolMappers"] as unknown[]) : [];
        const audiences: string[] = [];
        for (const m of mappers) {
          const audience = asString(asRecord(asRecord(m)["config"])["included.custom.audience"]);
          if (audience !== null) audiences.push(audience);
        }
        const id = nextId("cli");
        clients.push({
          id,
          clientId,
          secret: asString(body["secret"]),
          serviceAccounts: body["serviceAccountsEnabled"] === true,
          standardFlow: body["standardFlowEnabled"] === true,
          audiences,
        });
        return created(id);
      }
      if (collection === "users") {
        const username = asString(body["username"]);
        if (username === null) return send(res, 400);
        if (users.some((u) => u.username === username)) return send(res, 409);
        const paths = Array.isArray(body["groups"]) ? (body["groups"] as unknown[]) : [];
        const names: string[] = [];
        for (const p of paths) {
          const name = typeof p === "string" ? p.replace(/^\//, "") : "";
          if (!groups.some((g) => g.name === name)) return send(res, 400);
          names.push(name);
        }
        const creds = Array.isArray(body["credentials"]) ? (body["credentials"] as unknown[]) : [];
        const id = nextId("usr");
        users.push({
          id,
          username,
          groups: names,
          password: creds.length > 0 ? asString(asRecord(creds[0])["value"]) : null,
          email: asString(body["email"]),
          firstName: asString(body["firstName"]),
          lastName: asString(body["lastName"]),
        });
        return created(id);
      }
    }

    if (method === "POST" && parts.length === 3 && collection === "organizations" && parts[2] === "members") {
      const org = orgs.find((o) => o.id === parts[1]);
      const userId = parsed();
      const user = typeof userId === "string" ? users.find((u) => u.id === userId) : undefined;
      if (!org || !user) return send(res, 404);
      if (org.members.includes(user.username)) return send(res, 409);
      org.members.push(user.username);
      return send(res, 201);
    }

    if (method === "PUT" && parts.length === 4 && collection === "users" && parts[2] === "groups") {
      const user = users.find((u) => u.id === parts[1]);
      const group = groups.find((g) => g.id === parts[3]);
      if (!user || !group) return send(res, 404);
      if (!user.groups.includes(group.name)) user.groups.push(group.name);
      return send(res, 204);
    }

    return send(res, 404);
  };

  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      const rawBody = Buffer.concat(chunks).toString("utf8");
      const url = new URL(req.url ?? "/", "http://fake");
      const method = req.method ?? "GET";
      const header = (name: string): string | null => {
        const v = req.headers[name];
        return typeof v === "string" ? v : null;
      };
      requests.push({ method, path: url.pathname, authorization: header("authorization"), contentType: header("content-type"), body: rawBody });
      if (opts.hang === true) return;

      if (url.pathname === "/realms/master/protocol/openid-connect/token" && method === "POST") {
        const form = new URLSearchParams(rawBody);
        const ok =
          form.get("grant_type") === "password" &&
          form.get("client_id") === "admin-cli" &&
          form.get("username") === adminUser &&
          form.get("password") === opts.adminPassword;
        if (!ok) return send(res, 401, { error: "invalid_grant" });
        return send(res, 200, { access_token: TOKEN, expires_in: 60, token_type: "Bearer" });
      }
      if (!url.pathname.startsWith(`${REALM_PREFIX}/`)) return send(res, 404);
      if (opts.missingRealm === true) return send(res, 404);
      if (header("authorization") !== `Bearer ${TOKEN}`) return send(res, 401);
      if (opts.failOn && opts.failOn.method === method && opts.failOn.path === url.pathname) {
        return send(res, opts.failOn.status);
      }
      route(method, url.pathname, rawBody, res);
    });
  });
  server.on("connection", (socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${address.port}`,
    token: TOKEN,
    requests,
    snapshot: () => ({
      groups: groups.map((g) => g.name),
      organizations: orgs.map((o) => ({ alias: o.alias, members: [...o.members] })),
      users: users.map((u) => ({
        username: u.username,
        groups: [...u.groups],
        password: u.password,
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
      })),
      clients: clients.map((c) => ({
        clientId: c.clientId,
        secret: c.secret,
        serviceAccounts: c.serviceAccounts,
        standardFlow: c.standardFlow,
        audiences: [...c.audiences],
      })),
    }),
    close: async () => {
      for (const s of sockets) s.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
