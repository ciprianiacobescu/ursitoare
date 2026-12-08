## MODIFIED Requirements

### Requirement: The gateway has one more inventoried caller
`src/runtimes/invoke/request.ts` SHALL stay in the frozen egress inventory, where `add-tool-invocation` (M6) put it, and SHALL be the only file of `src/runtimes/` that imports the gateway by value (`bodyDigest`). A later caller adds itself in a named task of its own change. This change, `add-llm-call-path`, adds `src/llm/egress.ts` (its task 4.1), the only file of `src/llm/` that imports the gateway by value, so the inventory SHALL be the five paths `["src/credentials/vault-call.ts", "src/llm/egress.ts", "src/main.ts", "src/runtimes/invoke/request.ts", "src/tools/mcp/discover.ts"]`.

#### Scenario: Only request.ts is an egress site of runtimes
- **WHEN** `checkEgressSites` runs on `readSnapshot()` with `["src/credentials/vault-call.ts", "src/main.ts"]`
- **THEN** the violations whose file starts `src/runtimes/` are exactly one `ARCH_EGRESS_SITE`, for `src/runtimes/invoke/request.ts`, and `test/arch/egress-sites.test.ts::C-76ead8ea` passes on the inventory literal that holds `src/runtimes/invoke/request.ts` (five paths since `add-llm-call-path`; the new test of that change in `src/llm/egress-site.test.ts` proves the five-path literal)

#### Scenario: src/llm/egress.ts is the one egress site of llm
- **WHEN** rows A1 to A3 of `test-plan.md` § Arch rows run `checkEgressSites` on `readSnapshot()` with the five paths, with the four paths without `src/llm/egress.ts`, and with the three paths of `add-tool-invocation` filtered to files under `src/tools/`, then list the value imports of `src/gateway/index.ts` among the non-test files of `src/llm/`, and run `checkNetwork` and `checkModuleGraph` on the same snapshot
- **THEN** the five paths give `[]`; the four paths give exactly one `ARCH_EGRESS_SITE` for `src/llm/egress.ts` (its message ends `with the policy check it follows`); the three paths filtered to `src/tools/` give exactly one for `src/tools/mcp/discover.ts`; the importer list is `["src/llm/egress.ts"]`; the violations of the other two checks whose file starts `src/llm/` are `[]`
