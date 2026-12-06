# Test plan: add-fake-llm-stack

Every value was run against a reference version of this unit in a scratch copy of main@65a542e3 with the wave-1 reference code of U62 (`design.md` § Verification). Every test file opens with an `assert.equal(typeof <function under test>, "function")` line per function it calls, wraps each call to code this unit adds in `attempt` (sync) or `settle` (async) so that a stub's throw becomes a value, closes servers, fakes and pools in `finally`, and has no `.`, `[` or `::` in its test names; a test is named with the C-id of its scenario, then the scenario name. Run with `pnpm run test <path>`.

## Constants

- `ANT` = headers `{ "content-type": "application/json", "x-api-key": "k", "anthropic-version": "2023-06-01" }`. `ask(origin, user, opts?)` POSTs `<origin>/v1/messages` with `ANT` and the body `{ model: "m", max_tokens: 64, stream: opts.stream ?? false, system?: opts.system, messages: [{ role: "user", content: user }] }`; a buffered answer's text is `content[0].text`.
- `NOW` = `2026-11-25T10:00:00.000Z`. `ORIGIN` = `https://tools.fake.test`.

## Rules (task 1: `test/support/fake-llm/stack-rules.test.ts`)

`STACK_LLM_RULES.map((r) => r.id).slice(0, 5)` is `extract-inv-1001`, `extract-inv-1002`, `extract-inv-1003`, `extract-inv-1004`, `decide-default`; `STACK_LLM_FALLBACK` deep-equals `{ text: "fake reply from the stack", chunks: 6, cadenceMs: 250 }`. Rows go to `startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK })`, buffered unless said:

| # | user | system | answer text | `ruleId` |
|---|---|---|---|---|
| L1 | `INVOICE INV-1001` + a line break + `Vendor: x` | none | `{"vendor_name":"Acme GmbH","amount":2450,"currency":"EUR","due_date":"2026-11-30"}` | `extract-inv-1001` |
| L2 | `INVOICE INV-1002` … | none | `{"vendor_name":"Globex","amount":120.5,"currency":"usd","due_date":"2026-11-15"}` | `extract-inv-1002` |
| L3 | `INVOICE INV-1003` … | none | `{"vendor_name":"Blocked Co","amount":300,"currency":"EUR","due_date":"2026-12-01"}` | `extract-inv-1003` |
| L4 | `INVOICE INV-1004` … | none | `{"vendor_name":"Acme GmbH","amount":20000,"currency":"EUR","due_date":"2026-12-15"}` | `extract-inv-1004` |
| L5 | `vendor_status: ok` | `Reject blocked vendors. Pick one outcome.` | `{"outcome":"auto_approve","rationale":"within policy"}` | `decide-default` |
| L6 | `INV-1002` | `outcome` | the text of L2 | `extract-inv-1002` |
| L7 | `INV-1009` | none | `fake reply from the stack` | `null` |

Row L8: `ask(origin, "ping", { stream: true })` answers 200, `x-fake-llm-auth` `x-api-key`, 12 events (`message_start`, `content_block_start`, `ping`, six `content_block_delta`, `content_block_stop`, `message_delta`, `message_stop`), the delta texts `fake `, `repl`, `y fr`, `om t`, `he s`, `tack`, and, from the arrival time of the first delta to that of the last, at least 625 ms (a lower bound only; the whole answer takes about 2.8 s). Its record has `ruleId` `null`.

## Part (task 3: `test/support/e2e-stack/llm-part.test.ts`)

Contexts as in `tool-servers-part.test.ts` (`contextFor(name, dataDir, handles)` with `engineOrigin` `http://127.0.0.1:39080`, a `mkdtemp` data directory, a copy of `handles`).

| # | Step | Result |
|---|---|---|
| P1 | `llmPart.start` with an empty map | rejects `E2eStackError`, code `STACK_PART_MISSING`, details `{ part: "egress" }` |
| P2 | `llmApi(new Map())` | throws `E2eStackError`, `STACK_PART_MISSING`, `{ part: "llm" }` |
| P3 | `egressPart.start`, `llmPart.start`; `handle.env`; `llmApi(handles).llm.calls()`; then `putCredential(egress.vaultUrl, egress.vaultAdmin, { tenantId: T, serviceId: S1, authScheme: 1, value: utf8("p3-key"), headerName: "x-api-key", callerActorId: "p3", targetUrl: "http://llm.fake.test" })` (T = `mintkeyTenantId("p3")`, S1 = `0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e01`), `POST <brokerUrl>/v1/issue` (header `x-mintkey-service-token`, body `{ agent_id: "p3", service_id: S1, tenant_id: T, scope: "call", ttl_seconds: 60 }`), then L1's body to `<proxyUrl>/S1/v1/messages` with `authorization: Bearer <token>` and `ANT` without `x-api-key` | `env` `{}`; `calls()` `[]`; the put answers grpc status 0; the call answers 200 and the text of L1; the fake records one call (`shape` `anthropic_messages`, `host` `llm.fake.test`, `authSeen` `x-api-key`, `ruleId` `extract-inv-1001`, `status` 200) and the egress one request (`host` `llm.fake.test`, `path` `/v1/messages`, `status` 200, `outcome` `allowed`); `JSON.stringify(calls())` holds no `p3-key` |
| P4 | `llmPart.beforeReset(ctx)` after P3 | `calls()` is `[]` |
| P5 | `await handle.close()` twice; `fetch(llm.origin)` | both resolve; the fetch rejects |
| P6 | `discoverParts()` names; `readFileSync("test/support/e2e-stack/parts/65-llm.ts")` | `llm` is listed, after `egress` and after `mcp`; the trimmed file is `export { llmPart as part } from "../llm-part.ts";` |

