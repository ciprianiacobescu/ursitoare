/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { draftPlacement, heldText } from "./rounds.ts";
import type { AuthorRoundRow } from "./rounds.ts";

const PANEL_URL = new URL("./DescribePanel.tsx", import.meta.url);
const BROWSER_URL = new URL("../../../e2e/test_m10_assist_followup.py", import.meta.url);

const H2 = "sha256:" + "b".repeat(64);

const ROW: AuthorRoundRow = {
  requestId: "author_00000000-0000-7000-8000-000000000000",
  flowId: "ap-limit-check",
  round: 2,
  maxRounds: 5,
  state: "converged",
  endReason: "clean",
  outcome: "clean",
  draft: { hash: H2, number: 2, state: "validated", created: true, requestedBy: "u_alice" },
  errors: [],
  warnings: [],
  lint: [],
  truncated: false,
  capabilities: null,
  decisionId: null,
  errorCode: null,
};

test("C-86284d49 Text typed while the saved draft is read is kept", () => {
  assert.equal(draftPlacement(ROW, false), "load");
  assert.equal(draftPlacement(ROW, true), "hold");
  assert.equal(
    heldText(ROW),
    "The draft is saved as version 2. Your editor has unsaved changes.",
  );

  const browser = readFileSync(BROWSER_URL, "utf8");
  assert.ok(
    browser.includes('@pytest.mark.l4("C-86284d49")'),
    "the browser test carries the criterion",
  );
  for (const token of [
    "version: 9.9.9",
    "version: 1.0.0",
    "The draft is saved as version 2. Your editor has unsaved changes.",
    "Load the draft",
  ]) {
    assert.ok(browser.includes(token), `the browser test checks ${token}`);
  }

  const panel = readFileSync(PANEL_URL, "utf8");
  const readAt = panel.indexOf("await loadVersion(");
  assert.ok(readAt >= 0, "DescribePanel reads the saved version");
  const writeAt = panel.indexOf("context.setText?.", readAt);
  assert.ok(writeAt > readAt, "DescribePanel writes the editor after reading the version");
  const between = panel.slice(readAt, writeAt);
  assert.match(
    between,
    /dirty|draftPlacement/,
    "DescribePanel checks the editor is still clean once the version read answers",
  );
});
