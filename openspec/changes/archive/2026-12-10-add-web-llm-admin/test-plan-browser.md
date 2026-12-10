# Browser tests

One file, `e2e/test_m9_llm_models.py`, each test `@pytest.mark.milestone("M9")` and `@pytest.mark.l4("<id>")`, taking only `page` (the sign-in is never done: `/api/v1/me` and every other answer is mocked with `page.route`; Python, pytest-playwright sync API). Helpers copied from `e2e/test_m7_tool_registration.py`: `answer(page, path, *replies, method="GET")` (hit n gets reply n, the last repeats; `hits` hold `headers` and `body`), `HOLD`, `EMPTY` `(200, {"items": [], "next_cursor": None})`; `start(page, me)` is `csp = watch_csp(page)` before the first `goto`, `page.set_viewport_size({"width": 1366, "height": 860})`, `answer(page, "me", (200, me))` and `answer(page, "models", EMPTY)` (the page of a later unit reads the aliases; this mock keeps every read off the stack); `checked(page)` is `assert_layout(page)` then `assert_accessible(page)`; each test ends with `assert csp == []`. `shot(page, name)` writes `page.screenshot(full_page=True)` to `VISUAL_DIR / f"m9-models-{name}-{width}x{height}.png"` (`VISUAL_DIR` as `e2e/test_m6b_ui.py:20`) and asserts the file is not empty; `both(page, name)` runs `checked` and `shot` at 1366x860, sets 390x844, and runs them again (the look-before-usable rule: every page is captured at both sizes). Every locator uses role and name with `exact=True` and no sleep; a hit count follows an `expect` on content only that reply renders, never a `goto`; the forms are scoped with `form(n)` = `page.get_by_role("form", name=n, exact=True)`.

`ME(*caps)` is `{"user": {"id": "user-1", "displayName": "Carol Example", "email": None}, "tenant": {"id": "tenant-1", "name": "E2E tenant", "reviewProfile": "solo"}, "capabilities": [*caps], "csrfToken": "csrf_" + "a" * 38}`; `FULL` is `ME("read_registry", "manage_credentials", "edit_profile")`, `EDIT` is `ME("read_registry", "edit_profile")`, `NONE` is `ME("read_registry")`. `PV(id, kind, origin, region, **over)` is `{"id": id, "kind": kind, "origin": origin, "local": False, "region": region, "state": "active", "noKeyNeeded": False, "registeredBy": "u_carol", "registeredAt": "2026-12-01T10:00:00.000000Z", "credential": None, **over}`; `CRED(v)` is `{"id": "cred_1", "authScheme": "API_KEY_HEADER", "headerName": "x-api-key", "keyVersion": v, "rotatedAt": None}`; `L(*items)` is `(200, {"items": list(items), "next_cursor": None})`; `C0` is `PV("claude", "anthropic", "https://api.anthropic.com", "us")`, `C1` the same with `credential=CRED(1)`, `C2` with `CRED(2)`, `C2EU` the same with region `eu`. `refused(status, code, **details)` is `(status, {"error": {"code": code, "message": "m", "details": details}})`. `pr` is `answer(page, "llm-providers", ...)` (GET); a section is `page.get_by_role("region", name=n, exact=True)`.

## Browser 1: an admin of an empty tenant (`C-71680526`, one test)

`pr` replies `EMPTY`, `L(C0)`, `L(C1)` (the list is read again after each success); `reg` is `answer(page, "llm-providers", (201, C0), method="POST")` (`reg` hits), `key` is `answer(page, "llm-providers/claude/credential", (201, {"id": "cred_1", "serviceId": "s1", "authScheme": "API_KEY_HEADER", "headerName": "x-api-key", "targetOrigin": "https://api.anthropic.com", "keyVersion": 1}), method="POST")`.

