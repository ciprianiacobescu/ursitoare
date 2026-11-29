// The committed compose file and one mutation per rule (rows C1 to C24).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { SECRET_FILES } from "../../src/cli/init-secrets.ts";
import {
  COMPOSE_PATH,
  MINTKEY_DIGESTS,
  ONE_SHOT_SERVICES,
  STACK_LIMITS,
  STACK_SERVICES,
  composeProblems,
  readCompose,
} from "./compose.ts";
import { readRealmTemplate, realmPlaceholders } from "./realm.ts";

type Obj = Record<string, unknown>;

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: unknown };

type Row = { name: string; edit: (doc: Obj) => void; problem: string };

const REPO = join(import.meta.dirname, "..", "..");
const COMPOSE_FILE = join(REPO, "deploy", "compose.yaml");

const EXPECTED_SERVICES = [
  "keycloak",
  "mintkey-broker",
  "mintkey-proxy",
  "mintkey-vault",
  "owner-job",
  "postgres",
  "ursitoare",
];

const EXPECTED_STACK_SERVICES = [
  "ursitoare",
  "postgres",
  "keycloak",
  "mintkey-broker",
  "mintkey-proxy",
  "mintkey-vault",
];

const EXPECTED_LIMITS: Record<string, string> = {
  ursitoare: "512m",
  postgres: "512m",
  keycloak: "768m",
  "mintkey-broker": "128m",
  "mintkey-proxy": "128m",
  "mintkey-vault": "320m",
};

const EXPECTED_IMAGES: Record<string, string> = {
  keycloak:
    "quay.io/keycloak/keycloak:26.8.1@sha256:3f3c5f8e03c614774b4bd9173b88391fefa4153bfc010d8012d59ad825377332",
  "mintkey-broker":
    "ghcr.io/welikecode/mintkey-broker:sha-8766937@sha256:f38871ef0555d5c3213de5d562f57b51de817b606a5b1005d43e5aad53ad0e5d",
  "mintkey-proxy":
    "ghcr.io/welikecode/mintkey-proxy-plugin:sha-8766937@sha256:290571d9f98d155384367401fafb270de83d9fee4fa91f40594307f45b8c9305",
  "mintkey-vault":
    "ghcr.io/welikecode/mintkey-vault-adapter:sha-8766937@sha256:45fd9f1c27f1b84016032508ef51f2e1abcf9af9292bfb8c7add544ff479eb35",
};

const EXPECTED_DIGESTS: Record<string, string> = {
  keycloak: "sha256:3f3c5f8e03c614774b4bd9173b88391fefa4153bfc010d8012d59ad825377332",
  "mintkey-broker": "sha256:f38871ef0555d5c3213de5d562f57b51de817b606a5b1005d43e5aad53ad0e5d",
  "mintkey-proxy": "sha256:290571d9f98d155384367401fafb270de83d9fee4fa91f40594307f45b8c9305",
  "mintkey-vault": "sha256:45fd9f1c27f1b84016032508ef51f2e1abcf9af9292bfb8c7add544ff479eb35",
};

const POSTGRES_IMAGE =
  "postgres:18@sha256:c699303802144847d238196173655dbbecf7a96aeca1565f2b02eb671a1f0b6b";

const OPTS = {
  realmPlaceholders: realmPlaceholders(readRealmTemplate()),
  secretFiles: SECRET_FILES.map((file) => file.name),
};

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

function servicesOf(doc: unknown): Record<string, Obj> {
  return asObject(asObject(doc).services) as Record<string, Obj>;
}

function serviceOf(doc: unknown, name: string): Obj {
  const service = servicesOf(doc)[name];
  assert.ok(service, `the compose file has no service ${name}`);
  return service;
}

function environmentOf(doc: unknown, name: string): Obj {
  return asObject(serviceOf(doc, name).environment);
}

function clone(base: Obj): Obj {
  return structuredClone(base);
}

