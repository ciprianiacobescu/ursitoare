// The state guard, prepareState and the project.ts subcommands (criteria C-5faa0a1f, C-6565e7eb).
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { readCompose } from "../../deploy/compose.ts";
import {
  OVERLAY_USERS,
  mergeCompose,
  prepareState,
  projectMain,
  readClients,
  readOverlay,
  readUsers,
  stateProblems,
} from "./project.ts";
import type { OverlayUser } from "./project.ts";

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: unknown };

type TableUser = Omit<OverlayUser, "password">;

interface Service {
  environment?: Record<string, string>;
}

interface Doc {
  name?: string;
  services: Record<string, Service>;
}

const STATE_FILES = [
  ".env",
  "secrets/",
  "users.json",
  "clients.json",
  "ca/ca.pem",
  "tls/cert.pem",
  "tls/key.pem",
];

const NOW = new Date("2026-11-25T10:00:00.000Z");

const HEX = [
  "1f89b6a283320dfa86d95b9e194b9c95",
  "7360b7bf16e5358e472a76d718f08ed7",
  "f1eac2cdfa35a8822c7036cb9ac53339",
  "ac8842a6ba0f937e51278d4256186b1c",
  "9d0257575b8418cc8fc7cac3e97d1af6",
  "c1ce7f7d218b059db107436581622393",
];

const TABLE: readonly TableUser[] = [
  {
    username: "alice",
    displayName: "Alice Example",
    tenantName: "E2E tenant",
    organization: "org-a",
    groups: ["ursitoare-authors", "team-finance"],
    capabilities: ["test_flow"],
  },
  {
    username: "bob",
    displayName: "Bob Example",
    tenantName: "E2E tenant",
    organization: "org-a",
    groups: ["ursitoare-approvers", "team-finance"],
    capabilities: ["read_registry"],
  },
  {
    username: "carol",
    displayName: "Carol Example",
    tenantName: "E2E tenant",
    organization: "org-a",
    groups: ["ursitoare-admins"],
    capabilities: ["manage_users_roles"],
  },
  {
    username: "mallory",
    displayName: "Mallory Example",
    tenantName: "Tenant B",
    organization: "org-b",
    groups: ["ursitoare-authors"],
    capabilities: ["test_flow"],
  },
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

function lines(text: string): string[] {
  return text.split(/\r?\n/).filter((line) => line.length > 0);
}

function runMain(argv: readonly string[], stdin = ""): { code: number; stdout: string; stderr: string } {
  const out: string[] = [];
  const err: string[] = [];
  const code = valueOf(
    attempt(() =>
      projectMain(argv, {
        stdin,
        stdout: (text: string) => {
          out.push(text);
        },
        stderr: (text: string) => {
          err.push(text);
        },
      }),
    ),
  );
  return { code, stdout: out.join(""), stderr: err.join("") };
}

function merged(): Doc {
  const base = valueOf(attempt(() => readCompose()));
  const overlay = valueOf(attempt(() => readOverlay()));
  return valueOf(attempt(() => mergeCompose(base, overlay))) as Doc;
}

function seededRandom(): {
  random: (n: number) => Uint8Array;
  sizes: number[];
  count: () => number;
} {
  let calls = 0;
  const sizes: number[] = [];
  const random = (n: number): Uint8Array => {
    calls += 1;
    sizes.push(n);
    return createHash("sha256")
      .update(`stack-overlay-test:${calls}`)
      .digest()
      .subarray(0, n);
  };
  return { random, sizes, count: () => calls };
}

function snapshot(root: string): Record<string, string> {
  const files: Record<string, string> = {};
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        files[full] = readFileSync(full, "utf8");
      }
    }
  };
  walk(root);
  return files;
}

function modeOf(path: string): number {
  return statSync(path).mode & 0o777;
}

