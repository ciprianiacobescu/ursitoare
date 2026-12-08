## MODIFIED Requirements

### Requirement: The Cedar schema is built from the catalogue
`buildSchema` SHALL return one Cedar schema text holding the entity types of design.md decision 3 and the fragment of every action in name order, and SHALL accept extra tool argument names with a declared Cedar type. Its `LlmArgs` type SHALL name the model alias beside the profile: `type LlmArgs = { model_profile?: String, model_alias?: String, tools?: Set<String> };`.

#### Scenario: The default schema loads
- **WHEN** `createPdp` runs with `schema: buildSchema()` and `policies: []`
- **THEN** it resolves with `pdp.actions` equal to `ACTION_NAMES`

#### Scenario: One fragment per action, in order
- **WHEN** `buildSchema()` is split into lines
- **THEN** each `ACTIONS[name].cedar` is one line, those 26 lines appear in `ACTION_NAMES` order, the text ends with a newline and contains the line `type ToolArgs = { "url"?: String, "url_host"?: String };`

#### Scenario: Extra tool arguments
- **WHEN** `buildSchema({ toolArgs: { tags: "Set<String>", amount: "decimal" } })` runs and its text is loaded by `createPdp`
- **THEN** it contains the line `type ToolArgs = { "amount"?: decimal, "tags"?: Set<String>, "url"?: String, "url_host"?: String };` and `createPdp` resolves

#### Scenario: Bad tool arguments
- **WHEN** `toolArgs` has the name `url_host`, `url`, `Bad-Name` or `1a`, the type `"Foo"`, 257 names, or is `null`
- **THEN** each call throws `PdpError` with code `PDP_OPTIONS_INVALID` and `details.reason` `tool_args`

#### Scenario: The LlmArgs type names the model alias and a policy can read it
- **WHEN** rows M1 to M4 of `test-plan.md` § Schema rows run: `buildSchema()` is split into lines, the engine loads the tenant policy `t-prod-alias` (`context.args has model_alias && context.args.model_alias == "production"`) and checks the request of row Q1 and the same with the alias `staging`, and the policy texts and `ACTIONS.invoke_llm` are read
- **THEN** exactly one line is `type LlmArgs = { model_profile?: String, model_alias?: String, tools?: Set<String> };`; the engine loads and answers `allow` with reasons `["t-prod-alias"]` for `production` and `deny` with reasons `[]` for `staging`; `ACTIONS.invoke_llm.cedar` is unchanged and still names `args: LlmArgs`; no policy text of the rows holds a backslash or a `context` that is not followed by `.`
