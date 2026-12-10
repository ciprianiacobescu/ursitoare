# Test plan: the provider region store

Run with `pnpm run test src/llm/provider-region.db.test.ts`. The rows are the U67b author's (D78), restated; G5's regions are this author's.

## Fixtures

- `NOW` `2026-12-01T10:00:00Z` (`fixedClock`); tenants `a` and `b` from `seedTwoTenants`; `CAROL` `{ kind: "user", id: "u_carol" }`. In A, `registerLlmProvider(db.appPool, a, { id: "fake_llm", kind: "anthropic", origin: "https://llm.fake.test", region: "eu" }, CAROL, { clock })`; B has no provider. Calls run in `withTenantTx(db.appPool, ctx, (tx) => changeProviderRegionTx(tx, ctx, ...))`.
- `DR` is `adh1_280dd2f95494490953392586a63d6b425100724bd3f327c0f31d5709665b59db` (the hash of the `provider_region` change `fake_llm` `eu` to `us`, `stableStringify` and sha256; recomputed by this author).
- `F1` is `[{ flowId: "rf-1-core", flags: ["widens_residency"], diffHash: DR }]`; `F60` is sixty entries `f-01` to `f-60`, each with flags `["widens_residency"]` and `diffHash` `DR`.
- Events are read with `SELECT event_type AS type, actor, target, payload FROM ursitoare.audit_event WHERE event_type = 'llm_provider.region_changed' ORDER BY seq`.

## Region rows (`G`)

| Row | Step | Result |
|---|---|---|
| G1 | `changeProviderRegionTx(tx, a, "fake_llm", "us", CAROL, { clock, affected: F1 })` | `{ from: "eu", to: "us" }`; the provider row says `us`; one event `llm_provider.region_changed`, actor `CAROL`, target `{ kind: "llm_provider", id: "fake_llm" }`, payload `{ from: "eu", to: "us", flows: F1, count: 1 }` |
| G2 | the same call again | `{ from: "us", to: "us" }`; no second event |
| G3 | provider `nope` in A; provider `fake_llm` in B | `null`, `null`; no event |
| G4 | region `US`, `a_b`, the empty string | `LlmError` `LLM_REQUEST_INVALID` `{ field: "region", reason: "bad_value" }` three times; the region stays `us` |
| G5 | `affected: F60`, region `ap` (from `us`); then region `ca` with `affected: F1` in a transaction that throws `abort` after the call | the first call answers `{ from: "us", to: "ap" }` and its event holds the first 50 flows (`f-01` to `f-50`) and `count` 60; the second rejects with `abort`; afterwards the region is `ap` and the events are those of G1 and the first call of G5 |