test("C-5faa0a1f stateProblems and projectMain answer", () => {
  assert.equal(typeof stateProblems, "function");
  assert.equal(typeof projectMain, "function");

  const rows: ReadonlyArray<{
    present: readonly string[];
    volumes: readonly string[];
    firstRun: boolean;
    lost: readonly string[];
    output: readonly string[];
    code: number;
  }> = [
    {
      present: [],
      volumes: [],
      firstRun: true,
      lost: [],
      output: ["first-run"],
      code: 0,
    },
    {
      present: STATE_FILES,
      volumes: [],
      firstRun: false,
      lost: [],
      output: ["resume"],
      code: 0,
    },
    {
      present: STATE_FILES,
      volumes: ["ursitoare-e2e_pgdata", "ursitoare-e2e_vault-data"],
      firstRun: false,
      lost: [],
      output: ["resume"],
      code: 0,
    },
    {
      present: [".env", "secrets/", "users.json"],
      volumes: ["ursitoare-e2e_pgdata"],
      firstRun: false,
      lost: ["clients.json", "ca/ca.pem", "tls/cert.pem", "tls/key.pem"],
      output: [
        "missing clients.json",
        "missing ca/ca.pem",
        "missing tls/cert.pem",
        "missing tls/key.pem",
      ],
      code: 2,
    },
    {
      present: [".env", "secrets/"],
      volumes: [],
      firstRun: false,
      lost: ["users.json", "clients.json", "ca/ca.pem", "tls/cert.pem", "tls/key.pem"],
      output: [
        "missing users.json",
        "missing clients.json",
        "missing ca/ca.pem",
        "missing tls/cert.pem",
        "missing tls/key.pem",
      ],
      code: 2,
    },
  ];

  for (const [index, row] of rows.entries()) {
    assert.deepEqual(
      valueOf(attempt(() => stateProblems(row.present, row.volumes))),
      { firstRun: row.firstRun, lost: row.lost },
      `stateProblems row ${index + 1}`,
    );
    const result = runMain([
      "state",
      "--present",
      row.present.join(","),
      "--volumes",
      row.volumes.join(","),
    ]);
    assert.equal(result.code, row.code, `projectMain state row ${index + 1}`);
    assert.deepEqual(lines(result.stdout), row.output, `projectMain state row ${index + 1}`);
    assert.deepEqual(lines(result.stderr), [], `projectMain state row ${index + 1}`);
  }

  const usage = runMain(["bogus"]);
  assert.equal(usage.code, 64);
  assert.deepEqual(lines(usage.stdout), []);
  assert.deepEqual(lines(usage.stderr), ["usage: project.ts state|prepare|check|steps"]);
});

