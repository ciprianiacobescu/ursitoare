# Delivered shapes taken by add-policy-lint

Declarations from the merged code at main@40e07ddf (`file:line`), read in the file named; only what a test or the code of this change uses, or what the design names as the source of an input. This unit takes no name from a change that is still in a plan.

```ts
// src/authoring (merged; every name below is exported through src/authoring/index.ts)
authoring/format/types.ts:17-31    type NodeKind = "block" | "code" | "llm.extract" | "llm.generate" | "llm.decide" | "agent" | "switch" | "human.approval" | "human.form" | "foreach" | "subflow" | "delegate" | "wait" | "end"
authoring/format/types.ts:114-122  interface LlmTuning { model_profile?: string; profile?: string; skills?: string[]; skill_mode?: "bound" | "catalog"; context?: ContextSource[]; context_budget?: { total_tokens: number }; budget?: LlmBudget }   // a node's profile fields are optional strings
authoring/format/types.ts:128      type BlockNode = NodeOf<"block", { uses: string; with: Values; next?: string }>
authoring/format/types.ts:141-158  LlmExtractNode, LlmGenerateNode (LlmFields + output_schema + next?) and LlmDecideNode (LlmFields + outcomes + cases + abstain_outcome?), each with `kind` "llm.extract", "llm.generate", "llm.decide"
authoring/format/types.ts:228,244  type FlowNode = BlockNode | CodeNode | ... | EndNode (one member per node kind);  interface Flow { ursitoare: string; flow: string; version: string; description?: string; inputs: JsonSchema; start: string; nodes: { [id: string]: FlowNode }; hooks?: HookRule[]; expose?: "mcp" }
authoring/format/refs.ts:174       escapePointer(segment: string): string   // segment.replace(/~/g, "~0").replace(/\//g, "~1"); the validator builds every node path as `/nodes/${escapePointer(id)}${rest}` (validate/l2.ts:14, validate/l1.ts:69)
authoring/validate/types.ts:3-11   type Layer = "L1" | "L2" | "L3" | "H";  interface Issue { layer: Layer; code: string; node: string | null; path: string; message: string }   // LintFinding is this shape without `layer`, and with a non-null `node`
authoring/validate/codes.ts:1,52,60  FLOW_ERROR_CODES, FLOW_WARNING_CODES, FLOW_RESERVED_CODES: readonly string[] (the last is ["INTERNAL_ERROR"]); exported through validate/index.ts:4
// src/grants (merged; shapes that api reads to fill LintInput.grants: this unit imports none of them)
grants/types.ts:7,17               type GrantSubject = { kind: "role"; role: string } | { kind: "user"; userId: string };  interface GrantRecord { id: string; subject: GrantSubject; tool: string; scope: GrantScope; args: ArgConstraint[]; fingerprints: string[]; state: "active" | "revoked"; ... }   // scope is { kind: "any_step" } or { kind: "node"; flowId: string; nodeId: string }
grants/policy-sets.ts:19           interface PolicySetRecord { tenantId: string; version: string; source: string; grantIds: string[]; deployedBy: string; deployedAt: string }   // currentPolicySet (policy-sets.ts:300) names the grant ids of the deployed set
// test support (merged)
test/support/catalogue/flows.ts:60 loadTestFlow(name: string): Flow   // name "rf-1-invoice-intake" | "rf-1-core" | "rf-1-core-approval"; parses test/support/catalogue/flows/<name>.yaml
// test/arch (merged)
test/arch/modules.ts:99            assist: { allowed: ["core", "authoring", "llm", "registry", "pdp", "observability"] }   // the module row this unit leaves as it is
```

The lintable nodes of `test/support/catalogue/flows/rf-1-invoice-intake.yaml` (11 nodes in all): `fetch_invoice` (`:12-14`, `block`, `uses: invoices.get@1`), `extract` (`:18-19`, `llm.extract`, no profile field), `lookup_vendor` (`:32-34`, `block`, `uses: erp.lookup_vendor@1`), `normalize` (`:38`, `code`), `classify` (`:58-59`, `llm.decide`, no profile field), `approval` (`:70-71`, `human.approval`), `pay` (`:79-81`, `block`, `uses: erp.create_payment@1`), `archive` (`:88-89`, `delegate`), `notify_rejection` (`:98-100`, `block`, `uses: mail.send@1`), and the two `end` nodes `done` and `rejected` (`:106`, `:111`). So the flow has four block nodes and two model nodes, which `test-plan.md` rows T2, O1, X2 and X3 rely on.

In-plan names: none taken. `design.md` names two M9 behaviours for context only (the order in which a run picks a node's profile; the request builder the run's call path uses); this unit imports no name from them.
