import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { AUTHOR_GUIDE } from "./guide.ts";

test("C-9c311f9e the guide is the authoring format document", () => {
  const doc = readFileSync(new URL("../../docs/authoring/format.md", import.meta.url), "utf8");
  assert.equal(AUTHOR_GUIDE.trimEnd(), doc.trimEnd());
  assert.ok(AUTHOR_GUIDE.includes("context"));
  assert.ok(AUTHOR_GUIDE.includes("outcome"));
});
