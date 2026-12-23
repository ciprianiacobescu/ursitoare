import assert from "node:assert/strict";
import { test } from "node:test";

import { readCompose } from "../../deploy/compose.ts";
import { mergeCompose, overlayProblems, readOverlay } from "./project.ts";

interface Service {
  environment?: Record<string, string>;
}

interface Doc {
  services: Record<string, Service>;
}

test("C-35d4ae7f The ursitoare service names the author alias", () => {
  assert.equal(typeof readOverlay, "function");
  assert.equal(typeof readCompose, "function");
  assert.equal(typeof mergeCompose, "function");
  assert.equal(typeof overlayProblems, "function");

  const overlay = readOverlay() as Doc;
  const base = readCompose() as Doc;
  const merged = mergeCompose(base, overlay) as Doc;

  const baseEnv = base.services.ursitoare?.environment ?? {};
  assert.deepEqual(overlay.services.ursitoare?.environment, {
    URSITOARE_AUTHOR_MODEL_ALIAS: "haiku-fast",
  });
  assert.equal(Object.hasOwn(baseEnv, "URSITOARE_AUTHOR_MODEL_ALIAS"), false);
  assert.ok(Object.keys(baseEnv).length > 0, "the base ursitoare environment is present");
  assert.deepEqual(merged.services.ursitoare?.environment, {
    ...baseEnv,
    URSITOARE_AUTHOR_MODEL_ALIAS: "haiku-fast",
  });
  assert.deepEqual(overlayProblems(merged), []);
});
