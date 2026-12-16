import assert from "node:assert/strict";
import { test } from "node:test";

import { loadConfig } from "./config.ts";
import type { AppConfig } from "./config.ts";
import { loadAuthorConfig } from "./author.ts";

const NAME = "URSITOARE_AUTHOR_MODEL_ALIAS";

type WithAuthor = AppConfig & { readonly author?: { readonly modelAlias: string } };

test("C-d324315a an unset or empty alias gives undefined and no author key", () => {
  assert.doesNotThrow(() => {
    assert.equal(loadAuthorConfig({}), undefined);
    assert.equal(loadAuthorConfig({ [NAME]: "" }), undefined);
  });
  assert.equal("author" in loadConfig({}), false);
  assert.equal("author" in loadConfig({ [NAME]: "" }), false);
  assert.deepEqual(loadAuthorConfig({ [NAME]: "haiku-fast" }), { modelAlias: "haiku-fast" });
});

test("C-d324315a a valid alias is read by loadAuthorConfig and added by loadConfig", () => {
  assert.doesNotThrow(() => {
    assert.deepEqual(loadAuthorConfig({ [NAME]: "haiku-fast" }), { modelAlias: "haiku-fast" });
  });
  const config = loadConfig({ [NAME]: "haiku-fast" }) as WithAuthor;
  assert.deepEqual(config.author, { modelAlias: "haiku-fast" });
});

test("C-d324315a a bad alias throws CONFIG_INVALID naming the variable and not the value", () => {
  assert.throws(
    () => loadAuthorConfig({ [NAME]: "Bad Alias" }),
    (error: unknown) => {
      const e = error as { code?: string; message?: string };
      assert.equal(e.code, "CONFIG_INVALID");
      assert.ok(e.message?.includes(NAME), "names the variable");
      assert.ok(!e.message?.includes("Bad Alias"), "does not hold the value");
      return true;
    },
  );
  assert.throws(
    () => loadConfig({ [NAME]: "Bad Alias" }),
    (error: unknown) => (error as { code?: string }).code === "CONFIG_INVALID",
  );
});
