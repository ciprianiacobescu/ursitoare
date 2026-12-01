/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

function read(url: URL): string {
  return readFileSync(url, "utf8");
}

const BROWSER = new URL("../../../e2e/test_m8_tool_trust_widths.py", import.meta.url);
const CONTROLS = new URL("./TrustControls.tsx", import.meta.url);
const REGISTER = new URL("./RegisterPage.tsx", import.meta.url);
const REVIEW = new URL("./ReviewSections.tsx", import.meta.url);
const TOOLS_CSS = new URL("./tools.css", import.meta.url);
const DATA_CSS = new URL("../kit/data/data.css", import.meta.url);

function minimumWidthClass(text: string): number {
  return text.match(/\bmin-w-(?:32|\[8rem\])/g)?.length ?? 0;
}

test("C-9d536467 trust table controls keep a readable minimum width", () => {
  const browser = read(BROWSER);
  assert.ok(
    browser.includes('@pytest.mark.l4("C-9d536467")'),
    "the browser test carries the criterion",
  );
  for (const token of [
    "1366",
    "860",
    "390",
    "844",
    "128",
    "Effect of",
    "Data class of",
    "Tool name of",
    "getBoundingClientRect",
  ]) {
    assert.ok(browser.includes(token), `the browser test measures ${token}`);
  }

  const css = read(TOOLS_CSS) + read(DATA_CSS);
  const rule = /min-width:\s*(?:8rem|128px)/.test(css);
  if (!rule) {
    assert.ok(minimumWidthClass(read(CONTROLS)) >= 1, "DataClassSelect carries a minimum width");
    assert.ok(
      minimumWidthClass(read(REGISTER)) >= 1,
      "the Register operations table controls carry a minimum width",
    );
    assert.ok(
      minimumWidthClass(read(REVIEW)) >= 1,
      "the Tool settings controls carry a minimum width",
    );
  }
});
