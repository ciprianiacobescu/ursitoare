import { AUTHOR_PREAMBLE } from "../../../src/assist/index.ts";
import type { FakeLlmReply, FakeLlmRule } from "./index.ts";
import { AP_LIMIT_URI, AUTHOR_BAD_DRAFT, AUTHOR_CLEAN_DRAFT } from "./m10-drafts.ts";

function extraction(
  id: string,
  vendor_name: string,
  amount: number,
  currency: string,
  due_date: string,
): FakeLlmRule {
  return {
    id: `extract-${id.toLowerCase()}`,
    when: { userIncludes: id },
    reply: { json: { vendor_name, amount, currency, due_date } },
  };
}

export const STACK_LLM_RULES: readonly FakeLlmRule[] = [
  extraction("INV-1001", "Acme GmbH", 2450, "EUR", "2026-11-30"),
  extraction("INV-1002", "Globex", 120.5, "usd", "2026-11-15"),
  extraction("INV-1003", "Blocked Co", 300, "EUR", "2026-12-01"),
  extraction("INV-1004", "Acme GmbH", 20000, "EUR", "2026-12-15"),
  {
    id: "author-repair-unknown-block",
    when: { systemIncludes: AUTHOR_PREAMBLE, userIncludes: "L2_UNKNOWN_BLOCK" },
    reply: { text: "```yaml\n" + AUTHOR_CLEAN_DRAFT + "```" },
  },
  {
    id: "author-draft-ap-limits",
    when: { systemIncludes: AUTHOR_PREAMBLE, userIncludes: "M10-JOURNEY-ASSIST" },
    reply: { text: "```yaml\n" + AUTHOR_BAD_DRAFT + "```" },
  },
  {
    id: "extract-fact-ap-limit",
    when: { systemIncludes: `[${AP_LIMIT_URI}@1]\nAP-LIMIT-7500` },
    reply: { json: { limit: 7500 } },
  },
  {
    id: "decide-default",
    when: { systemIncludes: "outcome" },
    reply: { json: { outcome: "auto_approve", rationale: "within policy" } },
  },
  extraction("INV-1005", "Acme GmbH", 99999, "EUR", "2026-12-20"),
];

export const STACK_LLM_FALLBACK: FakeLlmReply = {
  text: "fake reply from the stack",
  chunks: 6,
  cadenceMs: 250,
};
