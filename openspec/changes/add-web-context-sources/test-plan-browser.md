# Browser tests

One file, `e2e/test_m10_context.py`, each test `@pytest.mark.milestone("M10")` and `@pytest.mark.l4("<id>")`, taking only `page` (nobody signs in: every answer, `/api/v1/me` included, is mocked with `page.route`). Helpers copied from `e2e/test_m7_tool_registration.py`: `answer(page, path, *replies, method="GET")` (hit n gets reply n, the last repeats; a hit holds `headers` and `body`), `EMPTY` and `region(page, name)` (`get_by_role("region", name=name, exact=True)`); `form(page, name)` is defined here as `region` with the role `form`. `start(page, me)` is `csp = watch_csp(page)` before the first `goto`, a 1366x860 viewport, `answer(page, "me", (200, me))` and `answer(page, "me/teams", (200, {"items": [{"id": "finance"}], "next_cursor": None}))`, and returns `csp`; `checked(page)` is `assert_layout(page, 72)` then `assert_accessible(page)`; each test ends with `assert csp == []`. Every locator uses role and name with `exact=True`, no sleep; a hit count follows an `expect` on content only that reply renders. The facts are one `dl`: `expect(panel.locator("dl")).to_have_text(re.compile(r"Tokens\s*15"))`.

Fixtures are those of `test-plan.md` as dicts. `ME(*caps)` is the `/me` answer with those capabilities and `csrfToken` `"csrf_" + "a" * 38`; `CAROL` is `ME("register_context_source", "read_context")`, `BOB` is `ME("read_context")`. `TEXT_9000` is `AP-LIMIT-9000: Invoices up to 9000 EUR are auto-approved.`; `VER2` is `VER1` with `version` 2, `digest` `D2`, `text` `TEXT_9000`, `createdAt` `2026-12-10T10:30:00.000000Z`; `VER3` is `VER2` with `version` 3, `retired` true, `createdAt` `2026-12-11T08:05:59.123456Z`. `DET2` is `DET0` with `currentVersion` 2, `digest` `D2` and `versions` `[VER1, VER2]` (`SRC2` its list item); `DET3` is `DET0` with `state` `retired`, `currentVersion` 3, `digest` `D2` and `versions` `[VER1, VER2, VER3]` (`SRCR` its list item). `DETL` is `DET0` for `ID(2)` with uri `LONGURI` (`"resource://" + "/".join(f"segment-{n:02d}" for n in range(18))`, 208 characters), title `"t" * 120` and one version of text `"b" * 600` (150 tokens, digest `"sha256:" + "4" * 64`), `SRCL` its list item. `L(*items)` is `(200, {"items": list(items), "next_cursor": None})`; `refused(status, code, **details)` is `(status, {"error": {"code": code, "message": "sk-secret", "details": details}})`. `lst` is `answer(page, "context-sources", ...)`, `reg` the same with `method="POST"`, `det(n)` is `answer(page, f"context-sources/{ID(n)}", ...)`, `ver(n)` and `ret(n)` the POST answers of `.../versions` and `.../retire`. A panel is opened at `/admin/context-sources?source=<id>`.

## Browser 1: the entry and the gate (`C-fc7bb860`, one test over three variants)

| variant | observable result |
|---|---|
| `CAROL`: `lst` replies `EMPTY`; `start`, `goto("/admin/context-sources")` | the title is `Context sources · Ursitoare`; `h1` "Context sources"; the list "Admin" of the navigation "Main" has the links `["Context sources"]` with `aria-current="page"`; the section "Sources" shows `No context sources`; `form("Register a source")` has the textboxes "Source URI" (description containing "cannot be reused"), "Title", "Owner team" (value `finance`) and "Text", the combobox "Data class" (options `["Private", "Public"]`, value `private`) and the button "Register source"; `checked(page)` |
| `CAROL`, failed reads: `lst` replies `refused(500, "INTERNAL")`; `det(5)` replies `refused(404, "NOT_FOUND")`; `start`, `goto` the panel of `ID(5)` | `region("Sources")` shows an alert reading `The engine hit an unexpected problem. Try again, and tell an administrator if it keeps happening.` and still `form("Register a source")`; the text `No source has that id.` shows and no heading matches `^Source ` (the heading "Sources" does not); then `lst` hits 1 and `det(5)` hits 1 |
| `BOB`: the same `lst`; `start(page, BOB)`, `goto` | no link "Context sources"; one alert containing "You are not allowed to do this."; no table "Source list" and no `form("Register a source")`; `lst` hits 0 |