const ROWS: Row[] = [
  {
    name: "C1",
    edit: (doc) => {
      servicesOf(doc).extra = { image: "x:1" };
    },
    problem: "services: unexpected extra",
  },
  {
    name: "C2",
    edit: (doc) => {
      delete servicesOf(doc)["mintkey-broker"];
    },
    problem: "services: missing mintkey-broker",
  },
  {
    name: "C3",
    edit: (doc) => {
      serviceOf(doc, "postgres").container_name = "pg";
    },
    problem: "postgres: container_name is set",
  },
  {
    name: "C4",
    edit: (doc) => {
      serviceOf(doc, "keycloak").restart = "always";
    },
    problem: "keycloak: restart is not unless-stopped",
  },
  {
    name: "C5",
    edit: (doc) => {
      delete serviceOf(doc, "mintkey-vault").healthcheck;
    },
    problem: "mintkey-vault: no healthcheck",
  },
  {
    name: "C6",
    edit: (doc) => {
      serviceOf(doc, "keycloak").mem_limit = "1g";
    },
    problem: "keycloak: mem_limit is 1g, expected 768m",
  },
  {
    name: "C7",
    edit: (doc) => {
      environmentOf(doc, "mintkey-vault").GOMEMLIMIT = "300MiB";
    },
    problem: "mintkey-vault: GOMEMLIMIT is 300MiB, expected 256MiB",
  },
  {
    name: "C8",
    edit: (doc) => {
      serviceOf(doc, "mintkey-proxy").image =
        "ghcr.io/welikecode/mintkey-proxy-plugin:sha-8766937@sha256:" + "0".repeat(64);
    },
    problem: "mintkey-proxy: image is not the pinned reference",
  },
  {
    name: "C9",
    edit: (doc) => {
      serviceOf(doc, "keycloak").image = "quay.io/keycloak/keycloak:26.8.1";
    },
    problem: "keycloak: image is not the pinned reference",
  },
  {
    name: "C10",
    edit: (doc) => {
      serviceOf(doc, "mintkey-vault").image = "ghcr.io/welikecode/mintkey-vault-adapter:latest";
    },
    problem: "mintkey-vault: image uses a moving tag",
  },
  {
    name: "C11",
    edit: (doc) => {
      serviceOf(doc, "postgres").image = "postgres:18";
    },
    problem: "postgres: image is not postgres:18 pinned by a sha256 digest",
  },
  {
    name: "C12",
    edit: (doc) => {
      environmentOf(doc, "mintkey-broker").MINTKEY_ENV = "development";
    },
    problem: "mintkey-broker: MINTKEY_ENV is not production",
  },
  {
    name: "C13",
    edit: (doc) => {
      delete environmentOf(doc, "keycloak").KC_URSITOARE_FIRST_PASSWORD;
    },
    problem: "keycloak: environment lacks KC_URSITOARE_FIRST_PASSWORD",
  },
  {
    name: "C14",
    edit: (doc) => {
      asObject(serviceOf(doc, "postgres").healthcheck).test = [
        "CMD",
        "pg_isready",
        "-U",
        "postgres",
      ];
    },
    problem: "postgres: healthcheck does not use -h 127.0.0.1",
  },
  {
    name: "C15",
    edit: (doc) => {
      const depends = asObject(serviceOf(doc, "ursitoare").depends_on);
      asObject(depends["owner-job"]).condition = "service_started";
    },
    problem: "ursitoare: depends_on owner-job is not service_completed_successfully",
  },
  {
    name: "C16",
    edit: (doc) => {
      environmentOf(doc, "ursitoare").URSITOARE_HOST = "127.0.0.1";
    },
    problem: "ursitoare: URSITOARE_HOST is not 0.0.0.0",
  },
  {
    name: "C17",
    edit: (doc) => {
      delete environmentOf(doc, "ursitoare").URSITOARE_AUDIT_SINK;
    },
    problem: "ursitoare: URSITOARE_AUDIT_SINK is not enabled",
  },
  {
    name: "C18",
    edit: (doc) => {
      serviceOf(doc, "ursitoare").environment = ["URSITOARE_HOST=0.0.0.0"];
    },
    problem: "ursitoare: environment must be a map",
  },
  {
    name: "C19",
    edit: (doc) => {
      environmentOf(doc, "keycloak").KC_URSITOARE_CLIENT_SECRET = "${KC_URSITOARE_CLIENT_SECRET}";
    },
    problem:
      "keycloak: KC_URSITOARE_CLIENT_SECRET is not ${KC_URSITOARE_CLIENT_SECRET:?message}",
  },
  {
    name: "C20",
    edit: (doc) => {
      environmentOf(doc, "keycloak").KC_URSITOARE_FIRST_USER = "${KC_URSITOARE_FIRST_USER:-owner}";
    },
    problem: "keycloak: KC_URSITOARE_FIRST_USER is not ${KC_URSITOARE_FIRST_USER:?message}",
  },
  {
    name: "C21",
    edit: (doc) => {
      environmentOf(doc, "keycloak").KC_URSITOARE_FIRST_PASSWORD = "x";
    },
    problem: "keycloak: KC_URSITOARE_FIRST_PASSWORD is not ${KC_URSITOARE_FIRST_PASSWORD:?message}",
  },
  {
    name: "C22",
    edit: (doc) => {
      environmentOf(doc, "ursitoare").PW = "${KC_URSITOARE_FIRST_PASSWORD:-x}";
    },
    problem: "ursitoare: PW reads KC_URSITOARE_FIRST_PASSWORD without :?",
  },
  {
    name: "C23",
    edit: (doc) => {
      serviceOf(doc, "mintkey-proxy").volumes = [];
    },
    problem: "mintkey-proxy: does not mount proxy-wal:/var/lib/mintkey",
  },
  {
    name: "C24",
    edit: (doc) => {
      delete asObject(doc.volumes)["vault-data"];
    },
    problem: "volumes: missing vault-data",
  },
];

