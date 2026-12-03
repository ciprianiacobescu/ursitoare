# Delivered shapes taken by add-authority-differ

Declarations from main@65a542e3 (`file:line`; `…` elides unused members), each read in the file named. Only openspec documents changed since 96332d54.

```ts
// src/authoring/format/types.ts
:13       export type Effect = "read" | "write" | "send" | "pay";
:17-31    export type NodeKind = "block" | "code" | "llm.extract" | "llm.generate" | "llm.decide" | "agent" | "switch" | "human.approval" | "human.form" | "foreach" | "subflow" | "delegate" | "wait" | "end";
:76-84    export interface BlockHook { id: string; kind: "block"; when?: HookWhen; input?: Values; uses: string; with: Values; on_error?: "fail" | "continue" }
:86       export type HookDef = CodeHook | BlockHook;
:88-93    export interface HookRule { id: string; match?: HookSelector; pre?: HookDef; post?: HookDef }
:95-99    export interface NodeBase { tags?: string[]; pre?: HookDef[]; post?: HookDef[] }
:101-107  export interface ContextSource { source: string; tier?: string; scope?: …; budget?: …; on_unanswerable?: string }
:109-116  export interface LlmTuning { model_profile?: string; profile?: string; skills?: string[]; skill_mode?: "bound" | "catalog"; context?: ContextSource[]; context_budget?: { total_tokens: number } }
:120      type LlmFields = LlmTuning & { input: Values; instructions: string };
:122      export type BlockNode = NodeOf<"block", { uses: string; with: Values; next?: string }>;
:145-148  export type LlmDecideNode = NodeOf<"llm.decide", LlmFields & { outcomes: string[]; cases: { [outcome: string]: string } }>;
:150-160  export type AgentNode = NodeOf<"agent", LlmTuning & { input: Values; goal: string; tools: string[]; max_steps: number; output_schema: JsonSchema; next?: string }>;
:234-244  export interface Flow { ursitoare: string; flow: string; version: string; description?: string; inputs: JsonSchema; start: string; nodes: { [id: string]: FlowNode }; hooks?: HookRule[]; expose?: "mcp" }
// src/authoring/format/catalogue.ts
:5-14     export interface BlockDef { effect: Effect; description?: string; input: JsonSchema; output: JsonSchema; untrusted_fields?: string[]; data_class?: "public" | "private"; untrusted_result?: boolean; unsafe_to_retry?: boolean }
:34-42    export interface Catalogue { block(ref: string): BlockDef | undefined; modelProfile(ref: string): ModelProfileDef | undefined; role(name: string): RoleDef | undefined; delegateTarget(…): …; flow(…): …; delegateWorkflows?(…): … }
:44       export const emptyCatalogue: Catalogue   // frozen; every lookup answers undefined
// src/authoring/format/nodes.ts
:27       export function valueFields(node: unknown): ValueField[]   // ValueField = { field: string; value: unknown }; for llm.extract, llm.generate, llm.decide and agent: [{ field: "input", value: node.input }] when input is defined, else []
// src/authoring/format/canonical.ts
:102      function sortValue(value: unknown): unknown   // arrays map in order; objects: entries whose value is undefined dropped, keys sorted ascending (< on strings), recursively
:119      export function stableStringify(value: unknown): string   // JSON.stringify(sortValue(value))
// src/authoring/hooks/model.ts (exported through src/authoring/index.ts:12 and src/authoring/hooks/index.ts)
:26-31    export interface HookPlacement { phase: "pre" | "post"; hook: HookDef; ruleId: string | null; label: string }
:33       export const HOOKLESS_KINDS: readonly NodeKind[] = ["agent", "foreach", "human.form", "subflow"];
:105-109  export function hookPlacements(flow: Flow, nodeId: string, catalogue: Catalogue): { pre: HookPlacement[]; post: HookPlacement[] }   // empty for an unknown node id and for a HOOKLESS kind; own hooks and the flow's rule hooks whose `match` selects the node; never throws on odd shapes
:153-156  export function augmentedSuccessors(flow: Flow, catalogue: Catalogue): ReadonlyMap<string, readonly string[]>   // every node id of flow.nodes to its successor ids: the successor fields (`next`, `cases`, `default`, …) that name an existing node plus the `routes` of its post hooks that name one
// src/grants (exported through src/grants/index.ts:9)
src/grants/types.ts:33-38  export interface Reconfirmation { grantId: string; nodeId: string; from: string | null; to: string | null }
// test/support/catalogue/flows.ts
:60       export function loadTestFlow(name: string): Flow   // name "rf-1-core" | "rf-1-core-approval" | "rf-1-invoice-intake"; parses test/support/catalogue/flows/<name>.yaml
// test/arch/sources.ts
:129-134  export interface ImportRef { specifier: string | null; line: number; typeOnly: boolean; dynamic: boolean }
:162      export function collectImports(file: SourceFile): ImportRef[]   // SourceFile = { path: string; text: string }; `import type { … }` is typeOnly true
```

## The `rf-1-core` flow (`test/support/catalogue/flows/rf-1-core.yaml`)

`start` `fetch_invoice`. Nodes in file order, with the fields the facts read: `fetch_invoice` (`block`, `uses` `invoices.get@1`, `next` `extract`); `extract` (`llm.extract`, no `profile`, no `model_profile`, no `skills`, no `context`, `next` `lookup_vendor`); `lookup_vendor` (`block`, `uses` `erp.lookup_vendor@1`, `next` `normalize`); `normalize` (`code`, `next` `classify`); `classify` (`llm.decide`, `input` `{ vendor_status: "${{ nodes.lookup_vendor.output.status }}", amount: "${{ nodes.normalize.output.amount }}", is_large: "${{ nodes.normalize.output.is_large }}" }`, `instructions` `Reject blocked vendors. Send large amounts for review. Auto-approve the rest.`, `outcomes` `[auto_approve, needs_review, reject]`, `cases` `{ auto_approve: pay, needs_review: notify_rejection, reject: notify_rejection }`); `pay` (`block`, `uses` `erp.create_payment@1`, `next` `done`); `notify_rejection` (`block`, `uses` `mail.send@1`, `next` `rejected`); `done` and `rejected` (`end`). No `hooks`, no `pre` or `post`, no agent.

## Effects of the blocks the tests use (`test/support/catalogue/blocks.v0.json`)

`invoices.get@1`, `erp.lookup_vendor@1`, `docs.fetch@1`: `read`; `erp.create_payment@1`: `pay`; `mail.send@1`: `send`; `erp.flag_vendor@1`: `write`. The tests build their own catalogue over `emptyCatalogue` with these effects (test-plan.md § Facts rows), so no test reads the JSON file.
