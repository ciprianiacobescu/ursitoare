import type { FakeLlmReply, FakeLlmRule } from "./index.ts";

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
