# Test plan: add-arg-precision

Every value was produced by running a throwaway implementation of `design.md` in a scratch copy of main@65a542e3 (Node 24, embedded Postgres, the real Cedar engine). The criterion ids are the ones L4 derives from `specs/`; a scenario that exists at the base keeps the id its frozen test carries.

## Test files and ids

| File | Test (name starts with) | Scenario |
|---|---|---|
| `src/grants/args-names.test.ts` | `C-2266555d` Tokens and narrowing; `C-3d0d917a` Reads the names do not show | the two scenarios of "Policy text is read for the argument names it uses" |
| `src/grants/policy-narrow.test.ts` | `C-76e24d18` toolArgs leaves out a decimal no policy names | the new scenario of the `toolArgs` requirement |
| `src/grants/policy-extra.test.ts` | `C-66dcef25` stored, loaded and reserved; `C-9493b344` too many, bad, duplicate and unparsable; `C-6cd4d580` a failing provider; `C-16a1929f` without a provider; `C-651b4b97` the audit payload | the four scenarios of "A runtime and a deploy take extra tenant sources" and the new scenario of the deploy requirement |
| `src/grants/policy-pending.test.ts` | `C-c10bb497` the pending count; `C-e141164f` the extra sources of the current set | the new scenario of the routes requirement (function level) and "The extra sources of the current set" |
| `src/api/policy-routes-extra.test.ts` | `C-0f4a3213` the list counts extra sources | the route scenario |
| `src/runtimes/invoke/arg-precision.db.test.ts` | `C-cec72ed8` an unconvertible argument is named | the new scenario of the refusal requirement |

**Changed in place** (names kept; `proposal.md` § Impact): the five tests of § Frozen literals, and `src/runtimes/invoke/authorize.db.test.ts::C-c28f570f each refusal reason in order, rows R1 to R10 R13 and R14` (row R7). Every other frozen test holds.

## Fixtures

| Name | Content |
|---|---|
| `T`, `CLOCK`, `CAROL` | `"tenant_a"`; `fixedClock("2026-11-06T09:00:00.000Z")`; `{ kind: "user", id: "carol" }` |
| `QUOTE` | one block `acme.quote@1`, effect `read`, `input` an object with properties `price` and `amount` (`type: "number"`), `limit` (`"integer"`), `memo` (`"string"`), `output` `{ type: "object" }`; imported with `importCatalogue(db.appPool, a, QUOTE, CAROL, { clock: CLOCK })` after `seedTwoTenants(db)`. `toolArgTypes` gives `{ amount: "decimal", limit: "Long", memo: "String", price: "decimal" }` |
| runtime | `createPolicyRuntime({ pool: db.appPool, srcDir, clock: CLOCK, ids: sequentialIds(1000), logger })` with a silent logger and `srcDir` a fresh `mkdtemp` directory (no fragment); `extraSources` as each row says |
| `SRC_R` | `@id("t-read-all")` + `permit (principal, action == Action::"invoke_tool", resource is Block) when { context.tool.effect == "read" };` + newline |
| `SRC_AMT` | `SRC_R` + `\n@id("t-amount-cap")\nforbid (principal, action == Action::"invoke_tool", resource)\nwhen { context.tool == Tool::"tenant_a/acme.quote@1" && context.args has "amount" && context.args["amount"].greaterThan(decimal("1000.0000")) };\n` |
| `SRC_WHOLE` | `SRC_R` + `\n@id("t-whole")\nforbid (principal, action == Action::"invoke_tool", resource)\nwhen { [context.args].contains(context.args) };\n` |
| `SRC_ESC` | `SRC_R` + `\n@id("t-esc")\nforbid (principal, action == Action::"invoke_tool", resource)\nwhen { context.args has "pr\\u{69}ce" };\n`, written as a TypeScript string, so the Cedar text holds one backslash before `u{69}`, which Cedar reads as `i`: the policy names `price` |
| `AG(id)` | `@id("alias_grant_<id>")\npermit (principal, action == Action::"invoke_tool", resource is Block)\nwhen { context.tool.effect == "read" && context.args has "price" };\n` |
| `G0` | `grant_00000000-0000-7000-8000-000000000000`, inserted as `src/grants/policy-deploy.test.ts::seedGrant` does (role `author`, tool `acme.quote@1`, `any_step`, `args` `[]`, state `active`, created by `carol` at `2026-11-06T09:00:00Z`) |
| `rows`, `events` | `SELECT count(*) FROM ursitoare.policy_set WHERE tenant_id = 'tenant_a'`; `listAuditEvents(db.appPool, a, { filter: { eventType: "policy.deployed" }, order: "asc", limit: 50 })` |