test("C-171447eb the committed compose file names seven services and answers no problems", () => {
  assert.equal(typeof readCompose, "function");
  assert.equal(typeof composeProblems, "function");

  const parsed = attempt(() => readCompose());
  assert.equal(existsSync(COMPOSE_FILE), true);
  const doc = valueOf(parsed);
  const reported = attempt(() => composeProblems(doc, OPTS));

  assert.equal(COMPOSE_PATH, "deploy/compose.yaml");
  assert.equal(asObject(doc).name, "ursitoare");
  assert.deepEqual(Object.keys(servicesOf(doc)).sort(), EXPECTED_SERVICES);
  assert.deepEqual([...STACK_SERVICES], EXPECTED_STACK_SERVICES);
  assert.deepEqual([...ONE_SHOT_SERVICES], ["owner-job"]);
  assert.deepEqual(valueOf(reported), []);
});

test("C-171447eb the compose limits and digests are the pinned table", () => {
  assert.equal(typeof readCompose, "function");

  const parsed = attempt(() => readCompose());
  assert.equal(existsSync(COMPOSE_FILE), true);
  const doc = valueOf(parsed);

  assert.deepEqual(STACK_LIMITS, EXPECTED_LIMITS);
  const limits: Record<string, unknown> = {};
  for (const name of Object.keys(EXPECTED_LIMITS)) {
    limits[name] = serviceOf(doc, name).mem_limit;
  }
  assert.deepEqual(limits, EXPECTED_LIMITS);

  assert.deepEqual(MINTKEY_DIGESTS, EXPECTED_DIGESTS);
  for (const [name, image] of Object.entries(EXPECTED_IMAGES)) {
    assert.equal(serviceOf(doc, name).image, image);
  }
  assert.equal(serviceOf(doc, "postgres").image, POSTGRES_IMAGE);

  for (const name of ["mintkey-broker", "mintkey-proxy", "mintkey-vault"]) {
    assert.equal(environmentOf(doc, name).MINTKEY_ENV, "production");
  }
  assert.equal(environmentOf(doc, "mintkey-broker").GOMEMLIMIT, "100MiB");
  assert.equal(environmentOf(doc, "mintkey-proxy").GOMEMLIMIT, "100MiB");
  assert.equal(environmentOf(doc, "mintkey-vault").GOMEMLIMIT, "256MiB");
});

test("C-171447eb every edited copy reports its row problem", () => {
  assert.equal(typeof readCompose, "function");
  assert.equal(typeof composeProblems, "function");

  const parsed = attempt(() => readCompose());
  assert.equal(existsSync(COMPOSE_FILE), true);
  const base = asObject(valueOf(parsed));

  for (const row of ROWS) {
    const doc = clone(base);
    row.edit(doc);
    const reported = attempt(() => composeProblems(doc, OPTS));
    const problems = valueOf(reported);
    assert.ok(
      problems.includes(row.problem),
      `${row.name}: expected ${row.problem}, got ${JSON.stringify(problems)}`,
    );
  }
});

test("C-171447eb a non-record compose document reports missing services and a wrong name", () => {
  assert.equal(typeof composeProblems, "function");

  for (const input of [null, "x", [], { services: "x" }]) {
    const reported = attempt(() => composeProblems(input, OPTS));
    const problems = valueOf(reported);
    assert.ok(
      problems.includes("services: missing ursitoare"),
      `expected a missing ursitoare problem, got ${JSON.stringify(problems)}`,
    );
    assert.ok(
      problems.includes("name: project name is not ursitoare"),
      `expected a wrong project name problem, got ${JSON.stringify(problems)}`,
    );
  }
});
