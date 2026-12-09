import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const README = new URL("../README.md", import.meta.url);

test("C-75aa0414 the README names the part in one row and keeps the e2e-stack row", async () => {
  const lines = (await readFile(README, "utf8")).split("\n");
  const prefix = "| `e2e-stack/models-part.ts` | `add-models-seed` | ";
  const rows = lines.filter((line) => line.startsWith(prefix));
  assert.equal(rows.length, 1);
  assert.ok(rows[0]?.includes("66-models"));
  const stackRow =
    "| `e2e-stack/` | `add-e2e-stack` | The offline stack the e2e gate serves; it grows only through part files that other changes add (discovered in file-name order) |";
  assert.equal(lines.filter((line) => line === stackRow).length, 1);
});
