// The e2e overlay merged over the hobbyist base, and the rules of overlayProblems (criteria C-5e7430ac, C-f6f4f3ca).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";

import { SECRET_FILES } from "../../../src/cli/init-secrets.ts";
import { readCompose } from "../../deploy/compose.ts";
import { mergeCompose, overlayProblems, readOverlay } from "./project.ts";

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: unknown };

interface Service {
  ports?: unknown;
  image?: string;
  profiles?: string[];
  environment?: Record<string, string>;
  extra_hosts?: unknown;
  networks?: unknown;
  volumes?: unknown;
}

interface Doc {
  name?: string;
  services: Record<string, Service>;
  secrets: Record<string, { file: string; name?: string }>;
}

const NAME_TEXT = "name: project is not ursitoare-e2e";
const SERVICES_MISSING = ["ursitoare", "owner-job", "keycloak", "mintkey-proxy", "fakes", "runner"];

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

function merged(): Doc {
  assert.equal(existsSync("deploy/compose.e2e.yaml"), true, "deploy/compose.e2e.yaml exists");
  const base = valueOf(attempt(() => readCompose()));
  const overlay = valueOf(attempt(() => readOverlay()));
  return valueOf(attempt(() => mergeCompose(base, overlay))) as Doc;
}

function svc(doc: Doc, name: string): Service {
  const service = doc.services[name];
  if (service === undefined) {
    assert.fail(`service ${name} is missing from the merged document`);
  }
  return service;
}

function env(doc: Doc, name: string): Record<string, string> {
  const environment = svc(doc, name).environment;
  if (environment === undefined) {
    assert.fail(`service ${name} has no environment`);
  }
  return environment;
}

function problemsOf(doc: unknown): string[] {
  return valueOf(attempt(() => overlayProblems(doc)));
}

function edited(edit: (doc: Doc) => void): Doc {
  const doc = structuredClone(merged());
  edit(doc);
  return doc;
}

function configShaped(doc: Doc): Doc {
  const copy = structuredClone(doc);
  for (const service of Object.values(copy.services)) {
    if (Array.isArray(service.networks)) {
      service.networks = Object.fromEntries((service.networks as string[]).map((n) => [n, null]));
    }
  }
  const proxy = svc(copy, "mintkey-proxy");
  proxy.extra_hosts = { "loopback-canary.fake.test": ["127.0.0.1"] };
  proxy.volumes = [
    { type: "volume", source: "proxy-wal", target: "/var/lib/mintkey" },
    { type: "bind", source: "/repo/.stack-e2e/ca", target: "/etc/ursitoare-test-ca", read_only: true },
  ];
  for (const [secretName, secret] of Object.entries(copy.secrets)) {
    secret.name = `ursitoare-e2e_${secretName}`;
    secret.file = `/repo/.stack-e2e/secrets/${secretName}`;
  }
  svc(copy, "runner").profiles = ["runner"];
  copy.name = "ursitoare-e2e";
  return copy;
}

test("C-5e7430ac the committed overlay merged", () => {
  assert.equal(typeof readOverlay, "function");
  assert.equal(typeof mergeCompose, "function");
  assert.equal(typeof overlayProblems, "function");

  const doc = merged();
  assert.deepEqual(problemsOf(doc), []);
  assert.equal(doc.name, "ursitoare-e2e");
  assert.deepEqual(Object.keys(doc.services), [
    "ursitoare",
    "owner-job",
    "postgres",
    "keycloak",
    "mintkey-broker",
    "mintkey-proxy",
    "mintkey-vault",
    "fakes",
    "runner",
  ]);
  for (const [name, service] of Object.entries(doc.services)) {
    assert.equal("ports" in service, false, `${name} publishes no port`);
  }
  const names = SECRET_FILES.map((f) => f.name);
  assert.deepEqual(Object.keys(doc.secrets), names);
  for (const name of names) {
    assert.equal(doc.secrets[name]?.file, `../.stack-e2e/secrets/${name}`);
  }
});

