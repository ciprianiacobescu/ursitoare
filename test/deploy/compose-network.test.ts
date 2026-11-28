// Only the proxy is on egress and the network and port rules hold (rows N1 to N10).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { SECRET_FILES } from "../../src/cli/init-secrets.ts";
import { composeProblems, readCompose } from "./compose.ts";
import { readRealmTemplate, realmPlaceholders } from "./realm.ts";

type Obj = Record<string, unknown>;

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: unknown };

type Row = { name: string; edit: (doc: Obj) => void; problems: string[] };

const REPO = join(import.meta.dirname, "..", "..");
const COMPOSE_FILE = join(REPO, "deploy", "compose.yaml");

const OPTS = {
  realmPlaceholders: realmPlaceholders(readRealmTemplate()),
  secretFiles: SECRET_FILES.map((file) => file.name),
};

const EXPECTED_NETWORKS: Obj = {
  front: {},
  egress: {},
  app: { internal: true },
  mintkey: { internal: true },
};

const EXPECTED_PUBLISHED = [
  "keycloak:127.0.0.1:${KEYCLOAK_HTTP_PORT:-8180}:8080",
  "ursitoare:127.0.0.1:${URSITOARE_HTTP_PORT:-8080}:8080",
];

function attempt<T>(call: () => T): Attempt<T> {
  try {
    return { ok: true, value: call() };
  } catch (error) {
    return { ok: false, thrown: error };
  }
}

function valueOf<T>(result: Attempt<T>): T {
  if (!result.ok) {
    assert.fail(`the call threw: ${String(result.thrown)}`);
  }
  return result.value;
}

function asObject(value: unknown): Obj {
  assert.equal(typeof value, "object", `expected an object, got ${typeof value}`);
  assert.notEqual(value, null);
  return value as Obj;
}

function servicesOf(doc: Obj): Record<string, Obj> {
  return asObject(doc.services) as Record<string, Obj>;
}

function serviceOf(doc: Obj, name: string): Obj {
  const service = servicesOf(doc)[name];
  assert.ok(service, `the compose file has no service ${name}`);
  return service;
}

function environmentOf(doc: Obj, name: string): Obj {
  return asObject(serviceOf(doc, name).environment);
}

function networksOf(doc: Obj): Obj {
  return asObject(doc.networks);
}

function networkNames(service: Obj): string[] {
  const networks = service.networks;
  if (Array.isArray(networks)) return networks.map((name) => String(name));
  if (typeof networks === "object" && networks !== null) return Object.keys(networks);
  return [];
}

function isInternal(network: unknown): boolean {
  return typeof network === "object" && network !== null && (network as Obj).internal === true;
}

function canLeaveHost(service: Obj, networks: Obj): boolean {
  const names = networkNames(service);
  if (names.length === 0) return true;
  return names.some((name) => !isInternal(networks[name]));
}

function portsOf(doc: Obj, name: string): unknown[] {
  const ports = serviceOf(doc, name).ports;
  assert.ok(Array.isArray(ports), `${name} has no ports list`);
  return ports;
}

function publishedPorts(doc: Obj): string[] {
  const published: string[] = [];
  for (const [name, service] of Object.entries(servicesOf(doc))) {
    const ports = service.ports;
    if (!Array.isArray(ports)) continue;
    for (const port of ports) {
      published.push(`${name}:${String(port)}`);
    }
  }
  return published.sort();
}

function clone(base: Obj): Obj {
  return structuredClone(base);
}

const ROWS: Row[] = [
  {
    name: "N1",
    edit: (doc) => {
      serviceOf(doc, "mintkey-proxy").networks = ["mintkey", "egress", "app"];
    },
    problems: ["mintkey-proxy: is on the unexpected network app"],
  },
  {
    name: "N2",
    edit: (doc) => {
      environmentOf(doc, "mintkey-proxy").DATABASE_URL = "postgres://x@postgres/y";
    },
    problems: ["mintkey-proxy: has the database variable DATABASE_URL"],
  },
  {
    name: "N3",
    edit: (doc) => {
      const networks = serviceOf(doc, "ursitoare").networks;
      assert.ok(Array.isArray(networks));
      networks.push("egress");
    },
    problems: ["ursitoare: is on the unexpected network egress"],
  },
  {
    name: "N4",
    edit: (doc) => {
      serviceOf(doc, "mintkey-proxy").networks = ["mintkey"];
    },
    problems: ["mintkey-proxy: is not on the network egress"],
  },
  {
    name: "N5",
    edit: (doc) => {
      networksOf(doc).app = {};
    },
    problems: ["networks: app is not internal"],
  },
  {
    name: "N6",
    edit: (doc) => {
      networksOf(doc).egress = { internal: true };
    },
    problems: ["networks: egress is internal"],
  },
  {
    name: "N7",
    edit: (doc) => {
      portsOf(doc, "ursitoare").push("127.0.0.1:8090:8090");
    },
    problems: ["ursitoare: publishes 127.0.0.1:8090:8090"],
  },
  {
    name: "N8",
    edit: (doc) => {
      serviceOf(doc, "ursitoare").ports = ["8080:8080"];
    },
    problems: [
      "ursitoare: publishes 8080:8080",
      "ursitoare: does not publish 127.0.0.1:${URSITOARE_HTTP_PORT:-8080}:8080",
    ],
  },
  {
    name: "N9",
    edit: (doc) => {
      portsOf(doc, "keycloak").push("127.0.0.1:9000:9000");
    },
    problems: ["keycloak: publishes 127.0.0.1:9000:9000"],
  },
  {
    name: "N10",
    edit: (doc) => {
      serviceOf(doc, "mintkey-vault").ports = ["8084:8084"];
    },
    problems: ["mintkey-vault: publishes 8084:8084"],
  },
];

test("C-6caa0f20 only the proxy is on egress and the network rules hold", () => {
  assert.equal(typeof readCompose, "function");
  assert.equal(typeof composeProblems, "function");

  const parsed = attempt(() => readCompose());
  assert.equal(existsSync(COMPOSE_FILE), true);
  const base = asObject(valueOf(parsed));
  const services = servicesOf(base);
  const networks = networksOf(base);

  const egressMembers = Object.entries(services)
    .filter(([, service]) => networkNames(service).includes("egress"))
    .map(([name]) => name)
    .sort();
  assert.deepEqual(egressMembers, ["mintkey-proxy"]);

  const ableToLeave = Object.entries(services)
    .filter(([, service]) => canLeaveHost(service, networks))
    .map(([name]) => name)
    .sort();
  assert.deepEqual(ableToLeave, ["keycloak", "mintkey-proxy", "ursitoare"]);

  assert.deepEqual(networks, EXPECTED_NETWORKS);

  assert.deepEqual(publishedPorts(base), EXPECTED_PUBLISHED);
  assert.equal(
    publishedPorts(base).some((port) => port.includes("8090")),
    false,
    "no service publishes port 8090",
  );
  assert.equal(environmentOf(base, "ursitoare").URSITOARE_INTERNAL_PORT, "8090");

  const proxyJson = JSON.stringify(serviceOf(base, "mintkey-proxy"));
  assert.equal(proxyJson.includes("DATABASE"), false);

  for (const row of ROWS) {
    const doc = clone(base);
    row.edit(doc);
    const reported = attempt(() => composeProblems(doc, OPTS));
    const problems = valueOf(reported);
    assert.deepEqual(
      problems,
      row.problems,
      `${row.name}: expected ${JSON.stringify(row.problems)}, got ${JSON.stringify(problems)}`,
    );
  }
});
