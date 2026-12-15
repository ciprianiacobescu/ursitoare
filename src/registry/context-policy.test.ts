import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";

import { usesWholeArgs } from "../grants/args.ts";
import { ACTIONS } from "../pdp/actions.ts";
import { defaultSrcDir, loadPolicyFragments } from "../pdp/fragments.ts";
import { policyIdsOf } from "../pdp/policy-ids.ts";

const CONTEXT_CEDAR = join(import.meta.dirname, "policy", "context.cedar");

const READ_CONTEXT_CEDAR =
  'action read_context appliesTo { principal: User, resource: Tenant, context: { source?: String, tier?: String, digest?: String } };';

test("C-98349419 the fragment holds the two permits and read_context carries its context", async () => {
  const text = await readFile(CONTEXT_CEDAR, "utf8").catch(() => "");
  assert.deepEqual(
    policyIdsOf(text),
    ["registry-context-read-members", "registry-context-register-admin"],
    "the fragment does not hold exactly the two permits in order",
  );
  assert.equal(text.includes("\\"), false, "the fragment holds a backslash");
  assert.equal(/(?<![A-Za-z0-9_-])context(?![A-Za-z0-9_-])/.test(text), false, "the fragment holds a bare context token");
  assert.equal(/\bargs\b/.test(text), false, "the fragment holds an args token");
  assert.equal(usesWholeArgs([text]), false, "the fragment uses whole args");

  const sources = await loadPolicyFragments(defaultSrcDir());
  const loaded = sources.filter((source) => source.id === "registry/policy/context.cedar");
  assert.equal(loaded.length, 1, "the shipped fragment is not loaded");
  assert.equal(loaded[0]?.text, text, "the loaded fragment does not equal the file");

  assert.equal(ACTIONS.read_context.cedar, READ_CONTEXT_CEDAR, "read_context has the wrong context");
  assert.equal(ACTIONS.read_context.capability, true, "read_context is not a capability");
});
