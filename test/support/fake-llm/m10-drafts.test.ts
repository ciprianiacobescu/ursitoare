import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";

import { AUTHOR_PREAMBLE } from "../../../src/assist/constants.ts";
import type { Catalogue } from "../../../src/authoring/format/catalogue.ts";
import { parseFlowText } from "../../../src/authoring/format/parse.ts";
import type { Flow } from "../../../src/authoring/format/types.ts";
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

interface Answer {
  readonly text: string;
  readonly ruleId: string | null;
}

function ask(origin: string, user: string, system: string | undefined): Promise<Answer> {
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
          resolve({ text: parsed.content[0]?.text ?? "", ruleId: null });
        });
        res.on("error", reject);
      },
    );
    req.on("error", reject);
    req.end(JSON.stringify(body));
  });
}

const P = "You draft one Ursitoare flow as YAML for the person who asked.";
const SYS = `${P}\n\n## Guide\noutcome`;
const FACT_SYS = `State the approved limit.\n\n<approved_facts>\n[${AP_LIMIT_URI}@1]\n${AP_LIMIT_FACT_TEXT}\n</approved_facts>`;
const K1_USER = `<request>\n${AUTHOR_DESCRIPTION}\n</request>`;
const K2_USER = `${K1_USER}\n{"layer":"L2","code":"L2_UNKNOWN_BLOCK","node":"lookup","path":"/nodes/lookup/uses","message":"m"}`;

function fence(draft: string): string {
  return "```yaml\n" + draft + "```";
}

interface Row {
  readonly label: string;
  readonly system: string | undefined;
  readonly user: string;
  readonly ruleId: string | null;
  readonly text: string;
}

const ROWS: readonly Row[] = [
  {
    label: "K1",
    system: SYS,
    user: K1_USER,
    ruleId: "author-draft-ap-limits",
    text: fence(AUTHOR_BAD_DRAFT),
  },
  {
    label: "K2",
    system: SYS,
    user: K2_USER,
    ruleId: "author-repair-unknown-block",
    text: fence(AUTHOR_CLEAN_DRAFT),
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
    system: `${FACT_SYS} outcome`,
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
    system: P,
    user: "hello",
    ruleId: null,
    text: "fake reply from the stack",
  },
];

function withContext(): Catalogue {
  const base: Catalogue = loadTestCatalogue();
  return {
    ...base,
    contextSource(uri: string): { uri: string; tier: "approved"; dataClass: "private" } | undefined {
      if (uri !== AP_LIMIT_URI) return undefined;
      return { uri, tier: "approved", dataClass: "private" };
    },
  };
}

test("C-00f1743f Each call is answered by its own rule", async () => {
  assert.equal(typeof startFakeLlm, "function");
  assert.equal(AUTHOR_PREAMBLE, P, "AUTHOR_PREAMBLE equals the author preamble");
  const fake = await startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK });
  try {
    for (const row of ROWS) {
      const answer = await ask(fake.origin, row.user, row.system);
      assert.equal(answer.text, row.text, `${row.label} answer text`);
      assert.equal(fake.calls().at(-1)?.ruleId, row.ruleId, `${row.label} ruleId`);
    }
  } finally {
    await fake.close();
  }
});

test("C-0fdc091c The drafts are what the journey needs", () => {
  assert.equal(typeof validateFlowText, "function");
  assert.equal(typeof flowCapabilities, "function");
  assert.equal(typeof parseFlowText, "function");
  const catalogue = withContext();

  const bad = validateFlowText(AUTHOR_BAD_DRAFT, "yaml", catalogue);
  assert.equal(bad.errors.length, 1, "the bad draft gives exactly one error");
  assert.deepEqual(bad.errors[0], {
    layer: "L2",
    code: "L2_UNKNOWN_BLOCK",
    node: "lookup",
    path: "/nodes/lookup/uses",
    message: 'block "crm.lookup_account@1" is not in the catalogue',
  });

  const clean = validateFlowText(AUTHOR_CLEAN_DRAFT, "yaml", catalogue);
  assert.equal(clean.ok, true, "the clean draft is valid");
  assert.deepEqual(clean.warnings, [], "the clean draft has no warning");

  const parsed = parseFlowText(AUTHOR_CLEAN_DRAFT, "yaml");
  assert.equal(parsed.ok, true, "the clean draft parses");
  if (!parsed.ok) return;
  assert.deepEqual(flowCapabilities(parsed.doc as Flow, catalogue), {
    reads_untrusted: false,
    reads_private: true,
    has_send_or_pay: false,
  });

  const parsedBad = parseFlowText(AUTHOR_BAD_DRAFT, "yaml");
  assert.equal(parsedBad.ok, true, "the bad draft parses");
  if (!parsedBad.ok) return;
  assert.equal((parsedBad.doc as { flow: string }).flow, AUTHOR_FLOW_ID);
  assert.equal((parsed.doc as { flow: string }).flow, AUTHOR_FLOW_ID);

  assert.ok(!AUTHOR_BAD_DRAFT.includes("outcome"), "the bad draft holds no outcome");
  assert.ok(!AUTHOR_CLEAN_DRAFT.includes("outcome"), "the clean draft holds no outcome");
});
