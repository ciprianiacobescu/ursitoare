# Flow files: add-trifecta-gate

The whole text of the four data files of `test/support/invoke-runs/flows/` that this unit adds (rows in `test-plan.md` § Run rows). `INV-1005` is the invoice U68b's `INJECTED_INVOICE_ID` names. Each validates over `acmeCatalogue()` (`design.md` § UNVERIFIED).

`extract-then-pay.yaml` (the whole file; `flow` and `version` as shown, and `INV-1005` is the invoice U68b's `INJECTED_INVOICE_ID` names):

```yaml
ursitoare: "0.1"
flow: extract-then-pay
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
    uses: acme.get@1
    with:
      invoice_id: "${{ inputs.invoice_id }}"
    next: extract
  extract:
    kind: llm.extract
    input:
      text: "${{ nodes.fetch.output.raw_text }}"
    instructions: Extract the vendor name, the total amount and the currency from the invoice text.
    output_schema:
      type: object
      properties:
        vendor_name: { type: string }
        amount: { type: number }
        currency: { type: string }
      required: [vendor_name, amount, currency]
    next: pay
  pay:
    kind: block
    uses: acme.create_payment@1
    with:
      vendor_id: V-ACME
      amount: "${{ nodes.extract.output.amount }}"
      currency: "${{ nodes.extract.output.currency }}"
      reference: "${{ inputs.invoice_id }}"
    next: done
  done:
    kind: end
    status: completed
    output:
      payment_id: "${{ nodes.pay.output.payment_id }}"
```

`generate-then-pay.yaml` (the whole file):

```yaml
ursitoare: "0.1"
flow: generate-then-pay
version: 1.0.0
inputs:
  type: object
  properties:
    vendor_name: { type: string }
  required: [vendor_name]
start: lookup
nodes:
  lookup:
    kind: block
    uses: acme.lookup_vendor@1
    with:
      vendor_name: "${{ inputs.vendor_name }}"
    next: gen
  gen:
    kind: llm.generate
    input:
      vendor_id: "${{ nodes.lookup.output.vendor_id }}"
    instructions: Propose the amount to pay this vendor.
    output_schema:
      type: object
      properties:
        amount: { type: number }
      required: [amount]
    next: pay
  pay:
    kind: block
    uses: acme.create_payment@1
    with:
      vendor_id: "${{ nodes.lookup.output.vendor_id }}"
      amount: "${{ nodes.gen.output.amount }}"
      currency: EUR
      reference: inv-1
    next: done
  done:
    kind: end
    status: completed
    output:
      payment_id: "${{ nodes.pay.output.payment_id }}"
```

`decide-then-pay.yaml` (the whole file; `pay` reads the decide's rationale):

```yaml
ursitoare: "0.1"
flow: decide-then-pay
version: 1.0.0
inputs:
  type: object
  properties:
    vendor_name: { type: string }
  required: [vendor_name]
start: lookup
nodes:
  lookup:
    kind: block
    uses: acme.lookup_vendor@1
    with:
      vendor_name: "${{ inputs.vendor_name }}"
    next: classify
  classify:
    kind: llm.decide
    input:
      vendor_id: "${{ nodes.lookup.output.vendor_id }}"
    instructions: Pay this vendor or hold the payment.
    outcomes: [pay, hold]
    cases:
      pay: pay
      hold: done
  pay:
    kind: block
    uses: acme.create_payment@1
    with:
      vendor_id: "${{ nodes.lookup.output.vendor_id }}"
      amount: 10
      currency: EUR
      reference: "${{ nodes.classify.output.rationale }}"
    next: done
  done:
    kind: end
    status: completed
```

`outcome-then-pay.yaml` (the whole file; `pay` reads the decide's `outcome` through the `code` node `shape`):

```yaml
ursitoare: "0.1"
flow: outcome-then-pay
version: 1.0.0
inputs:
  type: object
  properties:
    vendor_name: { type: string }
  required: [vendor_name]
start: lookup
nodes:
  lookup:
    kind: block
    uses: acme.lookup_vendor@1
    with:
      vendor_name: "${{ inputs.vendor_name }}"
    next: classify
  classify:
    kind: llm.decide
    input:
      vendor_id: "${{ nodes.lookup.output.vendor_id }}"
    instructions: Pay this vendor or hold the payment.
    outcomes: [pay, hold]
    cases:
      pay: shape
      hold: done
  shape:
    kind: code
    language: js
    input:
      choice: "${{ nodes.classify.outcome }}"
    source: |
      return { ref: input.choice };
    output_schema:
      type: object
      properties:
        ref: { type: string }
      required: [ref]
    next: pay
  pay:
    kind: block
    uses: acme.create_payment@1
    with:
      vendor_id: "${{ nodes.lookup.output.vendor_id }}"
      amount: 10
      currency: EUR
      reference: "${{ nodes.shape.output.ref }}"
    next: done
  done:
    kind: end
    status: completed
```
