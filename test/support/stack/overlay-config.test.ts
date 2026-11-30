// The check on real `docker compose config` output, which drops a top-level secret that no service mounts.
import assert from "node:assert/strict";
import { test } from "node:test";

import { readCompose } from "../../deploy/compose.ts";
import { mergeCompose, overlayProblems, readOverlay } from "./project.ts";

type Doc = {
  services: Record<string, { secrets?: unknown[] }>;
  secrets: Record<string, { file: string }>;
};

function merged(): Doc {
  return mergeCompose(readCompose(), readOverlay()) as Doc;
}

// Seen on Docker Compose v5.7.1, 2026-11-29: keycloak takes both passwords from the env file and mounts neither.
const UNMOUNTED = ["keycloak_admin_password", "first_user_password"];

test("overlayProblems accepts config output without the secrets no service mounts", () => {
  const doc = merged();
  for (const name of UNMOUNTED) {
    assert.equal(
      Object.values(doc.services).some((s) => s.secrets?.includes(name)),
      false,
      `no service mounts ${name}`,
    );
  }
  doc.secrets = Object.fromEntries(Object.entries(doc.secrets).filter(([name]) => !UNMOUNTED.includes(name)));
  assert.equal(Object.keys(doc.secrets).length, 13);
  assert.deepEqual(overlayProblems(doc), []);
});

test("overlayProblems still names an absent secret that a service mounts", () => {
  const doc = merged();
  delete doc.secrets.kek;
  assert.deepEqual(overlayProblems(doc), ["secrets: kek does not read .stack-e2e/secrets/kek"]);

  const listed = merged();
  delete listed.secrets.first_user_password;
  const keycloak = listed.services.keycloak;
  assert.notEqual(keycloak, undefined);
  if (keycloak !== undefined) keycloak.secrets = [{ source: "first_user_password", target: "first_user_password" }];
  assert.deepEqual(overlayProblems(listed), [
    "secrets: first_user_password does not read .stack-e2e/secrets/first_user_password",
  ]);
});
