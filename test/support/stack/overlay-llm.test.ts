// The fakes service carries four aliases and each missing one is named (criterion C-9936ce11).
import assert from "node:assert/strict";
import { test } from "node:test";

import { readCompose } from "../../deploy/compose.ts";
import { mergeCompose, overlayProblems, readOverlay } from "./project.ts";

interface Doc {
  services: Record<string, { networks?: unknown }>;
}

const HOSTS = ["tools.fake.test", "mcp.fake.test", "echo.fake.test", "llm.fake.test"];

function merged(): Doc {
  return mergeCompose(readCompose(), readOverlay()) as unknown as Doc;
}

function withAliases(keep: (host: string) => boolean): Doc {
  const doc = structuredClone(merged());
  const networks = doc.services.fakes?.networks as { egress: { aliases: string[] } };
  networks.egress.aliases = networks.egress.aliases.filter(keep);
  return doc;
}

test("C-9936ce11 the fakes service carries the four aliases", () => {
  const doc = merged();
  const networks = doc.services.fakes?.networks as { egress: { aliases: string[] } };
  assert.deepEqual(networks.egress.aliases, HOSTS);
  assert.deepEqual(overlayProblems(doc), []);
});

test("C-9936ce11 each missing alias is named O14 to O17", () => {
  for (const host of HOSTS) {
    const problems = overlayProblems(withAliases((h) => h !== host));
    assert.deepEqual(problems, [`fakes: alias ${host} is missing on egress`], host);
  }
});

test("C-9936ce11 a copy without any alias names the four in order O18", () => {
  assert.deepEqual(
    overlayProblems(withAliases(() => false)),
    HOSTS.map((host) => `fakes: alias ${host} is missing on egress`),
  );
});
