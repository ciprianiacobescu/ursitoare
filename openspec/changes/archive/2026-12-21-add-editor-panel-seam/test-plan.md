# Test plan: add-editor-panel-seam

File: `web/src/flows/panel-seam.test.ts`. Every test starts with `assert.equal(typeof <function>, "function")` for each name it imports, uses `node:assert/strict` and has no `.`, `[` or `::` in its name.

## Fixtures

- `SAVED` is `{ flowId: "ap-limit-check", number: 2, hash: "sha256:" + 64 "b", state: "validated", surface: "yaml", author: "u_alice", requestedBy: "u_alice", createdAt: "2026-12-04T10:00:00.000000Z", validatedAt: "2026-12-04T10:00:01.000000Z", validationOk: true, canonical: { flow: "ap-limit-check" }, result: { ok: true, errors: [], warnings: [], layers_run: ["L1", "L2", "L3"] } }`.
- `render` is `() => null`. The `IO` double is `{ handle, setText, adopt, resetVersions }` with `handle` `{ setText }` (or `null`); each member appends its arguments to a list, `resetVersions` to a count.
- The ready session is `{ status: "ready", me: { user: { id: "u_alice", displayName: "Alice", email: null }, tenant: { id: "t1", name: "T", reviewProfile: "solo" }, capabilities: new Set(["read_flow", "author_flow"]), csrfToken: "csrf_" + 38 "a" } }`.

## Seam rows

| Row | Input | Result |
|---|---|---|
| S1 | a registry from `createEditorPanelRegistry()` gets `{ id: "describe", title: "Describe a flow", render, capability: "author_flow" }` and `{ id: "plain", title: "Plain", render }`; a context of only `flowId`, `text`, `version`, `canonical`, `result` | `list()` holds both in that order, the first with `capability` `author_flow`, the second with none; the context has exactly the five keys |
| S2 | `loadIntoEditor(io, "a: 1")` and `loadIntoEditor(io, "b: 2", SAVED)`, each on a fresh double | the first: handle `["a: 1"]`, `setText` `["a: 1"]`, `adopt` `[]`, `resetVersions` 0; the second: handle `["b: 2"]`, `setText` `["b: 2"]`, `adopt` `[["b: 2", SAVED]]`, `resetVersions` 1 |
| S3 | `loadIntoEditor` with `handle` `null` and `("c: 3")` | `setText` `["c: 3"]`, no throw |
| S4 | `splitPanels` and `jumpLinks` as the scenario "A gated panel and its jump link leave when the capability is not held" | its values; the input array still has 3 entries |
| S5 | `heldCapabilities(null)`, `({ status: "signed_out" })`, `({ status: "failed", code: "UNKNOWN_ERROR" })`, the ready session; `editorDirty(null, "S", "S")`, `(null, "S", "T")`, `({ text: "T", version }, "S", "T")`, `({ text: "T", version }, "S", "U")` (`version` any `VersionRow`) | an empty set three times, then a set of `read_flow` and `author_flow`; `false`, `true`, `false`, `true` |
| S6 | the text of `FlowEditorPage.tsx` | holds `heldCapabilities(`, `editorDirty(`, `loadIntoEditor(` and `refreshVersions`; the index of `function FlowEditorPage(` is smaller than that of the one `useSession(` |

## T1 to T4 and the browser rows (held): the rows of the archived `add-flow-workspace` plans (`archive/2026-11-20-add-flow-workspace/test-plan.md:5,35` and `test-plan-browser.md`); their tests `workspace.test.ts` (T1-T3), `workspace-sources.test.ts` (T4; its first needle edited, § Frozen tests of the design) and `e2e/test_m6b_workspace.py` (the three browser scenarios, mocked answers) run in task 1.1 or by the verifier.
