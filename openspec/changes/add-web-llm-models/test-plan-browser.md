# Browser tests

One file, `e2e/test_m9_llm_aliases.py`, each test `@pytest.mark.milestone("M9")` and `@pytest.mark.l4("<id>")`, taking only `page` (the sign-in is never done, and `/api/v1/people` is never asked: `/api/v1/me` and every other answer is mocked with `page.route`; Python, pytest-playwright sync API). Helpers copied from `e2e/test_m7_tool_registration.py`: `answer(page, path, *replies, method="GET")` (hit n gets reply n, the last repeats; `hits` hold `headers` and `body`), `HOLD`, `EMPTY` `(200, {"items": [], "next_cursor": None})`; `start(page, me)` (no other answer is mocked) is `csp = watch_csp(page)` before the first `goto`, `page.set_viewport_size({"width": 1366, "height": 860})` and `answer(page, "me", (200, me))`; `checked(page)` is `assert_layout(page)` then `assert_accessible(page)`; each test ends with `assert csp == []`. `shot(page, name)` writes `page.screenshot(full_page=True)` to `VISUAL_DIR / f"m9-models-{name}-{width}x{height}.png"` (`VISUAL_DIR` as `e2e/test_m6b_ui.py:20`) and asserts the file is not empty; `both(page, name)` runs `checked` and `shot` at 1366x860, sets 390x844, and runs them again (the look-before-usable rule: every page is captured at both sizes). Every locator uses role and name with `exact=True` and no sleep; a hit count follows an `expect` on content only that reply renders, never a `goto`; the forms are scoped with `form(n)` = `page.get_by_role("form", name=n, exact=True)`.

`ME(*caps)` is `{"user": {"id": "user-1", "displayName": "Carol Example", "email": None}, "tenant": {"id": "tenant-1", "name": "E2E tenant", "reviewProfile": "solo"}, "capabilities": [*caps], "csrfToken": "csrf_" + "a" * 38}`; `FULL` is `ME("read_registry", "manage_credentials", "edit_profile")` and `EDIT` is `ME("read_registry", "edit_profile")`. `PV(id, kind, origin, region, **over)` is `{"id": id, "kind": kind, "origin": origin, "local": False, "region": region, "state": "active", "noKeyNeeded": False, "registeredBy": "u_carol", "registeredAt": "2026-12-01T10:00:00.000000Z", "credential": None, **over}`; `CRED(v)` is `{"id": "cred_1", "authScheme": "API_KEY_HEADER", "headerName": "x-api-key", "keyVersion": v, "rotatedAt": None}`; `L(*items)` is `(200, {"items": list(items), "next_cursor": None})`; `C1` is `PV("claude", "anthropic", "https://api.anthropic.com", "us", credential=CRED(1))` and `C1EU` the same with region `eu`. `HAIKU` is `{"alias": "haiku-fast", "currentVersion": 1, "providerId": "claude", "region": "us", "model": "claude-haiku", "snapshot": "claude-haiku-2026-12-01", "price": {"inputMicrosPerMtok": 1000000, "outputMicrosPerMtok": 5000000, "currency": "USD"}, "retireOn": None, "versions": 5, "updatedBy": "u_carol", "updatedAt": "2026-12-01T10:00:00.000000Z"}`. `refused(status, code, **details)` is `(status, {"error": {"code": code, "message": "m", "details": details}})`. `pr` is `answer(page, "llm-providers", ...)` (GET), `md` `answer(page, "models", ...)` (GET); a section is `page.get_by_role("region", name=n, exact=True)`.

## Browser 1: an admin adds an alias (`C-23b5ca6e`, one test)

`pr` replies `L(C1)`; `md` replies `EMPTY`, `L(HAIKU)` (both lists are read again after a success); `mk` is `answer(page, "models", (201, {**HAIKU, "firstBinding": []}), method="POST")`.

| step | observable result |
|---|---|
| 1 `start(page, FULL)`, `goto("/admin/models")` | the table "Model alias list" shows "No model aliases"; `form("Add model alias")` has the textboxes "Alias name", "Model", "Snapshot", "Input price per million tokens (micro units)", "Output price per million tokens (micro units)", "Currency" (value `USD`) and "Retires on", and the combobox "Provider" with the options "Choose a provider" and "claude"; the link "Open profiles" has the href `/admin/models/profiles` |
| 2 fill "Alias name" `haiku-fast`, select "Provider" `claude`, fill "Model" `claude-haiku`, "Snapshot" `claude-haiku-2026-12-01`, the prices `1000000` and `5000000`; click "Add model alias" | `form("Add model alias")` has no control named "Region" (`get_by_label("Region")` count 0 inside it) and the text "Region of this alias comes from its provider." shows; the status "Model alias added." in the section "Model aliases"; the row of `haiku-fast` in the table has the cells `1 of 5`, `claude`, `us`, `claude-haiku`; then `mk` hits 1, body `{"alias": "haiku-fast", "providerId": "claude", "model": "claude-haiku", "snapshot": "claude-haiku-2026-12-01", "price": {"inputMicrosPerMtok": 1000000, "outputMicrosPerMtok": 5000000, "currency": "USD"}}` (no `region`) |
| 3 `both(page, "alias")` | `checked` passes at 1366x860 and 390x844 and two files are written |

