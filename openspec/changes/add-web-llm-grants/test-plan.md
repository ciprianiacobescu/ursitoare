# Test plan: page and grant rows

Node tests with `node:assert/strict`, no DOM; the values are the output of a scratch prototype (Node 24.22.2). A row that says "null" means `parseAliasGrant` returned `null`.

## Fixtures

`G` is `{ id: "alias_grant_000000000001", subject: { kind: "role", role: "author" }, modelAlias: "haiku-fast", state: "active", createdBy: "u_carol", createdAt: "2026-12-01T10:00:00.000000Z", revokedAt: null, deployed: false }`; `GR` is `G` with `state` `revoked` and `revokedAt` `2026-12-01T11:00:00.000000Z`.

## Page rows (`Q`, `grant-pages.test.ts`)

| Row | Step | Result |
|---|---|---|
| Q1 | `LLM_TABLES.grants` | caption `Alias grant list`; columns (key, header) `grant` `Grant` (rowHeader), `subject` `Subject`, `modelAlias` `Model alias`, `state` `State`, `action` `Action`; empty title `No alias grants` |
| Q2 | `canManageGrants` of `{deploy_policy, read_registry}`, `{deploy_policy}`, `{read_registry}`, `{}` | true, false, false, false |

## Grant rows (`G`, `grants.test.ts`)

| Row | Step | Result |
|---|---|---|
| G1 | `parseAliasGrant(G)`; of `GR` with `subject` `{ kind: "user", userId: "u_alice" }`, `deployed` true and `extra: 1` | the view of `G`; the user view with `state` `revoked`, `revokedAt` and `deployed` true (no extra member) |
| G2 | `parseAliasGrant` of `G` with: `id` `Alias_grant_1`; `subject.kind` `group`; `role` `Bad Role`; `userId` `a/b`; `modelAlias` `Bad`; `state` `paused`; `state` `revoked` with `revokedAt` null; `revokedAt` set on an active grant; `deployed` `"yes"`; `createdBy` 5 | null for each of the ten |
| G3 | `grantStateText` of `G`, `G` with `deployed` true, `GR`, `GR` with `deployed` true; `waitingCount` of those four and of `[]`; `waitingText(2)` | "Active, waiting for deploy"; "Active, deployed"; "Revoked, still in force until the next deploy"; "Revoked"; 2 and 0; "Waiting for deploy: 2" |
| G4 | `grantRows([G, GR with id alias_grant_000000000003, subject user u_alice, deployed true])` | `{ grant, subject, modelAlias, state }`: `alias_grant_000000000001`, `Role author`, `haiku-fast`, `Active, waiting for deploy`; `alias_grant_000000000003`, `User u_alice`, `haiku-fast`, `Revoked` |
| G5 | `grantBody` of (`role`, ` author `, user id `ignored`, ` haiku-fast `); (`user`, role `""`, `u_alice`, `opus-big`) | `{ ok: true, body: { subject: { kind: "role", role: "author" }, modelAlias: "haiku-fast" } }`; `{ ok: true, body: { subject: { kind: "user", userId: "u_alice" }, modelAlias: "opus-big" } }` (only the chosen subject is sent) |
| G6 | `grantBody` with: role `Bad Role`, `""`, 33 `a`; user id `a/b`, `""`, 65 `u`; model alias `Bad`, `""`, 65 `a` | `field` `role` "Enter a role name: 1 to 32 characters, lower-case letters, digits and underscores, starting with a letter." three times; `userId` "Enter a user id: 1 to 64 letters, digits, underscores and hyphens." three times; `modelAlias` "Enter the name of a model alias." three times |