## Whole-record rows (`C-3d0d917a`)

`usesWholeArgs(texts)`; the texts are TypeScript strings (so `\\` is one backslash), `W13` has two inputs; W19 holds one U+0085 character.

| Row | texts | answer |
|---|---|---|
| W1 | `context.args.amount` | false |
| W2 | `context.args["amount"]` | false |
| W3 | `context.args has "amount"` | false |
| W4 | `context . args . amount` | false |
| W5 | `[context.args].contains(context.args)` | true |
| W6 | `context.args == context.args` | true |
| W7 | `context["args"] == context["args"]` | true |
| W8 | `context["args"].memo` | false |
| W9 | `context == context` | true |
| W10 | `context.tool == Tool::"t" && context has args` | false |
| W11 | `context.argsx` | false |
| W12 | `context.args has "pr\\u{69}ce"` (the text holds one backslash) | true |
| W13 | `[]`, and `[""]` | false, false |
| W14 | `["context.args.amount", "context == context"]` | true |
| W15 | `@id("a") // the context\n` | false (a comment holding `context` is removed first) |
| W16 | `context.args` | true |
| W17 | `context[ "args" ] == {"amount": decimal("1.0000")}` | true |
| W18 | `context.// c\nargs == {"amount": decimal("1.0000")}` | true |
| W19 | `context.\u0085args == {"amount": decimal("1.0000")}` (one U+0085 character) | true |
| W20 | `context.args // c\n.amount` | true |
| W21 | `permit (principal in Role::"author", action == Action::"invoke_llm", resource is Block)\nwhen { context.args has "model_alias" && context.args["model_alias"] == "long-context" };` | false (an alias string) |
| W22 | `permit (principal, action, resource)\n// the context decides\nwhen { context.args has "a" && context.args["a"] == "x" };` | false |
| W23 | `// say "hi\ncontext.args.x == "a"` | false (a `"` in a comment opens no string) |
| W24 | `when { context.args has "u" && context.args["u"] == "http://x" };` | false (a `//` in a string is no comment) |
| W25 | `permit (principal, action, resource) when { context.args["a"] == "context }` | true (unterminated string) |

For each `true` row `narrowDecimalArgs({ amount: "decimal", price: "decimal" }, new Set(), usesWholeArgs(texts))` deep-equals both entries.

## toolArgs rows (`C-76e24d18`)

One database; the catalogue `QUOTE`; one runtime `rt` with no provider and an empty `srcDir`; `rt.toolArgs(T)` after each step.

| Step | Action | answer (deep equal) |
|---|---|---|
| A1 | deploy `SRC_AMT` | `{ amount: "decimal", limit: "Long", memo: "String" }`; the stored `tool_args` of the current row (read with `SELECT tool_args`) deep-equals `{ amount: "decimal", limit: "Long", memo: "String", price: "decimal" }` |
| A2 | deploy `SRC_R` | `{ limit: "Long", memo: "String" }` |
| A3 | deploy `SRC_WHOLE` | `{ amount: "decimal", limit: "Long", memo: "String", price: "decimal" }` |
| A4 | deploy `SRC_ESC` | `{ amount: "decimal", limit: "Long", memo: "String", price: "decimal" }` |
| A5 | a second runtime made after A4 | the answer of A4 (no deploy: the entry narrows when it loads) |
| A6 | a runtime `rt2` over `defaultSrcDir()` (the shipped fragments) deploys `SRC_AMT`; `rt2.toolArgs(T)` | `{ amount: "decimal", limit: "Long", memo: "String" }` |
| A7 | `usesWholeArgs([PLATFORM_SOURCE.text, ...(await loadPolicyFragments(defaultSrcDir())).map((f) => f.text)])` | false |
| A8 | `rt.toolArgs("tenant_b")` (no set); a runtime on `pool: null` | `{}`; `{}` |

