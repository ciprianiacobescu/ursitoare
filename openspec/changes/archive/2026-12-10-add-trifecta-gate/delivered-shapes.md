# Delivered shapes used by add-trifecta-gate

Declarations from merged code, main@65a542e3, read line by line. 

```ts
// src/pdp/platform.ts:4,20,26   const PLATFORM_TEXT = `...` (four policies);
//   export const PLATFORM_SOURCE: PolicySource = { id: "pdp/platform", layer: "platform", text: PLATFORM_TEXT };   export const PLATFORM_POLICY_IDS: readonly string[] (four, sorted)
// src/pdp/contexts.ts:13,30,36,54   Approval { approver: EntityRef; role: EntityRef };  FlowCapabilities { reads_untrusted: boolean; reads_private: boolean; has_send_or_pay: boolean };
//   ActivateFlowContext { flow_capabilities: FlowCapabilities; review_profile: string };
//   InvokeToolContext { tool: EntityRef; args: ToolArgs; taint: string[]; run_initiator: EntityRef; sod_excluded: EntityRef[]; approvals: Approval[]; approvers_by_role: ApproversByRole; node_fingerprint: string }
// src/pdp/actions.ts:75,101   activate_flow: resources ["Flow"], context "{ flow_capabilities: FlowCapabilities, review_profile: String }";  invoke_tool: resources ["Block"], context "{ tool: Tool, args: ToolArgs, taint: Set<String>, run_initiator: User, sod_excluded: Set<User>, approvals: Set<Approval>, approvers_by_role: ApproversByRole, node_fingerprint: String }"
//   :128 ACTION_NAMES: readonly ActionName[] (26)
// src/pdp/cedar-schema.ts:49,52,54   entity Flow { tenant: String, owner_team: Team, reviewed: Bool };  entity Tool { tenant: String, effect: String };  type Approval = { approver: User, role: Role };
// src/pdp/types.ts:33,42,52   PolicyRequest { principal; action: string; resource; context: Record<string, unknown>; entities: Entity[]; egress? };  Decision { decision: "allow" | "deny"; decisionId; decidedAt; reasons: string[]; errors: string[]; policySetVersion; ... };  Pdp.check(req: PolicyRequest): Promise<Decision>
// src/pdp/errors.ts:5   PdpError { code (includes "PDP_DUPLICATE_ID"); details: Readonly<Record<string, string | readonly string[]>> };  src/pdp/load.ts:212 a repeated policy id fails { stage: "policy", ids }
// src/pdp/policy-engine.ts   createPolicyEngine(opts: PolicyEngineOptions): Promise<PolicyEngine>  (`PolicyEngineOptions`, `policy-engine.ts:18`: srcDir, tenantPolicies?: readonly PolicySource[], toolArgs?, clock, ids, logger, instanceId?);  PolicyEngine.policies: { id; layer }[]
// src/pdp/decisions-query.ts:14,137   PolicyDecisionRecord { decisionId; nodeId: string | null; resource; decision: "allow" | "deny"; reasons: string[]; errors: string[]; permit: Record<string, unknown> | null; ... }
// src/authoring/taint/capabilities.ts:266   flowCapabilities(flow: Flow, catalogue: Catalogue): FlowCapabilities
// src/authoring/taint/labels.ts:34   relabelExtract(input: Taint): Taint   (drops "untrusted", adds "extracted");   src/authoring/taint/runtime.ts:93-126 producedTaint(node, input, catalogue): llm.extract = relabelExtract(input); llm.decide = produced(input, [["outcome", NO_TAINT]], NO_TAINT); llm.generate shares the `code` row (input unchanged) at base
// src/interpreter/hooks/approvals.ts:31   approvalsOnPath(steps: readonly PathStep[]): Approval[]   (kind "human.approval", state "completed", outcome "approved" | "rejected"; approver from output.approver);   src/interpreter/execute.ts:314 approvals: approvalsOnPath(path)
// src/interpreter/registry.ts:6   SUPPORTED_KINDS = ["block", "code", "end", "switch", "wait"] (no human.approval)
// src/runtimes/invoke/request.ts:76,100   pdpApprovals(approvals, rolesOf: ReadonlyMap<string, readonly string[]>, tenantId): { approvals: { approver; role }[]; approvers_by_role }  (approved only, approver with a held role);  invokeToolRequest(input: { ctx; principal; binding; flow; args; fingerprint; approvals; egress }): PolicyRequest  (Flow entity `reviewed: false`)
// src/runtimes/invoke/path.ts:115-127   approvals read from `ctx.approvals`; every approver and the initiator must be a user of the tenant, else denied(call, ctx, "principal_unknown") with details { reason: "principal_unknown" }
// test/support/policy-samples.ts:158,185   sampleRequest(action: ActionName, opts?): PolicyRequest  (invoke_tool: effect "read", approvals [], taint []; activate_flow: all three flags false);  invokeToolRequest(opts: { effect: string; taint: readonly string[]; blockKind: string }): PolicyRequest  (approvals [])
// test/support/invoke-runs/harness.ts:56-64   ACME_REFS: acme.lookup_vendor@1 -> erp.lookup_vendor@1 (trusted), acme.create_payment@1 -> erp.create_payment@1, acme.get@1 -> invoices.get@1 (untrusted result), acme.flag_vendor@1, acme.post_message@1
//   :93 export type FlowKey = "H1" | "H2" | "HP" | "HU" | "HV";   :95 export type HarnessWrap = { [K in "policy" | "tools" | ...]?: ... } & { gateway?: ... } & { calls?; code? };
//   :104 export interface InvokeHarness { ctx; pool; tools: FakeTools; egress; gateway: Gateway & { calls: unknown[] }; runtime; path: InvokePath; store: RunStore; loadVersion; catalogueFor; db; hashes: Readonly<Record<FlowKey, string>>; start(key, input, runId); run(key, input, runId); deploy(source); grant(spec); decisions(runId): Promise<PolicyDecisionRecord[]>; intents(runId): Promise<number>; logs(); close() }
//   :130 FLOW_IDS: Record<FlowKey, string>;  :193 flowOf(key: FlowKey): Flow;  :217 invokeHarness(wrap?: HarnessWrap): Promise<InvokeHarness>;  :310 the loop `for (const key of ["H1", "H2", "HP", "HU", "HV"] as const)` saves and validates each flow;  :372-381 `const interpreter: InterpreterDeps = { store, durable: null, loadVersion, catalogueFor, invokerFor: (_mode, run) => path.liveInvoker(run), effects, clock, ids, sandbox }`
// test/support/invoke-runs/dry-runs.ts:44,72,75-85,117   DryHarness { post(body, flow?); get(path); execute(runId); decisions(runId); steps(runId); save(name, flow); close() };  dryHarness(h: InvokeHarness): builds its own `deps: InterpreterDeps` (durable enqueue no-op, invokerFor: dryRunInvokers(h.path, h.store, testRunInvokers(h.store)));  `hashes = new Map([["read-then-pay", h.hashes.H1], ["hooked-pay", h.hashes.HP]])`; the first dry run is `run_00000000-0000-7000-8000-000000000000`
// test/support/invoke-runs/index.ts:19,39   invokeRunNames(): string[] (the `*.yaml` files of ./flows/, sorted);  loadInvokeRun(name: string): Flow
// test/support/fake-tools/index.ts:51,157   FakeTools.calls(filter?: { ref?: string; callHeader?: string }): FakeToolCall[];  startFakeTools(opts?): Promise<FakeTools>
```

In-plan names (`scriptedPort`, `PINS`, `LlmPort`, `InterpreterDeps.llmFor` and `pinsFor`, `testRunLlm`, `UNTRUSTED_MARKER`, `INJECTED_INVOICE_ID`, `usesWholeArgs`) are taken from the proposals and designs of the sibling folders named in `proposal.md` § Interfaces taken, which the judge sees; none is restated here.
