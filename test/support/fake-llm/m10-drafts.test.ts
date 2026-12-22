import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";

import { AUTHOR_PREAMBLE } from "../../../src/assist/index.ts";
import type { Catalogue, Flow } from "../../../src/authoring/format/index.ts";
import { parseFlowText } from "../../../src/authoring/format/parse.ts";
import { flowCapabilities } from "../../../src/authoring/taint/capabilities.ts";
import { validateFlowText } from "../../../src/authoring/validate/validate.ts";
import { loadTestCatalogue } from "../catalogue/loader.ts";
import { startFakeLlm } from "./index.ts";
import {
  AP_LIMIT_FACT_TEXT,
  AP_LIMIT_URI,
  AUTHOR_BAD_DRAFT,
  AUTHOR_CLEAN_DRAFT,
  AUTHOR_DESCRIPTION,
  AUTHOR_FLOW_ID,
} from "./m10-drafts.ts";
import { STACK_LLM_FALLBACK, STACK_LLM_RULES } from "./stack-rules.ts";

const HEADERS: http.OutgoingHttpHeaders = {
  "content-type": "application/json",
  "x-api-key": "k",
  "anthropic-version": "2023-06-01",
};

const PREAMBLE = "You draft one Ursitoare flow as YAML for the person who asked.";
const DESCRIPTION = "M10-JOURNEY-ASSIST: check an amount against the approved limit";
const FACT_URI = "resource://policies/ap-limits";
const FACT_TEXT = "AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.";
const FLOW_ID = "ap-limit-check";
const SYS = PREAMBLE + "\n\n## Guide\noutcome";
const FACT_SYS =
  "State the approved limit.\n\n<approved_facts>\n[resource://policies/ap-limits@1]\n" +
  FACT_TEXT +
  "\n</approved_facts>";
const FINDING =
  '{"layer":"L2","code":"L2_UNKNOWN_BLOCK","node":"lookup","path":"/nodes/lookup/uses","message":"m"}';
const BAD_DRAFT = `ursitoare: "0.1"
flow: ap-limit-check
version: 1.0.0
inputs:
  type: object
  properties:
    note:
      type: string
  required:
    - note
start: lookup
nodes:
  lookup:
    kind: block
    uses: crm.lookup_account@1
    with:
      query: \${{ inputs.note }}
    next: check
  check:
    kind: llm.extract
    input:
      text: \${{ inputs.note }}
    instructions: State the approved limit that applies to this request.
    context:
      - source: resource://policies/ap-limits
        tier: approved
    output_schema:
      type: object
      properties:
        limit:
          type: number
      required:
        - limit
    next: done
  done:
    kind: end
    status: completed
`;
const CLEAN_DRAFT = `ursitoare: "0.1"
flow: ap-limit-check
version: 1.0.0
inputs:
  type: object
  properties:
    note:
      type: string
  required:
    - note
start: check
nodes:
  check:
    kind: llm.extract
    input:
      text: \${{ inputs.note }}
    instructions: State the approved limit that applies to this request.
    context:
      - source: resource://policies/ap-limits
        tier: approved
    output_schema:
      type: object
      properties:
        limit:
          type: number
      required:
        - limit
    next: done
  done:
    kind: end
    status: completed
`;

function ask(origin: string, user: string, system: string | undefined): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = new URL(origin);
    const body: Record<string, unknown> = {
      model: "m",
      max_tokens: 64,
      stream: false,
      messages: [{ role: "user", content: user }],
    };
    if (system !== undefined) {
      body["system"] = system;
    }
    const req = http.request(
      {
        host: url.hostname,
        port: url.port,
        method: "POST",
        path: "/v1/messages",
        headers: { host: "llm.fake.test", ...HEADERS },
        agent: false,
      },
      (res) => {
        const pieces: string[] = [];
        res.setEncoding("utf8");
        res.on("data", (chunk: string) => pieces.push(chunk));
        res.on("end", () => {
          const parsed = JSON.parse(pieces.join("")) as { content: { text: string }[] };
          resolve(parsed.content[0]?.text ?? "");
        });
        res.on("error", reject);
      },
    );
    req.on("error", reject);
    req.end(JSON.stringify(body));
  });
}

interface KeyRow {
  readonly label: string;
  readonly system: string | undefined;
  readonly user: string;
  readonly ruleId: string | null;
  readonly text: string;
}