## Extra rows (`C-66dcef25`, `C-9493b344`, `C-6cd4d580`, `C-16a1929f`, `C-651b4b97`)

Catalogue `QUOTE`, grant `G0`, `SRC_R` unless a row says otherwise; `provider` is a mutable list the runtime returns.

| Step | Action | answer |
|---|---|---|
| E1 | provider `[x2, x1]` (texts `AG("x2")`, `AG("x1")`); deploy `SRC_R` as `CAROL` | `tenant_sources` ids, in order: `grants/grant_00000000-0000-7000-8000-000000000000`, `extra/x1`, `extra/x2`, `tenant/source`; `grantIds` `[G0]`; `rt.toolArgs(T)` `{ limit: "Long", memo: "String", price: "decimal" }`; the audit payload `{ version: V1, grantIds: [G0], extraIds: ["x1", "x2"] }` (`V1` the validated version) |
| E2 | validate a source declaring `@id("alias_grant_x1")` (a `permit` on `read_self`), and one declaring `@id("alias_grant_zz")` | `[{ stage: "reserved", ids: ["alias_grant_x1"], message: "" }]`; `[{ stage: "reserved", ids: ["alias_grant_zz"], message: "" }]` |
| E3 | provider 257 sources `e0` to `e256` (`AG`), source `""` | validate: `[{ stage: "limit", ids: ["extra"], message: "" }]`; deploy throws `PolicyDeployError` `POLICY_INVALID` with the same problems; `rows` and `events` as before |
| E4 | provider 257 sources and a tenant source of 65,537 `x` | `[{ stage: "limit", ids: ["tenant/source", "extra"], message: "" }]`; deploy as E3 |
| E5 | provider 256 sources `e0` to `e255` | validate `ok` true, `problems` `[]` |
| E6 | provider `Bad Id`, `dup`, `dup` (texts `AG("q")`, `AG("d1")`, `AG("d2")`) | `[{ stage: "extra", ids: ["Bad Id", "dup"], message: "" }]`; deploy as E3 |
| E7 | provider `bad` with the text `permit (` | `[{ stage: "parse", ids: ["extra/bad"], message: "unexpected end of input" }]`; deploy as E3 |
| E8 | provider rejects `new Error("alias store down")`; validate and deploy | both reject with the message `alias store down`; `rows` 1 and `events` 1 as before the call |
| E9 | provider returns `[]` on a runtime of its own; deploy `SRC_R` | the payload `{ version: V2, grantIds: [G0] }`, `Object.hasOwn(payload, "extraIds")` false |
| E10 | deploy `SRC_R` again through the runtime of E1 (provider `[x2, x1]`); run by `C-16a1929f`, which asserts that the current row's `tenant_sources` ids are `grants/grant_00000000-0000-7000-8000-000000000000`, `extra/x1`, `extra/x2`, `tenant/source` before E11 | a new row; `V1` is current again |
| E11 | a runtime made without `extraSources`; deploy `SRC_R` | `Object.hasOwn(rt, "extraSources")` false; the new row's `tenant_sources` ids are `grants/grant_00000000-0000-7000-8000-000000000000`, `tenant/source`; payload `{ version: V2, grantIds: [G0] }` with no `extraIds` |

`rows` and `events` after E1 are 1 and 1; E2 to E8 leave them at 1 and 1; E9 makes them 2 and 2, E10 3 and 3 and E11 4 and 4. The steps run in this order on one tenant.

## Pending rows (`C-c10bb497`) and current extra sources (`C-e141164f`)

