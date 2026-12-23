import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { loadAuthorConfig } from "../../../src/config/author.ts";
import { authorPart } from "./author-part.ts";
import { discoverParts } from "./discover.ts";
import type { PartContext, PartHandle } from "./part.ts";

function read(path: string): string {
  const url = new URL(path, import.meta.url);
  return existsSync(url) ? readFileSync(url, "utf8") : "";
}

const PART_FILE = read("./parts/67-author.ts");

const CONTEXT: PartContext = {
  name: "author",
  dataDir: "",
  engineOrigin: "http://127.0.0.1:1",
  controlOrigin: "http://127.0.0.1:2",
  env: {},
  handles: new Map(),
};

test("C-dfc8484f The author part names the alias", async () => {
  assert.equal(typeof authorPart.start, "function");
  assert.equal(typeof loadAuthorConfig, "function");
  assert.equal(typeof discoverParts, "function");

  let handle: PartHandle = {
    env: {},
    close: async () => undefined,
  };
  try {
    await assert.doesNotReject(async () => {
      handle = await authorPart.start(CONTEXT);
    });
    assert.deepEqual(handle.env, { URSITOARE_AUTHOR_MODEL_ALIAS: "haiku-fast" });
    assert.deepEqual(loadAuthorConfig(handle.env), { modelAlias: "haiku-fast" });
  } finally {
    await handle.close();
  }

  const names = (await discoverParts()).map((part) => part.name);
  const authorAt = names.indexOf("author");
  assert.ok(authorAt !== -1, "author is listed");
  assert.ok(authorAt > names.indexOf("models"), "author is listed after models");
  assert.ok(authorAt < names.indexOf("internal"), "author is listed before internal");
  assert.equal(PART_FILE.trim(), 'export { authorPart as part } from "../author-part.ts";');
});