test("C-6565e7eb prepareState writes the files", () => {
  assert.equal(typeof prepareState, "function");
  assert.equal(typeof readUsers, "function");
  assert.equal(typeof readClients, "function");
  assert.equal(typeof projectMain, "function");

  const dir = mkdtempSync(join(tmpdir(), "stack-state-"));
  const { random, sizes, count } = seededRandom();
  valueOf(
    attempt(() => {
      prepareState(dir, random, NOW);
    }),
  );

  for (const file of ["users.json", "clients.json", "ca/ca.pem", "tls/cert.pem", "tls/key.pem"]) {
    assert.equal(modeOf(join(dir, file)), 0o600, `${file} is 0600`);
  }
  for (const sub of ["ca", "tls"]) {
    assert.equal(modeOf(join(dir, sub)), 0o700, `${sub} is 0700`);
  }
  assert.deepEqual(readdirSync(join(dir, "ca")), ["ca.pem"]);

  const users = valueOf(attempt(() => readUsers(dir)));
  assert.deepEqual(Object.keys(users).sort(), ["alice", "bob", "carol", "mallory"]);
  for (const [index, expected] of TABLE.entries()) {
    const user = users[expected.username];
    if (user === undefined) {
      assert.fail(`user ${expected.username} is missing`);
    }
    assert.equal(user.username, expected.username);
    assert.equal(user.displayName, expected.displayName);
    assert.equal(user.tenantName, expected.tenantName);
    assert.equal(user.organization, expected.organization);
    assert.deepEqual(user.groups, expected.groups);
    assert.deepEqual(user.capabilities, expected.capabilities);
    assert.equal(user.password, HEX[index]);
    assert.match(user.password, /^[0-9a-f]{32}$/);
  }
  assert.equal(new Set(TABLE.map((user) => users[user.username]?.password)).size, 4);

  const clients = valueOf(attempt(() => readClients(dir)));
  assert.deepEqual(clients, {
    "e2e-mcp-caller": HEX[4],
    "e2e-plain-caller": HEX[5],
  });

  assert.equal(count(), 6, "random ran six times");
  assert.deepEqual(sizes, [16, 16, 16, 16, 16, 16]);

  assert.deepEqual(OVERLAY_USERS, TABLE);

  const before = snapshot(dir);
  const second = attempt(() => {
    prepareState(dir, random, NOW);
  });
  assert.equal(second.ok, false, "the second run refuses to overwrite");
  assert.equal((second.thrown as Error).message, `refusing to overwrite ${join(dir, "users.json")}`);
  assert.deepEqual(snapshot(dir), before, "the second run changes nothing");

  const caDir = mkdtempSync(join(tmpdir(), "stack-state-ca-"));
  writeFileSync(join(caDir, "ca"), "not a directory", { mode: 0o600 });
  const third = attempt(() => {
    prepareState(caDir, seededRandom().random, NOW);
  });
  assert.equal(third.ok, false, "a ca file is refused");
  assert.equal((third.thrown as Error).message, `refusing to overwrite ${join(caDir, "ca")}`);
  assert.deepEqual(readdirSync(caDir), ["ca"], "the third run writes nothing");

  const brokenDir = mkdtempSync(join(tmpdir(), "stack-state-broken-"));
  writeFileSync(
    join(brokenDir, "users.json"),
    JSON.stringify({
      alice: {
        username: "alice",
        password: "0".repeat(32),
        displayName: "Alice Example",
        tenantName: "E2E tenant",
        organization: "org-a",
        capabilities: ["test_flow"],
      },
    }),
    { mode: 0o600 },
  );
  const broken = attempt(() => readUsers(brokenDir));
  assert.equal(broken.ok, false, "a users.json missing groups is refused");
  assert.match(String((broken.thrown as Error).message), /users\.json/);

  const clean = runMain(["check"], JSON.stringify(merged()));
  assert.equal(clean.code, 0, "the clean merged document passes check");
  assert.deepEqual(lines(clean.stdout), []);
  assert.deepEqual(lines(clean.stderr), []);

  const plantedDoc = merged();
  plantedDoc.name = "ursitoare";
  const keycloak = plantedDoc.services.keycloak;
  const proxy = plantedDoc.services["mintkey-proxy"];
  const ownerJob = plantedDoc.services["owner-job"];
  if (keycloak?.environment === undefined || proxy?.environment === undefined || ownerJob?.environment === undefined) {
    assert.fail("the merged document lacks the services the planted copy edits");
  }
  keycloak.environment.KC_URSITOARE_CLIENT_SECRET = "planted-9f2c";
  proxy.environment.SSL_CERT_DIR = "planted-9f2c";
  ownerJob.environment.OWNER_JOB_TENANT_NAME = "planted-9f2c";

  const planted = runMain(["check"], JSON.stringify(plantedDoc));
  assert.equal(planted.code, 1);
  assert.deepEqual(lines(planted.stdout), [
    "name: project is not ursitoare-e2e",
    "mintkey-proxy: SSL_CERT_DIR is not /etc/ursitoare-test-ca",
    "owner-job: OWNER_JOB_TENANT_NAME is not E2E tenant",
  ]);
  assert.equal(planted.stdout.includes("planted-9f2c"), false);

  const notJson = runMain(["check"], "s3cr3t-val");
  assert.equal(notJson.code, 1);
  assert.deepEqual(lines(notJson.stdout), []);
  assert.deepEqual(lines(notJson.stderr), ["check: the input is not JSON"]);

  const prepareDir = mkdtempSync(join(tmpdir(), "stack-state-prepare-"));
  const prepared = runMain(["prepare", "--dir", prepareDir]);
  assert.equal(prepared.code, 0);
  for (const file of ["users.json", "clients.json", "ca/ca.pem", "tls/cert.pem", "tls/key.pem"]) {
    assert.equal(existsSync(join(prepareDir, file)), true, `prepare wrote ${file}`);
  }
});
