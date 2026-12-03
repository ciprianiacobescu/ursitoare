// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { TestMocks } from "../../../src/interpreter/index.ts";

export const LLM_MOCKS: TestMocks = {
  fetch_invoice: [
    {
      output: {
        invoice_id: "inv-1",
        vendor_name: "Acme",
        raw_text: "Invoice inv-1 from Acme: total 120.50 USD, due 2026-12-31",
      },
    },
  ],
  extract: [
    {
      output: { vendor_name: "Acme", amount: 120.5, currency: "usd", due_date: "2026-12-31" },
    },
  ],
  lookup_vendor: [{ output: { vendor_id: "v1", status: "active" } }],
  classify: [
    { output: { outcome: "auto_approve", rationale: "Active vendor and a small amount." } },
  ],
  pay: [{ output: { payment_id: "pay-1", status: "paid" } }],
  notify_rejection: [{ output: { message_id: "m1" } }],
};

export const PORT_MOCKS: TestMocks = {
  extract: [
    { output: { vendor: "Acme" } },
    { error: { code: "E_DOWN", message: "secret-text" } },
  ],
};
