/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const THEME_URL = new URL("./theme.css", import.meta.url);

interface CssRule {
  selector: string;
  body: string;
}

function cssRules(css: string): CssRule[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const found: CssRule[] = [];
  for (const match of withoutComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = match[1];
    const body = match[2];
    if (selector === undefined || body === undefined) continue;
    found.push({ selector: selector.trim().replace(/\s+/g, " "), body });
  }
  return found;
}

function declarations(body: string): Map<string, string> {
  const declared = new Map<string, string>();
  for (const piece of body.split(";")) {
    const colon = piece.indexOf(":");
    if (colon === -1) continue;
    declared.set(
      piece.slice(0, colon).trim().toLowerCase(),
      piece.slice(colon + 1).trim().replace(/\s+/g, " "),
    );
  }
  return declared;
}

test("C-a4af8939 a section packs its rows at the top", () => {
  const theme = readFileSync(THEME_URL, "utf8");
  const rules = cssRules(theme);

  const section = rules.filter((rule) => rule.selector === ".ui-section");
  assert.equal(section.length, 1, ".ui-section is one rule");
  const declared = declarations(section[0]?.body ?? "");

  assert.equal(
    declared.get("align-content"),
    "start",
    "a stretched section packs its rows at the top instead of spreading them",
  );
});
