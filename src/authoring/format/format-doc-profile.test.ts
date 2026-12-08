import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { missingDocTerms } from "./index.ts";

const docUrl = new URL("../../../docs/authoring/format.md", import.meta.url);

function readDoc(): string {
  assert.equal(existsSync(docUrl), true, "docs/authoring/format.md exists");
  return readFileSync(docUrl, "utf8");
}

function count(haystack: string, needle: string): number {
  let total = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    total += 1;
    index = haystack.indexOf(needle, index + needle.length);
  }
  return total;
}

test("C-b698ec49 format md states the name@alias syntax, the legacy field and the default", () => {
  const markdown = readDoc();
  const text = markdown.replace(/\s+/g, " ");

  assert.ok(
    text.includes(
      "An LLM node names its model with `profile: name@alias`, for example `profile: invoice-extract@production`",
    ),
    "the node-kinds section gives the profile syntax with an example",
  );
  assert.ok(
    text.includes("The field `model_profile: name` stays accepted and means `name@production`."),
    "the legacy model_profile field and its production alias are stated",
  );
  assert.ok(
    text.includes("A node that names neither uses `default@production`."),
    "the default profile of a node naming neither field is stated",
  );
  assert.ok(
    text.includes("The format version stays `0.1`."),
    "the format version staying 0.1 is stated",
  );
  assert.equal(count(text, "`profile: name@alias`"), 1, "the syntax sentence occurs once");
  assert.deepEqual(missingDocTerms(markdown), []);
});
