import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { SECRET_FILES } from "../../../src/cli/init-secrets.ts";
import { STACK_SERVICES, readCompose } from "../../deploy/compose.ts";
import type { AdminDeps } from "./keycloak-overlay.ts";
import { overlayMain, stackAdminDeps } from "./keycloak-overlay.ts";
import { startFakeAdmin } from "./fake-admin.ts";
import type { FakeAdmin } from "./fake-admin.ts";
import { OVERLAY_USERS } from "./project.ts";

const ADMIN = "ADMIN";
const PASSWORDS = ["1f89b6a283320dfa86d95b9e194b9c95", "7360b7bf16e5358e472a76d718f08ed7", "f1eac2cdfa35a8822c7036cb9ac53339", "ac8842a6ba0f937e51278d4256186b1c"];
const CALLER_SECRETS = { "e2e-mcp-caller": "9d0257575b8418cc8fc7cac3e97d1af6", "e2e-plain-caller": "c1ce7f7d218b059db107436581622393" };

function writeState(dir: string, adminPassword: string, mutate?: (users: Record<string, Record<string, unknown>>) => void): void {
  mkdirSync(join(dir, "secrets"), { recursive: true });
  writeFileSync(join(dir, "secrets", "keycloak_admin_password"), `${adminPassword}\n`);
  const users: Record<string, Record<string, unknown>> = {};
  OVERLAY_USERS.forEach((spec, i) => {
    users[spec.username] = { ...spec, password: PASSWORDS[i] };
  });
  mutate?.(users);
  writeFileSync(join(dir, "users.json"), `${JSON.stringify(users, null, 2)}\n`);
  writeFileSync(join(dir, "clients.json"), `${JSON.stringify(CALLER_SECRETS, null, 2)}\n`);
}

async function run(argv: string[], dir: string, fake: FakeAdmin): Promise<{ code: number | { thrown: unknown }; out: string; err: string }> {
  let out = "";
  let err = "";
  let code: number | { thrown: unknown };
  try {
    code = await overlayMain(argv, { stdout: (t) => { out += t; }, stderr: (t) => { err += t; } }, { dir, adminBaseUrl: fake.url });
  } catch (thrown) {
    code = { thrown };
  }
  return { code, out, err };
}

function asRecord(value: unknown): Record<string, unknown> {
  assert.ok(typeof value === "object" && value !== null);
  return value as Record<string, unknown>;
}

test("C-e1275325 overlayMain prints one line and reads its settings from files", async (t) => {
  assert.equal(typeof overlayMain, "function");
  assert.equal(typeof stackAdminDeps, "function");
  const dir = mkdtempSync(join(tmpdir(), "overlay-main-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeState(dir, ADMIN);

  const fake = await startFakeAdmin({
    adminPassword: ADMIN,
    groups: ["ursitoare-admins", "ursitoare-authors", "team-default"],
    organizations: [{ alias: "home", members: ["owner"] }],
    users: [{ username: "owner", groups: ["ursitoare-admins", "ursitoare-authors", "team-default"] }],
    clients: ["ursitoare-engine", "ursitoare-mcp"],
  });
  t.after(() => fake.close());

  const streams: string[] = [];
  const first = await run([], dir, fake);
  assert.deepEqual(first, { code: 0, out: "overlay: applied 14\n", err: "" });
  const second = await run([], dir, fake);
  assert.deepEqual(second, { code: 0, out: "overlay: applied 0\n", err: "" });
  streams.push(first.out, first.err, second.out, second.err);

  const usage = await run(["x"], dir, fake);
  assert.deepEqual(usage, { code: 64, out: "", err: "usage: keycloak-overlay.ts\n" });
  streams.push(usage.out, usage.err);

  const wrongDir = mkdtempSync(join(tmpdir(), "overlay-main-wrong-"));
  t.after(() => rmSync(wrongDir, { recursive: true, force: true }));
  writeState(wrongDir, "wrong-fixture");
  const wrong = await run([], wrongDir, fake);
  assert.deepEqual(wrong, { code: 1, out: "", err: "overlay failed: overlay: the admin token request answered 401\n" });
  streams.push(wrong.out, wrong.err);

  const bareDir = mkdtempSync(join(tmpdir(), "overlay-main-bare-"));
  t.after(() => rmSync(bareDir, { recursive: true, force: true }));
  writeState(bareDir, ADMIN, (users) => {
    delete asRecord(users.alice).groups;
  });
  const bare = await run([], bareDir, fake);
  assert.equal(bare.code, 1);
  assert.equal(bare.out, "");
  assert.ok(bare.err.startsWith("overlay failed: "), bare.err);
  assert.ok(bare.err.includes("users.json"), bare.err);
  streams.push(bare.out, bare.err);

  for (const s of streams) {
    for (const secret of [ADMIN, "wrong-fixture", ...PASSWORDS]) assert.equal(s.includes(secret), false);
  }

  const deps: { value?: AdminDeps } = {};
  assert.doesNotThrow(() => {
    deps.value = stackAdminDeps(dir);
  });
  assert.equal(deps.value?.adminPassword, ADMIN);
  assert.equal(deps.value?.adminUser, "admin");

  const compose = asRecord(readCompose());
  const engine = asRecord(asRecord(compose.services).ursitoare);
  const backchannel = asRecord(engine.environment).URSITOARE_OIDC_BACKCHANNEL_URL;
  assert.equal(deps.value?.adminBaseUrl, backchannel);
  assert.ok(STACK_SERVICES.includes(new URL(String(deps.value?.adminBaseUrl)).hostname));
  assert.ok(SECRET_FILES.some((s) => s.name === "keycloak_admin_password"));

  const emptyDir = mkdtempSync(join(tmpdir(), "overlay-main-empty-"));
  t.after(() => rmSync(emptyDir, { recursive: true, force: true }));
  assert.equal(readFileSync(join(dir, "secrets", "keycloak_admin_password"), "utf8"), `${ADMIN}\n`);
  assert.throws(() => stackAdminDeps(emptyDir), (e: unknown) => e instanceof Error && e.message !== "not implemented");
});