test("C-f6f4f3ca overlayProblems names the broken", () => {
  assert.equal(typeof overlayProblems, "function");

  const rows: ReadonlyArray<readonly [string, (doc: Doc) => void, string]> = [
    ["O1", (d) => void (d.name = "ursitoare"), NAME_TEXT],
    ["O2", (d) => void (svc(d, "ursitoare").ports = ["127.0.0.1:8080:8080"]), "ursitoare: publishes a port"],
    ["O3", (d) => void (env(d, "runner").E2E_PROFILE = "fake"), "runner: E2E_PROFILE is not stack"],
    ["O4", (d) => void delete svc(d, "runner").profiles, "runner: profile runner is missing"],
    [
      "O5",
      (d) => {
        const networks = svc(d, "fakes").networks as { egress: { aliases: string[] } };
        networks.egress.aliases.pop();
      },
      "fakes: alias echo.fake.test is missing on egress",
    ],
    [
      "O6",
      (d) => void (svc(d, "mintkey-proxy").networks = ["mintkey", "egress", "app"]),
      "mintkey-proxy: networks are not exactly mintkey and egress",
    ],
    [
      "O7",
      (d) => void delete env(d, "mintkey-proxy").SSL_CERT_DIR,
      "mintkey-proxy: SSL_CERT_DIR is not /etc/ursitoare-test-ca",
    ],
    [
      "O8",
      (d) => void delete svc(d, "mintkey-proxy").extra_hosts,
      "mintkey-proxy: extra_hosts lacks loopback-canary.fake.test",
    ],
    [
      "O9",
      (d) => void (svc(d, "ursitoare").image = "ursitoare/ursitoare:local"),
      "ursitoare: image is not ursitoare/ursitoare:e2e",
    ],
    [
      "O10",
      (d) => void (svc(d, "owner-job").image = "ursitoare/ursitoare:local"),
      "owner-job: image is not ursitoare/ursitoare:e2e",
    ],
    [
      "O11",
      (d) => void (env(d, "owner-job").OWNER_JOB_TENANT_NAME = "Home"),
      "owner-job: OWNER_JOB_TENANT_NAME is not E2E tenant",
    ],
    [
      "O12",
      (d) => {
        const kek = d.secrets.kek;
        if (kek === undefined) {
          assert.fail("secret kek is missing");
        }
        kek.file = "../deploy/secrets/kek";
      },
      "secrets: kek does not read .stack-e2e/secrets/kek",
    ],
  ];
  for (const [row, edit, text] of rows) {
    assert.deepEqual(problemsOf(edited(edit)), [text], row);
  }

  const fixture = configShaped(merged());
  assert.deepEqual(problemsOf(fixture), [], "the config-shaped fixture is clean");
  const kek = fixture.secrets.kek;
  if (kek === undefined) {
    assert.fail("secret kek is missing");
  }
  kek.file = "/repo/deploy/secrets/kek";
  assert.deepEqual(problemsOf(fixture), ["secrets: kek does not read .stack-e2e/secrets/kek"], "O13");

  assert.deepEqual(
    problemsOf(edited((d) => void (env(d, "owner-job").OWNER_JOB_ORGANIZATION = "home"))),
    ["owner-job: OWNER_JOB_ORGANIZATION is not org-a"],
  );

  const planted = edited((d) => {
    d.name = "ursitoare";
    env(d, "keycloak").KC_URSITOARE_CLIENT_SECRET = "planted-9f2c";
    env(d, "mintkey-proxy").SSL_CERT_DIR = "planted-9f2c";
    env(d, "owner-job").OWNER_JOB_TENANT_NAME = "planted-9f2c";
  });
  const plantedProblems = problemsOf(planted);
  assert.deepEqual(plantedProblems, [
    NAME_TEXT,
    "mintkey-proxy: SSL_CERT_DIR is not /etc/ursitoare-test-ca",
    "owner-job: OWNER_JOB_TENANT_NAME is not E2E tenant",
  ]);
  assert.equal(plantedProblems.join("\n").includes("planted-9f2c"), false);

  const malformed = [
    NAME_TEXT,
    ...SERVICES_MISSING.map((n) => `services: missing ${n}`),
    ...SECRET_FILES.map((f) => `secrets: ${f.name} does not read .stack-e2e/secrets/${f.name}`),
  ];
  assert.equal(malformed.length, 22);
  for (const input of [null, [], "x"]) {
    assert.deepEqual(problemsOf(input), malformed, JSON.stringify(input));
  }
});
