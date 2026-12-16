# Delivered shapes taken by add-llm-author

Merged code at main@40e07ddf (`file:line`). Only what the code or a test of this change uses.

```ts
// merged
registry/flows/versions.ts:62,185  saveFlowVersion(tx, ctx, { flowId, format, text, requestedBy? }, { kind: "user", userId }, opts?): Promise<{ version: { number; hash; state; requestedBy: string | null }; created: boolean }>;  getVersion(tx, ctx, flowId, hash): Promise<{ text; state; ... } | null>
registry/flows/flows.ts:152,203    createFlow(tx, ctx, { name, ownerTeam }, actor, opts?);  getFlow(tx, ctx, flowId): Promise<{ ownerTeam; latest: { hash; ... } | null } | null>
authoring/validate/validate.ts:81  validateFlowText(text, format, catalogue): { ok; errors: Issue[]; warnings: Issue[] }   // Issue { layer; code; node: string | null; path; message }
authoring/taint/capabilities.ts:239,266  capabilityEvidence(flow, catalogue): { reads_untrusted; reads_private; has_send_or_pay: { at; tool }[] };  flowCapabilities(flow, catalogue): three booleans
audit/append.ts:19                 appendAudit(tx, ctx, { eventType; actor; target?; payload? }, opts?)   // a payload key naming a secret is refused
config/config.ts:17,24             Env; AppConfig { ...; egress? }   config/errors.ts:3  ConfigError(code, variable, reason)
test/support                       seedFlowActors(db, ctx, [{ subject, roles, teams }], clock): { [subject]: userId };  withTestDatabase;  loadTestCatalogue()
```

In plan: `add-policy-lint` gives `LintFinding { code: LintCode; node: string; path: string; message: string }` (`LintCode` `LINT_NO_GRANT` or `LINT_LLM_DENIED`) and the eight names that its `src/assist/index.ts` exports. This change takes no M9 shape.