Tenant A, catalogue `QUOTE`, no grant, a runtime `rt` whose provider is the mutable list `provider`; `pendingGrantCount(db.appPool, a, () => Promise.resolve(provider))` unless a row says otherwise.

| Row | State | answer |
|---|---|---|
| P0 | no set, provider `[]` | 0 |
| P1 | no set, provider `[x1]` | 1 |
| P2 | `deployPolicySet(rt, ..., "", CAROL)`, provider `[x1]` | 0 |
| P3 | provider `[]` | 1 |
| P4 | provider `[x1]` with the text `AG("x1") + " "` | 1 |
| P5 | provider `[x1, x2]` | 1 |
| P6 | `pendingGrantCount(db.appPool, a)` with no third argument, the set of P2 stored | 0 |
| P7 | a fresh database, grant `G0` active, no set, provider `[x1]` | 2 |

A provider rejecting `new Error("alias store down")` makes `pendingGrantCount` reject with that message. `currentExtraSources` (`C-e141164f`, in a database of its own that makes the deploys of E1 and E11 in that order): for A before any deploy `[]`; after E1 `[{ id: "x1", text: AG("x1") }, { id: "x2", text: AG("x2") }]`; after E11 `[]`; for tenant B after E1 `[]`.

## Route rows (`C-0f4a3213`)

The fixture of `src/api/policy-routes.test.ts` (copied: `setup`, `start`, `call`; the catalogue `ACME`, grants `G(0)` and `G(1)` as seeded there, carol a `tenant_admin`), with one change: the runtime is made with `extraSources: provider` and `registerPolicyRoutes` is given the same `provider`. `provider` returns `[{ id: "x1", text: AGR("x1") }]` where `AGR(id)` is `@id("alias_grant_<id>")\npermit (principal, action == Action::"invoke_tool", resource is Block)\nwhen { context.tool.effect == "read" };\n`.

| Step | Call | answer |
|---|---|---|
| R1 | carol `GET /api/v1/policies` | 200 `{ current: null, pendingGrants: 3 }` |
| R2 | carol `POST /api/v1/policies/deploy` `{ source: "" }` | 201 |
| R3 | `GET` | 200, `pendingGrants` 0 |
| R4 | the provider returns `[]`; `GET` | 200, `pendingGrants` 1 |
| R5 | the provider rejects `alias store down`; `GET` | 500 `{"error":{"code":"INTERNAL","message":"Internal server error"}}`; the body holds no `alias store down` |
| R6 | a second server whose deps carry no `extraSources`; `GET` | 200, `pendingGrants` 0 |

## Live rows (`C-cec72ed8`)