| step | observable result |
|---|---|
| 1 `start(page, FULL)`, `goto("/admin/models")` | `h1` "Models"; the table "Provider list" shows "No providers"; the form "Register provider" has the textboxes "Provider id", "Origin", "Base path" and "Region", the combobox "Kind" and the checkbox "Local origin (http or a private address)"; "Base path" has the accessible description containing "/api for OpenRouter", "/openai for Groq" and "/zen for OpenCode Zen"; the checkbox "No key needed (local Ollama)" has count 0; the link "Open profiles" has the href `/admin/models/profiles` |
| 2 `form("Register provider")`: fill "Provider id" `claude`, select "Kind" `anthropic`, fill "Origin" `https://api.anthropic.com`, "Region" `us`; click the button "Register provider" | the status "Provider registered. Open it to store its key." in the section "Providers"; the row of `claude` has the cells `anthropic`, `https://api.anthropic.com`, `us`, `active`, `No key stored.`; then `reg` hits 1, body `{"id": "claude", "kind": "anthropic", "origin": "https://api.anthropic.com", "region": "us"}`, the header `Idempotency-Key` non-empty |
| 3 click the link "claude" in the table "Provider list" | the section "Provider claude" (`panel`, the region of that name) shows "No key stored."; `form("Provider key")` has the password input "API key", the textbox "Header name" with the accessible description containing "x-api-key for Anthropic" and the button "Store key" (no "Rotate key") |
| 4 fill "API key" `sk-test-123`, click "Store key" | the status "Key stored." in "Provider claude"; "API key" has the value `""`; `"sk-test-123" not in page.content()` and not in `page.inner_text("body")`; the row of `claude` in the table "Provider list" has the cell `A key is stored (version 1).`; then `key` hits 1, body `{"authScheme": "API_KEY_HEADER", "headerName": "x-api-key", "value": "sk-test-123"}` |
| 5 `both(page, "empty-tenant")` | `checked` passes at 1366x860 and 390x844 and two files are written |

## Browser 2: capabilities (`C-3f0f69a0`, one test parametrized over `FULL`, `EDIT`, `NONE`)

`pr` replies `L(C1)`; `start(page, me)`; `goto("/admin/models")`.

| variant | observable result |
|---|---|
| `FULL` | the list "Admin" of the navigation "Main" has the links `["Models"]` and `aria-current="page"` on it; the form "Register provider" shows; after `goto("/admin/models?provider=nope")` the text "No provider has that id." shows; `both(page, "full")` |
| `EDIT` | the table "Provider list" has the row `claude`; the form "Register provider" has count 0; after clicking "claude" the form "Provider key" has count 0 and the text `A key is stored (version 1).` shows; `both(page, "edit")` |
| `NONE` | the navigation has no link "Models" (`get_by_role("link", name="Models", exact=True)` count 0); the page shows one alert containing "You are not allowed to do this."; the table "Provider list" does not show |

## Browser 3: a key stays write-only (`C-6e420a59`, one test)

`pr` replies `L(C1)` (the load), `L(C2)` (the read after the rotation); `rot` is `answer(page, "llm-providers/claude/credential/rotate", refused(503, "EGRESS_UNAVAILABLE", reason="vault_not_configured"), (200, {"id": "cred_1", "serviceId": "s1", "authScheme": "API_KEY_HEADER", "headerName": "x-api-key", "targetOrigin": "https://api.anthropic.com", "keyVersion": 2}), method="POST")`. `panel` is the region "Provider claude".

| step | observable result |
|---|---|
| 1 `start(page, FULL)`, `goto("/admin/models?provider=claude")` | `panel` shows `A key is stored (version 1).` and `Header name: x-api-key`; `form("Provider key")` has the button "Rotate key" and no "Store key" |
| 2 fill "API key" `sk-rotate-9`, click "Rotate key" | the alert of `form("Provider key")` reads "The key vault is not configured. Ask an operator."; "API key" has the value `""`; `"sk-rotate-9" not in page.content()`; then `rot` hits 1, body `{"value": "sk-rotate-9"}`, the list reads are still 1 |
| 3 fill "API key" `sk-rotate-10`, click "Rotate key" | `panel` has the status "Key rotated." and `A key is stored (version 2).`; "API key" has the value `""`; neither key occurs in `page.content()`; then `rot` hits 2, body `{"value": "sk-rotate-10"}`, the list reads are 2 |
| 4 `both(page, "key")` | `checked` passes at both sizes and two files are written |
