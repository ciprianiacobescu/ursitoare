## MODIFIED Requirements

### Requirement: Navigation entries are grouped by a fixed map
`NAV_GROUP_OF` SHALL map `home` to `"home"`, `flows` and `runs` to `"build"`, and `admin-users`, `admin-roles-teams`, `admin-group-mappings`, `admin-audit`, `admin-tool-servers`, `admin-grants`, `admin-policies`, `admin-models` and `admin-context-sources` to `"admin"`, and nothing else; `NAV_GROUP_LABELS` SHALL be `{ home: null, build: "Build", admin: "Admin", more: "More" }`. `navGroups(items)` SHALL return the groups in the order home, build, admin, more, leave out empty groups, send an id that is not an own key of `NAV_GROUP_OF` to `"more"`, keep the input order inside a group, give every item exactly once and unchanged, and not mutate its input.

#### Scenario: The map covers every navigation id and nothing else
- **WHEN** `nav-group-map.test.ts`, `nav-models.test.ts` and `nav-context.test.ts` read `NAV_GROUP_OF`, `NAV_GROUP_LABELS`, and the ids with a `navLabel` in `ADMIN_PAGES`, `TOOL_PAGES`, `LLM_PAGES`, `CONTEXT_PAGES`, `FLOW_PAGES` and `RUN_PAGES` plus the literal `home` (test-plan.md Q4)
- **THEN** `NAV_GROUP_OF` has exactly the 12 keys of Q4 with the values of Q4 (`Object.keys` sorted), the twelve ids gathered from the six tables are exactly those keys, `NAV_GROUP_LABELS` deep-equals `{ home: null, build: "Build", admin: "Admin", more: "More" }`, `flow-editor` and `run` (`navLabel: null`) are not keys, and `navGroups` puts `admin-context-sources` last in the `admin` group, after `admin-models`, when it comes last in the input

#### Scenario: Entries are grouped, ordered and passed through
- **WHEN** `navGroups` gets the inputs G1 to G9 of test-plan.md T2, among them carol's ten entries, alice's three, `home` alone, `[]`, an unknown id, the ids `constructor`, `toString` and `__proto__`, and a frozen array of frozen items
- **THEN** G1 gives `home [home]`, `build [flows, runs]`, `admin [admin-users, admin-roles-teams, admin-group-mappings, admin-audit, admin-tool-servers, admin-grants, admin-policies]` with labels `null`, `"Build"`, `"Admin"`; G2 gives home and build only; G3 home only; G4 `[]`; G5 puts `zz-new` in `more` labelled `"More"` after `build`; G6 puts all four prototype-style ids in `more`; G7 returns the same item objects (`===`), ten in all, with the input still 10 long and no throw; G8 and G9 keep input order inside a group
