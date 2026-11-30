// docs/deploy.md: the first-run guide, read against the compose file and its identity-provider overlay.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { parse } from "yaml";

import { readCompose } from "./compose.ts";

const REPO = join(import.meta.dirname, "..", "..");
const DOC_FILE = join(REPO, "docs", "deploy.md");

const HEADINGS = [
  "Generate the secrets",
  "Start the stack",
  "First sign-in",
  "Ports",
  "Networks and egress",
  "LAN and TLS",
  "Bring your own identity provider",
];

const SENTENCES = [
  "Changing a port after the first start needs the client's redirect URIs updated in the Keycloak admin console; the old identity-provider row stays.",
  "The engine container runs as uid 1000 (`node`).",
  "so at the network layer they can open outbound connections",
  "`docker inspect` on the keycloak container shows them",
  "The engine routes a sign-in by issuer and the `organization` claim, so your provider must put a one-entry `organization` alias array and a `groups` claim of plain names in the ID token; put its client secret in `deploy/secrets/oidc_client_secret`.",
];

const BUILD = "docker build -t ursitoare/ursitoare:local .";
const RUN =
  'docker run --rm -v "$PWD/deploy:/out" ursitoare/ursitoare:local node src/cli/main.ts init-secrets --dir /out';
const IDP_COMMAND =
  "docker compose -f deploy/compose.yaml -f deploy/compose.idp-external.yaml up -d --build --wait";

type Env = Record<string, unknown>;

function environmentOf(doc: unknown, service: string): Env {
  const services = (doc as { services?: Record<string, { environment?: Env }> }).services ?? {};
  return services[service]?.environment ?? {};
}

function section(text: string, heading: string): string {
  const start = text.indexOf(`\n## ${heading}\n`);
  assert.ok(start >= 0, `heading ${heading} exists`);
  const next = text.indexOf("\n## ", start + 1);
  return text.slice(start, next < 0 ? text.length : next);
}

test("C-131949b4 docs deploy names its headings commands and overlay keys", () => {
  assert.ok(existsSync(DOC_FILE), "docs/deploy.md exists");
  const text = readFileSync(DOC_FILE, "utf8");

  const headings = [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  assert.deepEqual(headings, HEADINGS);

  for (const sentence of SENTENCES) assert.ok(text.includes(sentence), sentence);

  const generate = section(text, "Generate the secrets");
  const build = generate.indexOf(BUILD);
  const run = generate.indexOf(RUN);
  assert.ok(build >= 0, "build command");
  assert.ok(run > build, "init-secrets command after the build");
  const firstCompose = text.indexOf("docker compose");
  assert.ok(firstCompose > text.indexOf(RUN), "secrets are generated before any docker compose");

  const composeLines = text.split("\n").filter((line) => line.includes("docker compose"));
  assert.ok(composeLines.length > 0, "docker compose commands exist");
  for (const line of composeLines) {
    if (!line.includes("docker compose ")) continue;
    assert.ok(line.includes("-f deploy/compose.yaml"), `-f deploy/compose.yaml in: ${line}`);
  }

  assert.ok(existsSync(join(REPO, "deploy", "compose.idp-external.yaml")), "overlay exists");
  const base = readCompose();
  const baseJson = JSON.stringify(base);
  for (const name of ["URSITOARE_HTTP_PORT", "KEYCLOAK_HTTP_PORT", "URSITOARE_TENANT_NAME"]) {
    assert.ok(text.includes(name), `${name} named`);
    assert.ok(baseJson.includes(name), `${name} set by the compose file`);
  }
  assert.ok(text.includes(IDP_COMMAND), "idp-external command");
  const overlayJson = JSON.stringify(readCompose("deploy/compose.idp-external.yaml"));
  const last = section(text, "Bring your own identity provider");
  for (const name of ["EXTERNAL_OIDC_ISSUER", "EXTERNAL_OIDC_CLIENT_ID", "EXTERNAL_OIDC_ORGANIZATION"]) {
    assert.ok(last.includes(name), `${name} named in the last section`);
    assert.ok(overlayJson.includes(name), `${name} in the overlay`);
  }

  const lan = section(text, "LAN and TLS");
  const block = /```ya?ml\n([\s\S]*?)```/.exec(lan);
  assert.ok(block, "a yaml block under LAN and TLS");
  const overlay = parse(block[1] ?? "") as { services?: Record<string, { environment?: Env }> };
  assert.deepEqual(Object.keys(overlay.services ?? {}), ["ursitoare", "keycloak", "owner-job"]);
  const missing: string[] = [];
  for (const [service, def] of Object.entries(overlay.services ?? {})) {
    const known = environmentOf(base, service);
    for (const key of Object.keys(def.environment ?? {})) {
      if (!(key in known)) missing.push(`${service}.${key}`);
    }
  }
  assert.deepEqual(missing, ["keycloak.KC_PROXY_HEADERS"]);

  assert.ok(!/[0-9a-f]{64}/i.test(text), "no 64-hex string");
});

test("C-131949b4 docs deploy names its network and egress ways", () => {
  assert.ok(existsSync(DOC_FILE), "docs/deploy.md exists");
  const net = section(readFileSync(DOC_FILE, "utf8"), "Networks and egress");
  assert.ok(/firewall/i.test(net), "host firewall rule");
  assert.ok(/reverse proxy/i.test(net), "reverse proxy");
  assert.ok(net.includes("front"), "names the front network");
});
