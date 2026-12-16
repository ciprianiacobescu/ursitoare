import assert from "node:assert/strict";
import { test } from "node:test";

import { loadTestCatalogue } from "../../test/support/catalogue/loader.ts";
import { parseCatalogueFlow } from "../../test/support/catalogue/flows.ts";
import type { AuthorCapabilities } from "./capabilities.ts";
import { capabilitiesOf } from "./capabilities.ts";

const PAY_TEXT = `ursitoare: "0.1"
flow: ap-limit-check
version: 1.0.0
inputs:
  type: object
  properties:
    invoice_id: { type: string }
  required: [invoice_id]
start: fetch
nodes:
  fetch:
    kind: block
    uses: invoices.get@1
    with:
      invoice_id: "\${{ inputs.invoice_id }}"
    next: extract
  extract:
    kind: llm.extract
    input:
      text: "\${{ nodes.fetch.output.raw_text }}"
    instructions: Extract the vendor and the amount.
    output_schema:
      type: object
      properties:
        vendor_id: { type: string }
        amount: { type: number }
      required: [vendor_id, amount]
    next: pay
  pay:
    kind: block
    uses: erp.create_payment@1
    with:
      vendor_id: "\${{ nodes.extract.output.vendor_id }}"
      amount: "\${{ nodes.extract.output.amount }}"
      currency: EUR
      reference: "\${{ inputs.invoice_id }}"
    next: done
  done:
    kind: end
    status: completed
`;

const HUMAN_TEXT = `ursitoare: "0.1"
flow: ap-limit-check
version: 1.0.0
inputs: { type: object }
start: done
nodes:
  done:
    kind: end
    status: completed
`;

test("C-be499e0e capabilitiesOf reports the flags and the sites of PAY", () => {
  const flow = parseCatalogueFlow(PAY_TEXT, "PAY");
  let got: AuthorCapabilities | undefined;
  assert.doesNotThrow(() => {
    got = capabilitiesOf(flow, loadTestCatalogue());
  });
  assert.deepEqual(got, {
    reads_untrusted: true,
    reads_private: true,
    has_send_or_pay: true,
    evidence: {
      reads_untrusted: [{ at: "/nodes/fetch/uses", tool: "invoices.get@1" }],
      reads_private: [{ at: "/nodes/fetch/uses", tool: "invoices.get@1" }],
      has_send_or_pay: [{ at: "/nodes/pay/uses", tool: "erp.create_payment@1" }],
    },
  });
});

test("C-be499e0e capabilitiesOf reports no flag and no site for HUMAN", () => {
  const catalogue = loadTestCatalogue();
  let human: AuthorCapabilities | undefined;
  let pay: AuthorCapabilities | undefined;
  assert.doesNotThrow(() => {
    human = capabilitiesOf(parseCatalogueFlow(HUMAN_TEXT, "HUMAN"), catalogue);
    pay = capabilitiesOf(parseCatalogueFlow(PAY_TEXT, "PAY"), catalogue);
  });
  assert.deepEqual(human, {
    reads_untrusted: false,
    reads_private: false,
    has_send_or_pay: false,
    evidence: { reads_untrusted: [], reads_private: [], has_send_or_pay: [] },
  });
  assert.equal(pay?.has_send_or_pay, true);
});
