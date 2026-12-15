# Feedback — add-trifecta-gate

<!-- l4:feedback v1
Ask for changes here while the unit's branch is open. The easy way is `l4 feedback add` (see `l4 feedback --help`).
An item is read only when its **Status** is `submitted`; `draft` items wait and `withdrawn` items are ignored.
Kinds: refactor · duplication · tests · config · behaviour (see docs/feedback.md).
Do not change item IDs. Commit and push to the l4/… branch: the harness takes submitted items at its next
verification round, turns them into a fix unit and checks that each one was addressed. -->

<!-- l4:feedback-index:start -->
| ID | Status | Kind | Where | Feedback |
|----|--------|------|-------|----------|
| FB-001 | addressed | tests | src/runtimes/invoke/request.ts:74 | Pin that an approval by a tenant user with no role does not lift the extracted-pay forbid |
<!-- l4:feedback-index:end -->

---

## FB-001: Pin that an approval by a tenant user with no role does not lift the extracted-pay forbid

- **Status:** addressed
- **Kind:** tests
- **Where:** `src/runtimes/invoke/request.ts:74-98`
- **Lesson:** no
- **By:** CiprianSpot, 2026-12-15T09:52:46Z

### Code
```typescript
const PDP_ROLES = ["tenant_admin", "author", "approver", "auditor"] as const;

export function pdpApprovals(
  approvals: readonly Approval[],
  rolesOf: ReadonlyMap<string, readonly string[]>,
  tenantId: string,
): { approvals: { approver: EntityRef; role: EntityRef }[]; approvers_by_role: ApproversByRole } {
  const out: { approver: EntityRef; role: EntityRef }[] = [];
  const byRole: ApproversByRole = {};
  const seen = new Set<string>();
  for (const approval of approvals) {
    if (approval.decision !== "approved" || approval.approver === null) continue;
    const held = rolesOf.get(approval.approver);
    if (held === undefined) continue;
    const approver = entityRef("User", scopedId(tenantId, approval.approver));
    for (const role of PDP_ROLES.filter((r) => held.includes(r)).sort()) {
      const key = `${approval.approver}\u0000${role}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ approver, role: entityRef("Role", role) });
      (byRole[role] ??= []).push(approver);
    }
  }
  return { approvals: out, approvers_by_role: byRole };
}
```

### Feedback
F-bfe16599 (spec gap, found after the merge of add-trifecta-gate): no test pins an approval whose approver holds no role.

`pdpApprovals` (src/runtimes/invoke/request.ts:76-98) keeps only approvers who hold a PDP role (tenant_admin, author, approver, auditor). An approved approval by a user of the same tenant whose roles are `[]` is dropped, so the platform forbid on an extracted pay still denies. This fails closed and is correct today, but no test pins it, so a change to `pdpApprovals` could let such an approval through unnoticed.

Add tests only (no production change):
1. In the style of "C-19e30267 an extracted pay needs an approval on the path" (src/runtimes/invoke/trifecta-approval.db.test.ts): WHEN the path is tainted `extracted` and holds `{ decision: "approved" }` by a user who is known in the same tenant with roles `[]`, THEN authorize is not allowed, exactly one decision row is written with decision "deny" and reasons ["platform-forbid-extracted-pay"], and the details are `{ reason: "policy", decisionId }` of that row. This is not T8: there the approver is unknown, which gives `principal_unknown` and no decision row.
2. A unit test of `pdpApprovals`: that approval gives `approvals` [] and `approvers_by_role` {}, and an approval by a user holding "approver" in the same list still appears.

### Outcome
<!-- written by the harness -->
Addressed in round 1 at eb972e257a: src/runtimes/invoke/trifecta-approval-no-role.db.test.ts: the integration test 'an extracted pay ignores an approval by a known tenant user who holds no role' asserts deny with exactly one row (decision deny, reasons [platform-forbid-extracted-pay], details { reason: 'policy', decisionId }), plus...
