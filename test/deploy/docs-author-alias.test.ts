// docs/operations.md names the author model alias variable once, under ## Upgrade.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const DOC_FILE = join(import.meta.dirname, "..", "..", "docs", "operations.md");
const NAME = "URSITOARE_AUTHOR_MODEL_ALIAS";

test("C-d324315a docs operations names the author alias once under Upgrade", () => {
  const text = readFileSync(DOC_FILE, "utf8");
  assert.equal(text.split(NAME).length - 1, 1, "named once");
  const at = text.indexOf(NAME);
  assert.ok(at > text.indexOf("## Upgrade"), "below ## Upgrade");
  assert.ok(at < text.indexOf("## Change a live realm"), "above ## Change a live realm");
  const headings = [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  assert.deepEqual(headings, ["Back up", "Restore", "Upgrade", "Change a live realm", "Rotate a credential"]);
});
