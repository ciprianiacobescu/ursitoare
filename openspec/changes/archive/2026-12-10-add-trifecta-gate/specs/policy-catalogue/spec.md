## MODIFIED Requirements

### Requirement: Any principal may read itself
The platform layer SHALL contain `platform-read-self`, which permits `read_self`, and `PLATFORM_SOURCE` SHALL hold exactly the six platform policies.

#### Scenario: read_self without any role
- **WHEN** on an engine without tenant policies `sampleRequest("read_self")` and `sampleRequest("author_flow")` are checked
- **THEN** the first is `allow / ["platform-read-self"] / []` and the second `deny / [] / []`

#### Scenario: The platform source
- **WHEN** `PLATFORM_SOURCE` is read and an engine over an empty `srcDir` lists its platform policies
- **THEN** `PLATFORM_SOURCE.id` is `pdp/platform`, its layer is `platform`, `PLATFORM_POLICY_IDS` equals `["platform-cross-tenant-forbid","platform-forbid-agent-consequential","platform-forbid-extracted-pay","platform-forbid-trifecta-unreviewed","platform-forbid-untrusted-egress","platform-read-self"]`, and the engine's platform entries equal those ids with layer `platform`

#### Scenario: The two new platform ids are reserved and every sample request stays allowed
- **WHEN** an engine with the permit-all tenant source `t-all` checks `sampleRequest(name)` for each of the 26 names of `ACTION_NAMES`, and `createPolicyEngine` is given a tenant source that declares `platform-forbid-extracted-pay` and, in a second call, one that declares `platform-forbid-trifecta-unreviewed`
- **THEN** every decision is `allow` with errors `[]`, with reasons `["platform-read-self","t-all"]` for `read_self` and `["t-all"]` for the other 25; each `createPolicyEngine` call rejects with a `PdpError` of code `PDP_DUPLICATE_ID` whose `details` are `{ stage: "policy", ids: ["<the declared id>"] }`