## Browser 2: capabilities (`C-5d967ac2`, one test parametrized over `FULL` and `EDIT`)

`pr` replies `L(C1)`; `md` replies `L(HAIKU)`; `start(page, me)`; `goto("/admin/models")`.

| variant | observable result |
|---|---|
| `FULL` | `form("Add model alias")` shows; after clicking "claude" in the table "Provider list" `form("Provider region")` and the button "Change region" show; after `goto("/admin/models?alias=nope")` the text "No model alias has that name." shows |
| `EDIT` | `form("Add model alias")` shows; after clicking "claude" `form("Provider region")` and the button "Change region" have count 0 |

## Browser 3: a region change waits for its dialog (`C-28a20897`, one test)

`pr` replies `L(C1)` (the load), `L(C1EU)` (the read after the change); `md` replies `L(HAIKU)`, `L({**HAIKU, "region": "eu"})`; `reg` is `answer(page, "llm-providers/claude/region", (200, RR), method="PUT")` with `RR` `{"providerId": "claude", "from": "us", "to": "eu", "authorityChange": True, "affectedFlows": [{"flowId": "rf-1-core", "flags": ["widens_residency"], "diffHash": "adh1_abc"}, {"flowId": "triage-reads", "flags": [], "diffHash": "adh1_def"}]}`. `panel` is the region "Provider claude".

| step | observable result |
|---|---|
| 1 `start(page, FULL)`, `goto("/admin/models?provider=claude")` | `form("Provider region")` has the textbox "New region" and the button "Change region" |
| 2 fill "New region" `EU`, click "Change region" | a field error containing "Enter a region of 1 to 32 characters" shows under "New region"; no dialog (`get_by_role("dialog")` count 0); `reg` hits 0 |
| 3 fill `eu`, click "Change region" | the dialog shows "New runs use the new region; runs already started keep theirs."; click "Cancel": the dialog closes; `reg` hits 0 |
| 4 click "Change region", click "Apply region change" | `panel` has the status "Region of claude changed from us to eu."; the list "Affected flows" has the items `rf-1-core: widens_residency` and `triage-reads: no flags`; the row of `claude` in the table "Provider list" and the row of `haiku-fast` in the table "Model alias list" have the cell `eu`; then `reg` hits 1, body `{"region": "eu"}`, the header `Idempotency-Key` non-empty |
| 5 `both(page, "region")` | `checked` passes at both sizes and two files are written |

## Browser 4: an alias gets a version and moves (`C-b3162759`, one test)

`pr` replies `L(C1)`; `md` replies `L(HAIKU)`; `ver` is `answer(page, "models/haiku-fast/versions", (201, {"alias": "haiku-fast", "version": 6}), method="POST")`; `mv` is `answer(page, "models/haiku-fast/current", refused(404, "NOT_FOUND", modelAlias="haiku-fast", reason="version"), (200, MR), method="PUT")` with `MR` `{"name": "haiku-fast", "alias": "haiku-fast", "kind": "model_alias", "from": 1, "to": 6, "authorityChange": True, "guardsConsequential": False, "affectedFlows": [{"flowId": "rf-1-core", "flags": ["widens_residency"], "needsConfirmation": True, "diffHash": "adh1_a"}, {"flowId": "triage-reads", "flags": [], "needsConfirmation": False, "diffHash": "adh1_b"}]}`. `panel` is the region "Model alias haiku-fast".

| step | observable result |
|---|---|
| 1 `start(page, FULL)`, `goto("/admin/models?alias=haiku-fast")` | `panel` shows `form("Add version")` and `form("Move alias")`; `form("Add version")` has no control named "Alias name" or "Region", and starts with the head version's values: "Provider" `claude`, "Model" `claude-haiku`, "Snapshot" `claude-haiku-2026-12-01`, the two prices `1000000` and `5000000`, "Currency" `USD` and "Retires on" empty |
| 2 `form("Add version")`: fill "Snapshot" `claude-haiku-2026-12-20` (the other fields keep the head version's values); click "Add version" | `panel` has the status "Version 6 added."; then `ver` hits 1, body `{"providerId": "claude", "model": "claude-haiku", "snapshot": "claude-haiku-2026-12-20", "price": {"inputMicrosPerMtok": 1000000, "outputMicrosPerMtok": 5000000, "currency": "USD"}}` |
| 3 `form("Move alias")`: fill "Move to version" `9`, click "Move head" | the alert of `form("Move alias")` reads "That alias has no such version."; then `mv` hits 1, body `{"version": 9}` |
| 4 fill `6`, click "Move head" | `panel` has the status "Moved haiku-fast from version 1 to 6."; the list "Affected flows" has the items `rf-1-core: widens_residency, needs confirmation` and `triage-reads: no flags`; then `mv` hits 2, body `{"version": 6}` |
| 5 `both(page, "alias-move")` | `checked` passes at both sizes and two files are written |
