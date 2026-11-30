// The idp-external overlay removes Keycloak and points the stack at an external issuer (rows I1 to I6).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { idpExternalProblems, readCompose } from "./compose.ts";

type Obj = Record<string, unknown>;

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: unknown };

type Row = { name: string; edit: (base: Obj, overlay: Obj) => void; problems: string[] };

const REPO = join(import.meta.dirname, "..", "..");
const BASE_FILE = join(REPO, "deploy", "compose.yaml");
const OVERLAY_FILE = join(REPO, "deploy", "compose.idp-external.yaml");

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

function clone(base: Obj): Obj {
  return structuredClone(base);
}

const ROWS: Row[] = [
  {
    name: "I1 Keycloak kept",
    edit: (_base, overlay) => {
      delete servicesOf(overlay).keycloak;
    },
    problems: ["idp-external: keycloak is not removed"],
  },
  {
    name: "I2 the back-channel kept",
    edit: (_base, overlay) => {
      delete environmentOf(overlay, "ursitoare").URSITOARE_OIDC_BACKCHANNEL_URL;
    },
    problems: ["idp-external: the engine keeps a back-channel"],
  },
  {
    name: "I3 the engine issuer left alone",
    edit: (_base, overlay) => {
      delete environmentOf(overlay, "ursitoare").URSITOARE_OIDC_ISSUER;
    },
    problems: ["idp-external: the engine's issuer is not EXTERNAL_OIDC_ISSUER"],
  },
  {
    name: "I4 the owner job issuer left alone",
    edit: (_base, overlay) => {
      environmentOf(overlay, "owner-job").OWNER_JOB_ISSUER =
        "http://localhost:8180/realms/ursitoare";
    },
    problems: ["idp-external: the owner job's issuer is not EXTERNAL_OIDC_ISSUER"],
  },
  {
    name: "I5 the owner job organization left alone",
    edit: (_base, overlay) => {
      delete environmentOf(overlay, "owner-job").OWNER_JOB_ORGANIZATION;
    },
    problems: ["idp-external: the owner job's organization is not EXTERNAL_OIDC_ORGANIZATION"],
  },
  {
    name: "I6 a service waiting for Keycloak",
    edit: (base, _overlay) => {
      const depends = asObject(serviceOf(base, "ursitoare").depends_on ?? {});
      serviceOf(base, "ursitoare").depends_on = depends;
      depends.keycloak = { condition: "service_healthy" };
    },
    problems: ["idp-external: ursitoare still depends on keycloak"],
  },
];

test("C-efbac7f0 the overlay removes Keycloak", () => {
  assert.equal(typeof readCompose, "function");
  assert.equal(typeof idpExternalProblems, "function");
  assert.equal(existsSync(BASE_FILE), true);
  assert.equal(existsSync(OVERLAY_FILE), true);

  const base = asObject(valueOf(attempt(() => readCompose())));
  const overlay = asObject(valueOf(attempt(() => readCompose("deploy/compose.idp-external.yaml"))));

  const overlayServices = servicesOf(overlay);
  assert.deepEqual(Object.keys(overlayServices), ["keycloak", "ursitoare", "owner-job"]);
  assert.deepEqual(overlayServices.keycloak, { "!reset": null });
  assert.deepEqual(environmentOf(overlay, "ursitoare"), {
    URSITOARE_OIDC_ISSUER: "${EXTERNAL_OIDC_ISSUER}",
    URSITOARE_OIDC_BACKCHANNEL_URL: "",
    URSITOARE_OIDC_CLIENT_ID: "${EXTERNAL_OIDC_CLIENT_ID:-ursitoare-engine}",
  });
  assert.deepEqual(environmentOf(overlay, "owner-job"), {
    OWNER_JOB_ISSUER: "${EXTERNAL_OIDC_ISSUER}",
    OWNER_JOB_ORGANIZATION: "${EXTERNAL_OIDC_ORGANIZATION}",
  });

  for (const [name, service] of Object.entries(servicesOf(base))) {
    const depends = service.depends_on;
    if (typeof depends === "object" && depends !== null) {
      assert.equal(
        Object.prototype.hasOwnProperty.call(depends, "keycloak"),
        false,
        `${name} depends on keycloak`,
      );
    }
  }

  const committedProblems = valueOf(attempt(() => idpExternalProblems(base, overlay)));
  assert.deepEqual(committedProblems, []);

  for (const row of ROWS) {
    const baseClone = clone(base);
    const overlayClone = clone(overlay);
    row.edit(baseClone, overlayClone);
    const reported = attempt(() => idpExternalProblems(baseClone, overlayClone));
    const problems = valueOf(reported);
    assert.deepEqual(problems, row.problems, row.name);
  }
});