## Overlay, certificate and front (task 2: `test/support/stack/overlay-llm.test.ts`, `tls-llm.test.ts`, `fakes-llm.test.ts`)

`merged()` = `mergeCompose(readCompose(), readOverlay())`.

- **O14 to O17:** a `structuredClone` of `merged()` whose `fakes.networks.egress.aliases` lacks `tools.fake.test` (O14), `mcp.fake.test` (O15), `echo.fake.test` (O16) or `llm.fake.test` (O17) answers exactly `["fakes: alias <that host> is missing on egress"]`. **O18:** the same with `aliases` `[]` answers the four texts in the order `tools`, `mcp`, `echo`, `llm`. `merged().services.fakes.networks.egress.aliases` deep-equals the four hosts in that order; `overlayProblems(merged())` is `[]`.
- **Certificate:** `FAKE_HOSTS` deep-equals `["tools.fake.test", "mcp.fake.test", "echo.fake.test", "llm.fake.test"]`; for a leaf issued at `NOW`, `checkHost(h)` is `h` for each of the four and `undefined` for `llm.fake.test.evil` and `other.fake.test`; a loopback `https` server with the leaf answers 200 to a client with `ca` and `servername` `llm.fake.test` and fails `ERR_TLS_CERT_ALTNAME_INVALID` with `servername` `evil.fake.test`.
- **Front:** a leaf for `FAKE_HOSTS` at `NOW` is written to a temp directory; `startStackFakes({ certFile, keyFile, port: 0 })`; the request is `ask`'s stream body with `max_tokens` 8 and user `ping`, `ANT` and `x-ursitoare-call: front:1`, over `https` to `127.0.0.1:<port>` with `ca`:

| # | `Host` header / server name | Result |
|---|---|---|
| F7 | `llm.fake.test` / `llm.fake.test` | 200, `content-type` `text/event-stream`, `x-fake-llm-auth` `x-api-key`, `x-fake-llm-call` `front:1`, 12 events, the six deltas of L8, first to last delta at least 625 ms apart |
| F8 | `127.0.0.1` / `llm.fake.test` | 200 with the same 12 events |
| F9 | as F7 on a front started with `upstreams: { llm: "http://127.0.0.1:1" }` | 502, body `{"error":"bad_gateway"}` |

`fakeRoute` rows: `llm.fake.test` is `llm`, `LLM.fake.test:443` is `llm`, `llm.fake.test.evil` is `null`. The frozen rows of `fakes-main.test.ts` hold unchanged.

## Seeds, fake profile (task 4: `test/support/e2e-stack/tool-servers-llm.test.ts`)

- **PT7:** `SEED_LLM_TOOL_SERVERS` deep-equals `[{ id: "invoices", origin: "https://tools.fake.test", refs: ["invoices.get@1"], untrustedResult: {} }, { id: "erp", origin: "https://tools.fake.test", refs: ["erp.lookup_vendor@1", "erp.create_payment@1"], untrustedResult: { "erp.lookup_vendor@1": false, "erp.create_payment@1": false } }]`.
- **PT8:** for each entry `s = fixtureSurface(s.refs, { untrustedResult: s.untrustedResult })`: `surfaceRefs(s.id, s, new Map())` is `{ get: "invoices.get@1" }` and `{ lookup_vendor: "erp.lookup_vendor@1", create_payment: "erp.create_payment@1" }`; `Object.hasOwn(invoicesTool, "untrusted_result")` is false; both `erp` tools have `untrusted_result` false.
- **PT9:** the setup of `tool-servers-part.test.ts` PT2 to PT4 (parts `database`, `oidc`, `egress`, `tools` and `tool-servers`; tenant B is `tenant_b`, routed to the fake issuer with organization `org-b`; tenant C is `tenant_c`, not routed) seeded once: tenant A (`ten_00000000-0000-7000-8000-000000000001`) has `invoices` and `erp` with `state` `pending` and `origin` `https://tools.fake.test`, and `listCredentials` holds, for each, `authScheme` `API_KEY_HEADER`, `headerName` `x-fake-tools-key`, `targetOrigin` `https://tools.fake.test`, `keyVersion` 1, `provisionedBy` `e2e-seed`, and `serviceId` `8e9fbfe9-9c73-8885-964c-09d5ee0f3b77` (`invoices`) and `95283989-e61b-83b3-aafc-74f20f696a86` (`erp`); tenant B `63bcc82a-c151-8729-a6b7-2dc0d5e75ced` and `9537d4d0-fe79-8b06-960b-a865f2b91687`; the credentials are found by `toolServerId`, not by position; tenant C holds none.

