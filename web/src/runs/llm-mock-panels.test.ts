/// <reference types="node" />
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

function readSource(name: string): string {
  const url = new URL(name, import.meta.url);
  return existsSync(url) ? readFileSync(url, "utf8") : "";
}

test("C-03355f62 The Test run panel asks for LLM rows, a seed and notes and the Dry run panel does not", () => {
  const testRun = readSource("TestRunPanel.tsx");
  assert.ok(testRun.length > 0, "TestRunPanel.tsx exists");
  for (const text of [
    "mockableNodes(canonical, { llm: true })",
    "seedMockText(",
    "mockNotes(",
    "openIds={openIds}",
    "notes={notes}",
  ]) {
    assert.ok(testRun.includes(text), `TestRunPanel.tsx contains ${text}`);
  }

  const dryRun = readSource("DryRunPanel.tsx");
  assert.ok(dryRun.length > 0, "DryRunPanel.tsx exists");
  assert.ok(dryRun.includes("mockableNodes(canonical)"), "DryRunPanel.tsx lists the block nodes");
  for (const text of ["llm: true", "seedMockText", "mockNotes"]) {
    assert.ok(!dryRun.includes(text), `DryRunPanel.tsx does not contain ${text}`);
  }
});