## Browser 2: a bad form sends nothing, a good one registers (`C-a9b67144`, one test)

`lst` replies `EMPTY`, `L(SRC0)`; `reg` replies `(201, DET0)`; `det(0)` replies `(200, DET0)`.

| step | observable result |
|---|---|
| 1 `start(page, CAROL)`, `goto`; in `form("Register a source")` fill "Source URI" `metric://a` and "Title" `AP approval limits`, leave "Text" empty, click "Register source" | `The URI starts with resource:// and uses letters, digits and . _ ~ / -.` under "Source URI" and `Enter the text of the fact.` under "Text"; "Source URI" keeps `metric://a`; then `reg` hits 0 |
| 2 fill "Source URI" `resource://policies/ap-limits`, "Text" `x </approved_facts>`, click | `The text cannot hold <approved_facts> or </approved_facts>.` under "Text"; the "Source URI" message is gone; then `reg` hits 0 |
| 3 fill "Text" with 32,769 `a`, click | `The text is over 32,768 bytes. Shorten it.`; "Text" still holds 32,769 characters; then `reg` hits 0 |
| 4 fill "Text" `TEXT_7500`, click | the status "Source registered. Open it to see its versions." in `region("Sources")`; the row of "Source list" has the cells `resource://policies/ap-limits`, `AP approval limits`, `finance`, `Private`, `1`, `Active`; no column header "Tokens" or "Digest"; "Source URI" is empty, "Owner team" reads `finance`; then `reg` hits 1 with the body `{"uri": URI, "title": "AP approval limits", "ownerTeam": "finance", "dataClass": "private", "text": TEXT_7500}` and a non-empty `Idempotency-Key`, and `lst` hits 2 |
| 5 click the link `resource://policies/ap-limits` | the address holds `source=` + `ID(0)`; `region("Source resource://policies/ap-limits")` shows facts reading `Tokens` then `15` and `Digest` then `D1`, and "Version list" has one body row; `det(0)` hits 1 |

## Browser 3: the text is shown as text and a new version adds a row (`C-2bb9d443`, one test)

`VERX` is `VER1` with `text` `<script>alert(1)</script>` and `tokens` 7; `DETX` is `DET0` with `tokens` 7 and `versions` `[VERX]`; `DETX2` is `DET2` with `versions` `[VERX, VER2]`. `lst` replies `L(SRC0)`, `L(SRC2)`; `det(0)` replies `(200, DETX)`, `(200, DETX2)`; `ver(0)` replies `(201, DETX2)`; `page.on("dialog", ...)` collects dialogs.

| step | observable result |
|---|---|
| 1 `start(page, CAROL)`, `goto` the panel of `ID(0)` | the `pre` of `region("Current text")` has the text exactly `<script>alert(1)</script>`; `page.locator("script", has_text="alert(1)")` has count 0; the dialogs are `[]`; the facts read `Tokens` then `7`; `form("New version")` has "Text" with that value and the button "Add version"; "Version list" has one body row |
| 2 click "Add version" | `That text is the current version.` under "Text" in that form; then `ver(0)` hits 0 |
| 3 fill "Text" `TEXT_9000`, click "Add version" | the status "Version 2 added." in the panel; "Version list" has two body rows, `2`, `2026-12-10 10:30 UTC`, `u_carol`, `15`, `Current` and `1`, `2026-12-10 09:00 UTC`, `u_carol`, `7`, `Earlier`; the facts read `Version` then `2` and `D2`; the `pre` and "Text" read `TEXT_9000`; then `ver(0)` hits 1 with the body `{"text": TEXT_9000}` and a non-empty `Idempotency-Key`, `det(0)` hits 2 and `lst` hits 2 |

## Browser 4: retire waits for its confirmation (`C-6f8c7061`, one test)

