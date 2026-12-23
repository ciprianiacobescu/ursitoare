/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

import { findInlineStyleUse } from "../kit/contrast.ts";

const WEB_SRC = new URL("../", import.meta.url);
const PANEL_URL = new URL("./DescribePanel.tsx", import.meta.url);
const BROWSER_URL = new URL("../../../e2e/test_m10_assist_description.py", import.meta.url);

function cssSources(dir: URL): string {
  let text = "";
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    // a folder needs its closing slash, or the names inside it resolve against its parent
    const url = new URL(entry.isDirectory() ? `${entry.name}/` : entry.name, dir);
    if (entry.isDirectory()) {
      text += cssSources(url);
    } else if (entry.name.endsWith(".css")) {
      text += readFileSync(url, "utf8") + "\n";
    }
  }
  return text;
}

test("C-49bdf4a3 The description box shows the whole of a short description", () => {
  const panel = readFileSync(PANEL_URL, "utf8");
  assert.deepEqual(findInlineStyleUse(panel), [], "DescribePanel holds no inline style");
  const textarea = panel.slice(panel.indexOf("<textarea"));
  assert.equal(
    /\brows=\{1\}/.test(textarea),
    false,
    "the description box is not fixed to one row",
  );

  const styles = cssSources(WEB_SRC);
  const growth =
    /field-sizing\s*:\s*content/.test(styles) ||
    /field-sizing-content/.test(panel) ||
    /rows=\{[^}]*description/.test(textarea);
  assert.ok(growth, "the description box grows with its text");
  const bounded = /max-height\s*:/.test(styles) || /max-h-(?:\d+|\[)/.test(panel);
  assert.ok(bounded, "the description box has a bounded height");
  const scrolls =
    /overflow(?:-y)?\s*:\s*(?:auto|scroll)/.test(styles) || /overflow-(?:y-)?auto/.test(panel);
  assert.ok(scrolls, "the description box scrolls after its cap");

  const browser = readFileSync(BROWSER_URL, "utf8");
  assert.ok(
    browser.includes('@pytest.mark.l4("C-49bdf4a3")'),
    "the browser test carries the criterion",
  );
  for (const token of ["1366", "390", "scrollHeight", "clientHeight", "MAX_FLOW_PAGE_PX"]) {
    assert.ok(browser.includes(token), `the browser test checks ${token}`);
  }
});
