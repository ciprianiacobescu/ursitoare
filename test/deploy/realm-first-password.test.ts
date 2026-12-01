// The first user must change the password init-secrets wrote at the first sign-in.
import assert from "node:assert/strict";
import { test } from "node:test";

import { readRealmTemplate, renderRealm } from "./realm.ts";

const ENV: Record<string, string> = {
  KC_URSITOARE_CLIENT_SECRET: "test-client-secret-0001",
  KC_URSITOARE_REDIRECT_URI: "http://127.0.0.1:8080/auth/oidc/callback",
  KC_URSITOARE_POST_LOGOUT_URI: "http://127.0.0.1:8080/sign-in",
  KC_URSITOARE_FIRST_USER: "owner",
  KC_URSITOARE_FIRST_PASSWORD: "test-first-password-0001",
  KC_URSITOARE_ORGANIZATION: "home",
};

type User = {
  username?: unknown;
  requiredActions?: unknown;
  credentials?: unknown;
};

function firstUser(realm: unknown): User {
  const users = (realm as { users?: unknown }).users;
  assert.ok(Array.isArray(users), "the realm has a users array");
  assert.equal(users.length, 1, "the realm has exactly one user");
  const user = users[0] as User;
  assert.equal(typeof user.username, "string", "the first user has a name");
  return user;
}

function passwordOf(user: User): Record<string, unknown> {
  assert.ok(Array.isArray(user.credentials), "the first user has credentials");
  assert.equal(user.credentials.length, 1, "the first user has one credential");
  const credential = user.credentials[0] as Record<string, unknown>;
  assert.equal(credential.type, "password");
  return credential;
}

test("C-834fdff6 the first user changes the init-secrets password at first sign-in", () => {
  const template = firstUser(JSON.parse(readRealmTemplate()));
  assert.deepEqual(template.requiredActions, ["UPDATE_PASSWORD"]);
  const templatePassword = passwordOf(template);
  assert.equal(templatePassword.value, "${KC_URSITOARE_FIRST_PASSWORD}");
  assert.equal(templatePassword.temporary, true);

  const rendered = firstUser(renderRealm(readRealmTemplate(), ENV));
  assert.deepEqual(rendered.requiredActions, ["UPDATE_PASSWORD"]);
  const renderedPassword = passwordOf(rendered);
  assert.equal(renderedPassword.value, "test-first-password-0001");
  assert.equal(renderedPassword.temporary, true);
});