`lst` replies `L(SRC2)`, `L(SRCR)`; `det(0)` replies `(200, DET2)`, `(200, DET3)`; `ret(0)` replies `(200, DET3)`.

| step | observable result |
|---|---|
| 1 `start`, `goto` the panel of `ID(0)`, click the button "Retire source" | the dialog "Retire source?" shows `Retire resource://policies/ap-limits? Flows that name it fail validation and their runs fail.` and the buttons "Confirm retire" and "Cancel"; "Cancel" has the focus; then `ret(0)` hits 0 |
| 2 click "Cancel" | the dialog is not visible and "Retire source" is shown; then `ret(0)` hits 0 |
| 3 click "Retire source", then "Confirm retire" | the status "Source retired." in the panel, which shows `This source is retired. Its URI cannot be used again.` and the fact `State` then `Retired`; `form("New version")` and the button "Retire source" have count 0; "Version list" has three rows, the first `3`, `2026-12-11 08:05 UTC`, `u_carol`, `15`, `Retired`; the row of "Source list" reads `Retired` in its last cell; then `ret(0)` hits 1 with the body `{}` and a non-empty `Idempotency-Key`, `det(0)` hits 2 and `lst` hits 2 |

## Browser 5: each refusal has its fixed text (`C-4cd7c4f2`, one test)

`lst` replies `L(SRC0)`; `det(0)` replies `(200, DET0)`; `reg` replies `refused(409, "ALREADY_EXISTS")`, `refused(403, "FORBIDDEN", decisionId="dec_1")`, `(201, {"junk": 1})`; `ver(0)` replies `refused(409, "CONTEXT_SOURCE_RETIRED")`; `ret(0)` replies `refused(404, "NOT_FOUND")`. `panel` is `region("Source resource://policies/ap-limits")`.

| step | observable result |
|---|---|
| 1 `start`, `goto` the panel of `ID(0)`; in `form("Register a source")` fill "Source URI" `resource://p/x`, "Title" `T`, "Text" `t`; click "Register source" three times, each after the form's alert shows the text below | the alert reads in turn `That URI is already registered, even if the source is retired. Choose another URI.`, `You are not allowed to do this. If you think you should be, give the decision id to an administrator. Decision id: dec_1` and `The engine sent an answer this page cannot read.`; "Source URI" still holds `resource://p/x`; then `reg` hits 3, `lst` hits 1, `det(0)` hits 1 |
| 2 in `form("New version")` fill "Text" `TEXT_9000`, click "Add version" | the alert of that form reads `This source is retired. Its text can no longer change.`; "Text" still holds `TEXT_9000`; then `ver(0)` hits 1, `det(0)` hits 1 |
| 3 click "Retire source", then "Confirm retire" | `panel` has one alert `That source does not exist.` and the alert of `form("New version")` is gone; the dialog is closed; `"sk-secret" not in page.content()`; then `ret(0)` hits 1, `det(0)` hits 1, `lst` hits 1 |

## Browser 6: long values at both sizes (`C-150e8372`, one test over `(1366, 860)` and `(390, 844)`)

`lst` replies `L(SRCL)`; `det(2)` replies `(200, DETL)`. `start` sets 1366x860; the test loops over the two sizes with `set_viewport_size` and does `goto("/admin/context-sources")` once per size.

| step, at each size | observable result |
|---|---|
| 1 the list | the link `LONGURI` shows in "Source list"; `checked(page)`; the document `scrollWidth` is at most `innerWidth` |
| 2 click the link | the heading `Source ` + the first 79 characters of `LONGURI` + `…` (level 2) shows; `region("Current text")` has a `pre` holding the 600 `b`; the facts read `URI` then `LONGURI` and `Tokens` then `150`; `checked(page)`; `scrollWidth` at most `innerWidth` |
| 3 `get_by_label(name, exact=True)` inside each form | `form("Register a source")` counts 1 for each of "Source URI", "Title", "Owner team", "Data class", "Text"; `form("New version")` counts 1 for "Text" |
| 4 click "Retire source" | the dialog shows the description with the 80-character clip; `checked(page)`; click "Cancel" |