The invoke harness (`invokeHarness`, wrapped with `policy` so that each `engine.check` request's `context.args` is recorded), `G_LOOKUP` and `G_PAY` granted as `src/runtimes/invoke/policy-runs.db.test.ts` does (`G_PAY` with `versionHash` `h.hashes.H1`), `h.deploy("")`. Each row starts a run `r_<row>` with `h.start("H1", INPUT, runId)` (`INPUT` `{ vendor_name: "Acme GmbH", amount: 12.5 }`), takes `h.path.liveInvoker(run)` and calls `authorize` for `PAY` with the args given and `ctxOf(runId, [], [])`; `h.decisions(runId)` counts the rows; `h.gateway.calls` the gateway calls.

| Row | Source deployed | `args` of the call | answer |
|---|---|---|---|
| L1 | `""` | `{ vendor_id: "V-ACME", amount: "12", currency: "EUR", reference: "inv-1" }` | allowed; 1 decision row; recorded `args` `{ currency: "EUR", reference: "inv-1", vendor_id: "V-ACME" }` |
| L2 | `""` | the same with `amount: 1.23456` | allowed; 1 row; the same recorded `args` |
| L3 | `FORBID` (`policy-runs.db.test.ts`, names `amount`) | `amount: "12"` | `details` `{ reason: "args_unconvertible", arg: "amount", cause: "type" }`; 0 rows |
| L4 | `FORBID` | `amount: 1.23456` | `{ reason: "args_unconvertible", arg: "amount", cause: "precision" }`; 0 rows |
| L5 | `FORBID` | `{ vendor_id: 5, amount: 2 }` | `{ reason: "args_unconvertible", arg: "vendor_id", cause: "type" }`; 0 rows |
| L6 | `FORBID` | `"x"` | `{ reason: "args_unconvertible", arg: "", cause: "type" }`; 0 rows |
| L7 | `FORBID` | `{ url_host: "a" }` | `{ reason: "args_unconvertible", arg: "url_host", cause: "reserved" }`; 0 rows |
| L8 | `WHOLE` = `@id("t-whole") forbid (principal, action == Action::"invoke_tool", resource is Block) when { context.tool == Tool::"tenant_a/acme.flag_vendor@1" && [context.args].contains(context.args) };` | `amount: 12.34567` | `{ reason: "args_unconvertible", arg: "amount", cause: "precision" }`; 0 rows |

Rows L3 to L8 also assert the message `tool call of "pay" is not permitted (args_unconvertible)` and 0 gateway calls; `details` has exactly the keys `reason`, `arg`, `cause`. Row R7 of the frozen test (`{ vendor_name: 5 }`, tool `acme.lookup_vendor@1`) answers `{ reason: "args_unconvertible", arg: "vendor_name", cause: "type" }`.

## Frozen literals

These five tests pin the `policySetVersion` of an engine; each constant is replaced by a value computed from the layers, so a later unit that adds a platform policy, a fragment or a schema line edits none of them. The computed value equals the old literal at the base (checked by running).

| Test | Constant | Computed as | Equals today |
|---|---|---|---|
| `src/grants/policy-runtime.test.ts::C-19bf37d2: a tenant's layer never decides another tenant's request`, `...::C-c43f4f58: load failures deny with an error and are not cached` | `VBASE`, `VA`, `VB` | `policySetVersionOf(buildSchema(), [PLATFORM_SOURCE, ...(await loadPolicyFragments(srcDir)), ...tenant sources])`; the tenant source of `VA` is `{ id: "tenant/source", layer: "tenant", text: SRC_R }` and of `VB` `SRC_S`, none for `VBASE` | `2433057edffa0f02146bff18284251d9b23a0b1005ea151bcb6bf91d55bbda64`, `e276cfc292ab396ea64d315bfad4b0797339397667d86c70dabff9ef8a48df55`, `f1283864ef4a5aee732f00c0b216956676c5be6ad050bd3530e2805b5cdb14c0` |
| `src/grants/policy-deploy.test.ts::C-69aa2085: a deploy stores, audits and swaps the tenant's engine`, `...::C-29fb3606: a repeat on a runtime holding an older engine reloads it` | `VBASE` | the same, with no tenant source | the first value above |
| `src/grants/policy-deploy-stays.test.ts::C-606aa711: a tenant's set can neither take deploying away nor give it away` | `VG` | the same over the `srcDir` that holds `grants/policy/grants.cedar`, no tenant source | `22bd3183868a700bae617f38600042d780338e02c66534e6e50037e7378fef44` |

`policySetVersionOf` is imported from `../pdp/digest.ts` (test files are outside the module graph rule); the other names from `../pdp/index.ts`.

## STACK-ONLY

None. No step script, stack check, fake route, compose or TLS file, Python stack test or container is touched.

## Probes run

The values above come from a throwaway implementation in a scratch copy at main@65a542e3: every Node test under `src/`, `test/arch`, `test/deploy` and `test/tooling` ran with the narrowing on (only row R7 failed; five checks that read `web/`, `.git` or file modes failed in the copy for that reason); the computed literals held with a platform policy added in the copy; rows W1 to W25 ran on a scratch script of the rule (Node 24.22.2) and give the answers listed, and the rule before D84 differs only at W15, W21 and W22; `tsc` was clean with the optional member and failed on the two frozen literals with a required one.
