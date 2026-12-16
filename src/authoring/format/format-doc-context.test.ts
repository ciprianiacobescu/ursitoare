import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { missingDocTerms } from "./index.ts";

const docUrl = new URL("../../../docs/authoring/format.md", import.meta.url);

function occurrences(text: string, sentence: string): number {
  return text.split(sentence).length - 1;
}

test("C-cdb006e4 format.md states the context entry, its scope rule and the registration rule", () => {
  assert.ok(existsSync(docUrl));
  const markdown = readFileSync(docUrl, "utf8");
  const text = markdown.replace(/\s+/g, " ");
  const sentences = [
    "A `context` entry names one approved fact: `source` is the uri of a source an admin has registered and not retired",
    "`scope` holds `tenant`, `role` and `step` as plain text (`run`, `actor`, `self` or a literal, never a reference) and narrows nothing while facts are tenant-wide",
    "`context_budget` needs `total_tokens`, an integer of at least 1.",
    "A source that is not registered, or is retired, is `L2_UNKNOWN_CONTEXT_SOURCE`, whatever `tier` the entry declares.",
  ];
  for (const sentence of sentences) {
    assert.equal(occurrences(text, sentence), 1, sentence);
  }
  assert.deepEqual(missingDocTerms(markdown), []);
});