## Seed rows, stack profile (task 5: `test/support/stack/seed-llm.test.ts`; S5 is a second test in `seed-stack.test.ts`)

`ISS` = `http://localhost:8180/realms/ursitoare`; `plan = seedPlan(STACK_SEED, ISS)` has length 18; `STACK_SEED.llmToolServers` is the `invoices` and `erp` entries of PT7 without `origin`. Steps 15 to 18 (indices 14 to 17), each `{ kind: "api", as: "carol", method: "POST", … }`:

| # | `path` | `body` |
|---|---|---|
| S1 | `/api/v1/tool-servers` | `{ id: "invoices", adapter: "fixture", origin: "https://tools.fake.test", local: false, surface: fixtureSurface(["invoices.get@1"], { untrustedResult: {} }) }`; its `surface.tools` is one tool `get`, effect `read`, `http` `{ method: "POST", path: "/blocks/invoices.get@1" }` |
| S2 | `/api/v1/credentials` | `{ toolServerId: "invoices", authScheme: "API_KEY_HEADER", headerName: "x-fake-tools-key", value: "stack-seed-key" }` |
| S3 | `/api/v1/tool-servers` | `{ id: "erp", adapter: "fixture", origin: "https://tools.fake.test", local: false, surface: fixtureSurface(["erp.lookup_vendor@1", "erp.create_payment@1"], { untrustedResult: { "erp.lookup_vendor@1": false, "erp.create_payment@1": false } }) }` |
| S4 | `/api/v1/credentials` | `{ toolServerId: "erp", authScheme: "API_KEY_HEADER", headerName: "x-fake-tools-key", value: "stack-seed-key" }` |

Also: only the sixth step holds a `tenantIdOf`; every `value` member of a step body is `stack-seed-key`; the reduced plan `seedPlan({ ...STACK_SEED, tenants: [], tenantMaps: [] }, "i")` has 11 steps and no `cli`: the `catalogue` step first (`seed.catalogue` does not depend on `tenants`), then ten `api`. **S5** (a test in `seed-stack.test.ts` declared after `C-dac2edea` that calls `seedStack` itself with that file's fixtures (`EXCLUDED_PARTS` included, so without part `models`), a repeat changing nothing, and then reads the tenants, so it passes alone and in file order): the `servers` of `E2E tenant` are `acme`, `erp`, `invoices` (adapter `fixture`, origin `https://tools.fake.test`) and its `credentials` `["acme", "erp", "invoices"]`; `Tenant B`, `Other X` and `Other Y` hold `[]` and `[]`. The first run's `calls` end `POST /api/v1/tool-servers 201`, `POST /api/v1/credentials 201` three times each; the second run's six POSTs are `409`.

## Docs (task 6: `test/support/stack/llm-docs.test.ts`)

**D1:** `docs/testing.md` has exactly one line `## Stack profile` and, as a whole line, "The fakes container also serves `llm.fake.test`, the fake LLM provider, behind the proxy; the leaf certificate in `.stack-e2e/tls` is issued when the state directory is first prepared, so a state directory prepared before that name joined the fake hosts needs one `--wipe` before the first run that calls it."; the six sentences of `docs.test.ts` still. **D2:** `test/support/README.md` has one line starting `` | `fake-llm/stack-rules.ts`, `e2e-stack/llm-part.ts` | `add-fake-llm-stack` | `` and exactly one line equal to `| `stack/` | `add-stack-overlay` | The helpers of `scripts/stack-e2e.sh` |`.

## STACK-ONLY (not a scenario; the delegate's stack run at this unit's head proves it)

The gate half of the row is the Node tests of tasks 2 to 5; the row is in no task's `criteria_ids`.

| Criterion | Step | Asserts | Ok line |
|---|---|---|---|
| The stack seed, with the register and credential steps of `invoices` and `erp`, runs on the real engine and the real vault without a failed step | `scripts/stack-e2e.d/50-journeys.sh`: the session fixture `stack_seeded` of `e2e/conftest.py` calls the control server's reset and seed once before the first journey | `reset_state()` returns; a failed seed step (`seed failed at step …`) raises and fails the session | no `RuntimeError` from `reset_state()` before the first journey (a failed seed answers `seed failed at step …` and fails the session) |

The alias, the certificate name and the stream through the real proxy have no step in this unit: the stack's first call to `llm.fake.test` is made by a later unit (`add-exit11-ladder`, its rung 1; the journey of U70b), so the real-stack half of the alias and TLS rows is UNVERIFIED here (`design.md`), and this unit has no other STACK-ONLY criterion.
