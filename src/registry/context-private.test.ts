import assert from "node:assert/strict";
import { test } from "node:test";

import { capabilityEvidence } from "../authoring/index.ts";
import type { Flow } from "../authoring/index.ts";
import { registryCatalogue } from "./index.ts";

test("C-fef85bb8 P3b a registry catalogue with no extras makes a context source a private read", () => {
  const flow = {
    nodes: {
      ex: { kind: "llm.extract", context: [{ source: "resource://policies/ap-limits", tier: "approved" }] },
    },
  } as unknown as Flow;
  const evidence = capabilityEvidence(flow, registryCatalogue([], []));
  assert.deepEqual(evidence.reads_private, [
    { at: "/nodes/ex/context/0", tool: "resource://policies/ap-limits" },
  ]);
  assert.deepEqual(evidence.reads_untrusted, []);
});
