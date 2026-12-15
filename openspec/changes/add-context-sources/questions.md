# Questions — add-context-sources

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
| Q-001 | accepted | 2.1 | technical | src/registry/context-store.db.test.ts:434 expects retired version 3 to have version: 2 |
| Q-002 | accepted | 4.1 | technical | src/registry/context-policy.test.ts:24 the bare-context regex matches the required policy ids |
| Q-003 | accepted | 5.1 | technical | src/api/context-source-codes.test.ts:41 asserts listDefinedRoutes length 5, but buildServer defines GET /health plus the five context-source routes (6 total) |
<!-- l4:index:end -->

---

## Q-001: src/registry/context-store.db.test.ts:434 expects retired version 3 to have version: 2

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 2.1
- **Kind:** technical
- **Asked:** 2026-12-15T14:24Z by deepseek-free, run r-20261215T1337Z-14be, task 2.1

### Context
The test asserts first.detail.currentVersion === 3 and that versions map to [[1,false],[2,false],[3,true]], matching the spec that retiring inserts version n + 1 = 3. Immediately after, line 434 asserts deepEqual(version3, { ...version2, retired: true }), which copies version: 2 from version2 and therefore contradicts both the spec and the test's own version list; it fails for a correct version 3.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/registry/context-store.db.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-context-sources`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/registry/context-store.db.test.ts`: replace `assert.deepEqual(version3, { ...version2, retired: true });` on line 434 with `assert.deepEqual(version3, { ...version2, version: 3, retired: true });`

### Clarifier suggestion
Edit `src/registry/context-store.db.test.ts`: replace `assert.deepEqual(version3, { ...version2, retired: true });` on line 434 with `assert.deepEqual(version3, { ...version2, version: 3, retired: true });`

### Answer
<!-- write below this line -->

---

## Q-002: src/registry/context-policy.test.ts:24 the bare-context regex matches the required policy ids

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 4.1
- **Kind:** technical
- **Asked:** 2026-12-15T15:41Z by deepseek-free, run r-20261215T1426Z-7e9f, task 4.1

### Context
Line 24 asserts `assert.equal(/\bcontext\b/.test(text), false, ...)`, but lines 18-22 require the fragment to hold the permits whose ids are `registry-context-read-members` and `registry-context-register-admin` (and src/pdp/read-context.test.ts requires the allow reason `registry-context-read-members`). In JS `\b` is a boundary between a word char and a non-word char, and `-` is a non-word char, so `\bcontext\b` matches the `context` inside both hyphenated ids. Any context.cedar that satisfies the spec and the id assertion therefore fails line 24. The spec's 'no bare context token' means no Cedar `context` variable, which the fragment does not use. The test is frozen, so I need it unfrozen to proceed.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/pdp/read-context.test.ts`, `src/registry/context-policy.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-context-sources`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/registry/context-policy.test.ts`: replace `assert.equal(/\bcontext\b/.test(text), false, "the fragment holds a bare context token");` on line 24 with `assert.equal(/(?<![A-Za-z0-9_-])context(?![A-Za-z0-9_-])/.test(text), false, "the fragment holds a bare context token");`

### Clarifier suggestion
Edit `src/registry/context-policy.test.ts`: replace `assert.equal(/\bcontext\b/.test(text), false, "the fragment holds a bare context token");` on line 24 with `assert.equal(/(?<![A-Za-z0-9_-])context(?![A-Za-z0-9_-])/.test(text), false, "the fragment holds a bare context token");`

### Answer
<!-- write below this line -->

---

## Q-003: src/api/context-source-codes.test.ts:41 asserts listDefinedRoutes length 5, but buildServer defines GET /health plus the five context-source routes (6 total)

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 5.1
- **Kind:** technical
- **Asked:** 2026-12-15T16:34Z by deepseek-free, run r-20261215T1545Z-4e72, task 5.1

### Context
After registerContextSourceRoutes mounts the five operations from design decision 5, the test calls listDefinedRoutes(server) on a server built by buildServer and asserts length === 5. buildServer unconditionally defines GET /health on a public listener (see src/api/route.test.ts:75 where a bare server holds /health before any added route), so listDefinedRoutes returns 6 entries. The design and the db tests require all five context-source operations, so the assertion cannot hold together with /health.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/api/context-source-codes.test.ts`, `src/api/route.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-context-sources`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/api/context-source-codes.test.ts`: change line 41 from `assert.equal(routes.length, 5, "the five context-source routes are defined");` to `assert.equal(routes.length, 6, "the health route and the five context-source routes are defined");`
2. Edit `src/api/context-source-codes.test.ts`: replace lines 40-41 with `const routes = listDefinedRoutes(server); const contextRoutes = routes.filter((route) => route.url.startsWith("/api/v1/context-sources")); assert.equal(contextRoutes.length, 5, "the five context-source routes are defined");`

### Clarifier suggestion
Edit `src/api/context-source-codes.test.ts`: change line 41 from `assert.equal(routes.length, 5, "the five context-source routes are defined");` to `assert.equal(routes.length, 6, "the health route and the five context-source routes are defined");`

### Answer
<!-- write below this line -->
