export const AP_LIMIT_URI: string = "resource://policies/ap-limits";

export const AP_LIMIT_FACT_TEXT: string = "AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.";

export const AUTHOR_DESCRIPTION: string =
  "M10-JOURNEY-ASSIST: check an amount against the approved limit";

export const AUTHOR_FLOW_ID: string = "ap-limit-check";

export const AUTHOR_BAD_DRAFT: string = `ursitoare: "0.1"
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

export const AUTHOR_CLEAN_DRAFT: string = `ursitoare: "0.1"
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