test("C-00f1743f Each call is answered by its own rule", async () => {
  assert.equal(typeof startFakeLlm, "function");
  assert.equal(AUTHOR_PREAMBLE, PREAMBLE, "the author preamble");
  const request = "<request>\n" + DESCRIPTION + "\n</request>";
  const rows: readonly KeyRow[] = [
    {
      label: "K1",
      system: SYS,
      user: request,
      ruleId: "author-draft-ap-limits",
      text: "```yaml\n" + AUTHOR_BAD_DRAFT + "```",
    },
    {
      label: "K2",
      system: SYS,
      user: request + "\n" + FINDING,
      ruleId: "author-repair-unknown-block",
      text: "```yaml\n" + AUTHOR_CLEAN_DRAFT + "```",
    },
    {
      label: "K3",
      system: FACT_SYS,
      user: '{"text":"Amount 7000 EUR from ACME"}',
      ruleId: "extract-fact-ap-limit",
      text: '{"limit":7500}',
    },
    {
      label: "K4",
      system: FACT_SYS + " outcome",
      user: '{"text":"Amount 7000 EUR from ACME"}',
      ruleId: "extract-fact-ap-limit",
      text: '{"limit":7500}',
    },
    {
      label: "K5",
      system: undefined,
      user: "INVOICE INV-1001",
      ruleId: "extract-inv-1001",
      text: '{"vendor_name":"Acme GmbH","amount":2450,"currency":"EUR","due_date":"2026-11-30"}',
    },
    {
      label: "K6",
      system: PREAMBLE,
      user: "hello",
      ruleId: null,
      text: "fake reply from the stack",
    },
  ];
  const fake = await startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK });
  try {
    for (const row of rows) {
      const text = await ask(fake.origin, row.user, row.system);
      assert.equal(text, row.text, `${row.label} answer text`);
      assert.equal(fake.calls().at(-1)?.ruleId, row.ruleId, `${row.label} ruleId`);
    }
  } finally {
    await fake.close();
  }
});

function withContext(): Catalogue {
  const base = loadTestCatalogue();
  return {
    ...base,
    contextSource(uri: string) {
      if (uri !== AP_LIMIT_URI) return undefined;
      return { uri: AP_LIMIT_URI, tier: "approved", dataClass: "private" };
    },
  } as Catalogue;
}

function parsed(text: string): Flow {
  const result = parseFlowText(text, "yaml");
  assert.equal(result.ok, true, "the draft parses as yaml");
  if (!result.ok) throw new Error("unreachable");
  return result.doc as Flow;
}

test("C-0fdc091c The drafts are what the journey needs", () => {
  assert.equal(typeof validateFlowText, "function");
  assert.equal(typeof flowCapabilities, "function");
  assert.equal(typeof loadTestCatalogue, "function");
  assert.equal(AP_LIMIT_URI, FACT_URI, "AP_LIMIT_URI");
  assert.equal(AP_LIMIT_FACT_TEXT, FACT_TEXT, "AP_LIMIT_FACT_TEXT");
  assert.equal(AUTHOR_DESCRIPTION, DESCRIPTION, "AUTHOR_DESCRIPTION");
  assert.equal(AUTHOR_FLOW_ID, FLOW_ID, "AUTHOR_FLOW_ID");
  assert.equal(AUTHOR_BAD_DRAFT, BAD_DRAFT, "AUTHOR_BAD_DRAFT");
  assert.equal(AUTHOR_CLEAN_DRAFT, CLEAN_DRAFT, "AUTHOR_CLEAN_DRAFT");

  const catalogue = withContext();
  const bad = validateFlowText(AUTHOR_BAD_DRAFT, "yaml", catalogue);
  assert.deepEqual(
    bad.errors,
    [
      {
        layer: "L2",
        code: "L2_UNKNOWN_BLOCK",
        node: "lookup",
        path: "/nodes/lookup/uses",
        message: 'block "crm.lookup_account@1" is not in the catalogue',
      },
    ],
    "the bad draft has exactly the one L2_UNKNOWN_BLOCK error",
  );
  const clean = validateFlowText(AUTHOR_CLEAN_DRAFT, "yaml", catalogue);
  assert.equal(clean.ok, true, "the clean draft is valid");
  assert.deepEqual(clean.warnings, [], "the clean draft has no warning");
  assert.deepEqual(
    flowCapabilities(parsed(AUTHOR_CLEAN_DRAFT), catalogue),
    { reads_untrusted: false, reads_private: true, has_send_or_pay: false },
    "the clean draft reads a private source only",
  );
  assert.equal(AUTHOR_BAD_DRAFT.includes("outcome"), false, "bad draft holds no outcome");
  assert.equal(AUTHOR_CLEAN_DRAFT.includes("outcome"), false, "clean draft holds no outcome");
  assert.equal(parsed(AUTHOR_BAD_DRAFT).flow, FLOW_ID, "bad draft flow name");
  assert.equal(parsed(AUTHOR_CLEAN_DRAFT).flow, FLOW_ID, "clean draft flow name");
});
