# Questions — add-llm-port

<!-- l4:questions v1
How to answer: write under "### Answer" and set **Status** to `answered`.
To accept the clarifier's suggestion as-is, set **Status** to `accepted`.
Status values: open · answered · accepted · answered-by-clarifier · dismissed · superseded
Kind values: technical · product · ambiguous · verdict · harness. For a `verdict` question, start the answer with `accept` or
`reject`, then give your reason; for a `harness` question, with `accept` or `retry`.
Do not change question IDs. Commit and push to the l4/… branch to resume the run. -->

<!-- l4:index:start -->
| ID | Status | Blocking | Kind | Question |
|----|--------|----------|------|----------|
| Q-001 | accepted | 1.1 | technical | src/runs/store/put-payload.db.test.ts:38 payloadCounts cannot see RLS rows through ownerPool (assertions at :75 and :111) |
| Q-002 | accepted | 5.1 | technical | port-errors.db.test.ts:334, :339 and :399: F10, F11 and F14 expect decision rows that the merged prepareCall never writes |
<!-- l4:index:end -->

---

## Q-001: src/runs/store/put-payload.db.test.ts:38 payloadCounts cannot see RLS rows through ownerPool (assertions at :75 and :111)

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 1.1
- **Kind:** technical
- **Asked:** 2026-12-09T20:12Z by hy4, run r-20261209T1948Z-ffd5, task 1.1

### Context
The frozen test counts rows with `db.ownerPool.query` on `ursitoare.envelope_payload` (lines 39-41) and asserts 2/0 (line 75) and 1/0 (line 111). Migration `0310_run_data.sql:9-12` applies FORCE ROW LEVEL SECURITY with `tenant_id = current_setting('app.tenant_id', true)` and `src/db/roles.ts:12` gives `ursitoare_owner` NOBYPASSRLS, so that pool sees zero rows for any correct `putPayload`. Diagnostic measurement: raw ownerPool count 0, `current_setting('app.tenant_id', true)` = '', rolbypassrls = false, while the same insert counts as 1 through `withTenantTx(db.appPool, a, ...)`. Project tests count tenant rows through `withTenantTx(db.appPool, ctx, ...)` (`envelope-store.test.ts:50-62`, `run-pins.db.test.ts:98-102`). Every other assertion in both tests passes with the completed implementation; `pnpm run typecheck` and `pnpm run lint` pass.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/runs/store/put-payload.db.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-llm-port`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/runs/store/put-payload.db.test.ts`: replace `payloadCounts` (lines 38-43) with `async function payloadCounts(db: TestDatabase, ctx: TenantContext): Promise<number> { return withTenantTx(db.appPool, ctx, async (tx) => { const { rows } = await tx.query<{ n: string }>("SELECT count(*)::text AS n FROM ursitoare.envelope_payload"); return Number(rows[0]?.n); }); }`, add `import { withTenantTx } from "../../tenancy/index.ts";`, replace lines 74-76 with `assert.equal(await payloadCounts(db, a), 2);` and `assert.equal(await payloadCounts(db, b), 0);`, replace lines 110-112 with the same calls asserting 1 and 0, and remove the now-unused `TENANT_A_ID`/`TENANT_B_ID` imports.
2. Edit `src/runs/store/put-payload.db.test.ts`: keep the helper but run the count on a checked-out `db.ownerPool` client inside a transaction with `SELECT set_config('app.tenant_id', $1, true)` and count one tenant at a time, changing the assertions at lines 74-76 and 110-112 to assert per-tenant counts of 2/0 and 1/0.

### Clarifier suggestion
Edit `src/runs/store/put-payload.db.test.ts`: replace `payloadCounts` (lines 38-43) with `async function payloadCounts(db: TestDatabase, ctx: TenantContext): Promise<number> { return withTenantTx(db.appPool, ctx, async (tx) => { const { rows } = await tx.query<{ n: string }>("SELECT count(*)::text AS n FROM ursitoare.envelope_payload"); return Number(rows[0]?.n); }); }`, add `import { withTenantTx } from "../../tenancy/index.ts";`, replace lines 74-76 with `assert.equal(await payloadCounts(db, a), 2);` and `assert.equal(await payloadCounts(db, b), 0);`, replace lines 110-112 with the same calls asserting 1 and 0, and remove the now-unused `TENANT_A_ID`/`TENANT_B_ID` imports.

### Answer
<!-- write below this line -->

---

## Q-002: port-errors.db.test.ts:334, :339 and :399: F10, F11 and F14 expect decision rows that the merged prepareCall never writes

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 5.1
- **Kind:** technical
- **Asked:** 2026-12-09T21:56Z by claude-sonnet, run r-20261209T2016Z-9dbe, task 5.1

### Context
The tests call `noRow("f10", 1)`, `noRow("f11", 1)` and `noRow("f14", index + 1)`, which expect one allow policy_decision row per failed call. The merged `prepareCall` (`src/llm/egress.ts`) runs the provider lookup, the adapter lookup, `resolveProvider` and `adapter.build` before `policy.check`, so these failures leave 0 decision rows. `test-plan-errors.md` says only "no row" for F10, F11 and F14. F8, F9 and F12 are asserted with 0 decisions and pass. I assume line 339 (F11) fails the same way as 334 and 399, but the run stopped at 334 first.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/runtimes/llm/port-errors.db.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-llm-port`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/runtimes/llm/port-errors.db.test.ts`: change `noRow("f10", 1)` to `noRow("f10", 0)`, `noRow("f11", 1)` to `noRow("f11", 0)` and `noRow("f14", NON_DENIAL_CODES.indexOf(code) + 1)` to `noRow("f14", 0)`
2. Change `prepareCall` in `src/llm/egress.ts` to check policy before `adapter.build` (a change to another unit's merged code)

### Clarifier suggestion
Edit `src/runtimes/llm/port-errors.db.test.ts`: change `noRow("f10", 1)` to `noRow("f10", 0)`, `noRow("f11", 1)` to `noRow("f11", 0)` and `noRow("f14", NON_DENIAL_CODES.indexOf(code) + 1)` to `noRow("f14", 0)`

### Answer
<!-- write below this line -->
