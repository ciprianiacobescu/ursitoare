# Test plan

These test files were run in an earlier attempt of this unit: each fails on the code of the base for the reason its
task names, and passes with the fix described under it. The red step of a task writes the files of its section exactly
as they stand here, and no other test. The green step changes production code only.

## 1.1

Fix: `placeDraft` of `web/src/assist/DescribePanel.tsx` looks at `dirtyRef.current` again when the read answers. If the editor
is dirty and the person did not press "Load the draft", it holds the draft and does not call `setText`.

`web/src/assist/keeps-typing.test.ts`:

````ts
/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { draftPlacement, heldText } from "./rounds.ts";
import type { AuthorRoundRow } from "./rounds.ts";

const PANEL_URL = new URL("./DescribePanel.tsx", import.meta.url);
const BROWSER_URL = new URL("../../../e2e/test_m10_assist_followup.py", import.meta.url);

const H2 = "sha256:" + "b".repeat(64);

const ROW: AuthorRoundRow = {
  requestId: "author_00000000-0000-7000-8000-000000000000",
  flowId: "ap-limit-check",
  round: 2,
  maxRounds: 5,
  state: "converged",
  endReason: "clean",
  outcome: "clean",
  draft: { hash: H2, number: 2, state: "validated", created: true, requestedBy: "u_alice" },
  errors: [],
  warnings: [],
  lint: [],
  truncated: false,
  capabilities: null,
  decisionId: null,
  errorCode: null,
};

test("C-86284d49 Text typed while the saved draft is read is kept", () => {
  assert.equal(draftPlacement(ROW, false), "load");
  assert.equal(draftPlacement(ROW, true), "hold");
  assert.equal(
    heldText(ROW),
    "The draft is saved as version 2. Your editor has unsaved changes.",
  );

  const browser = readFileSync(BROWSER_URL, "utf8");
  assert.ok(
    browser.includes('@pytest.mark.l4("C-86284d49")'),
    "the browser test carries the criterion",
  );
  for (const token of [
    "version: 9.9.9",
    "version: 1.0.0",
    "The draft is saved as version 2. Your editor has unsaved changes.",
    "Load the draft",
  ]) {
    assert.ok(browser.includes(token), `the browser test checks ${token}`);
  }

  const panel = readFileSync(PANEL_URL, "utf8");
  const readAt = panel.indexOf("await loadVersion(");
  assert.ok(readAt >= 0, "DescribePanel reads the saved version");
  const writeAt = panel.indexOf("context.setText?.", readAt);
  assert.ok(writeAt > readAt, "DescribePanel writes the editor after reading the version");
  const between = panel.slice(readAt, writeAt);
  assert.match(
    between,
    /dirty|draftPlacement/,
    "DescribePanel checks the editor is still clean once the version read answers",
  );
});
````

`e2e/test_m10_assist_followup.py`:

````python
"""FB-001: text typed while the saved draft is read is kept."""

import json
import re

import pytest
from playwright.sync_api import Page, Route, expect

from conftest import assert_accessible, assert_layout, watch_csp
from test_m10_assist_panel import (
    D1,
    DETAIL2,
    EDITED,
    FLOW,
    FLOW_ID,
    H2,
    HOLD,
    ME,
    PEOPLE,
    RID,
    ROW1,
    ROW2,
    V1,
    V2,
    answer,
    open_editor,
    panel,
)

V2_PATH = f"flows/{FLOW_ID}/versions/{H2.replace(':', '%3A')}"


def start_held_read(page: Page):
    csp = watch_csp(page)
    page.set_viewport_size({"width": 1366, "height": 860})
    answer(page, "me", (200, ME))
    answer(page, "people", (200, PEOPLE))
    answer(page, f"flows/{FLOW_ID}", (200, FLOW))
    answer(
        page,
        f"flows/{FLOW_ID}/versions",
        (200, {"items": [V2, V1], "next_cursor": None}),
    )
    held = answer(page, V2_PATH, HOLD, (200, DETAIL2))
    return csp, held


@pytest.mark.l4("C-86284d49")
def test_text_typed_while_the_saved_draft_is_read_is_kept(page: Page) -> None:
    csp, held = start_held_read(page)
    answer(page, "author-requests", (201, ROW1), method="POST")
    answer(page, f"author-requests/{RID}/rounds", (201, ROW2), method="POST")
    open_editor(page)
    panel(page).get_by_role("textbox", name="Describe the flow", exact=True).fill(D1)
    draft_button = panel(page).get_by_role("button", name="Draft the flow", exact=True)
    with page.expect_request(re.compile(rf"/api/v1/{re.escape(V2_PATH)}(?:\?.*)?$")):
        draft_button.click()
    for _ in range(100):
        if held:
            break
        page.wait_for_timeout(50)
    assert len(held) == 1

    flow_text = page.get_by_role("textbox", name="Flow text", exact=True)
    flow_text.fill(EDITED)
    route = held[0]["route"]
    assert isinstance(route, Route)
    route.fulfill(status=200, content_type="application/json", body=json.dumps(DETAIL2))

    expect(flow_text).to_contain_text("version: 9.9.9")
    expect(flow_text).not_to_contain_text("version: 1.0.0")
    expect(panel(page).get_by_role("status")).to_have_text(
        "The draft is saved as version 2. Your editor has unsaved changes."
    )
    load = panel(page).get_by_role("button", name="Load the draft", exact=True)
    expect(load).to_be_visible()

    load.click()
    expect(flow_text).to_contain_text("version: 1.0.0")
    expect(flow_text).not_to_contain_text("version: 9.9.9")
    expect(
        page.get_by_role("status").filter(has_text="Version 2 saved and validated.")
    ).to_be_visible()
    assert csp == []
    assert_accessible(page)
    assert_layout(page, 72)
````

## 1.2

Fix: `finish` says the closing sentence only after `placeDraft` put the draft in the editor (or when no draft was saved).
When the read fails, `placeDraft` shows the alert and holds the draft. The editor may be clean then, so the status is not
the held text of a dirty editor but `The draft is saved as version <n>. It could not be loaded.`, from a new function
`unreadText(row)` in `web/src/assist/rounds.ts`. `heldText` stays as it is.

`web/src/assist/failed-read.test.ts`:

````ts
/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { ApiRequestError } from "../api/client.ts";
import { assistErrorMessage } from "./messages.ts";

const PANEL_URL = new URL("./DescribePanel.tsx", import.meta.url);
const BROWSER_URL = new URL("../../../e2e/test_m10_assist_failed_read.py", import.meta.url);

const FIXED_ALERT = "Calls to models are not set up on this server. Ask an administrator.";

test("C-68df1786 A failed read of the draft never says it is in the editor", () => {
  const alert = assistErrorMessage(new ApiRequestError(503, "EGRESS_UNAVAILABLE", "sk-secret"));
  assert.equal(alert, FIXED_ALERT);
  assert.equal(alert.includes("sk-secret"), false);

  const panel = readFileSync(PANEL_URL, "utf8");
  const placeStart = panel.indexOf("const placeDraft =");
  const finishStart = panel.indexOf("const finish =", placeStart);
  const submitStart = panel.indexOf("const submit =", finishStart);
  assert.ok(placeStart >= 0 && finishStart > placeStart && submitStart > finishStart);

  const placeBody = panel.slice(placeStart, finishStart);
  const finishBody = panel.slice(finishStart, submitStart);
  const placeCall = finishBody.indexOf("placeDraft(");
  assert.ok(placeCall >= 0, "DescribePanel places the saved draft");

  const early = finishBody.slice(0, placeCall);
  const closingAt = early.indexOf("setClosing(");
  const noDraftAt = early.indexOf("withDraft === null || withDraft.draft === null");
  assert.ok(
    closingAt < 0 || (noDraftAt >= 0 && closingAt > noDraftAt),
    "DescribePanel does not say the draft is in the editor before the version read answers",
  );

  const catchAt = placeBody.indexOf("catch (error)");
  assert.ok(catchAt >= 0, "DescribePanel catches a failed version read");
  const catchBody = placeBody.slice(catchAt);
  const afterRead = finishBody.slice(placeCall);
  assert.ok(
    /setHeld\(/.test(catchBody) ||
      /await placeDraft\(withDraft\)[\s\S]{0,160}setHeld\(/.test(afterRead),
    "DescribePanel holds the draft so Load the draft shows when the read fails",
  );

  const browser = readFileSync(BROWSER_URL, "utf8");
  assert.ok(
    browser.includes('@pytest.mark.l4("C-68df1786")'),
    "the browser test carries the criterion",
  );
  for (const token of [FIXED_ALERT, "It is in the editor.", "Load the draft", "503"]) {
    assert.ok(browser.includes(token), `the browser test checks ${token}`);
  }
});
````

`e2e/test_m10_assist_failed_read.py`:

````python
"""FB-002: a failed read of the saved draft never says it is in the editor."""

import pytest
from playwright.sync_api import Page, expect

from conftest import assert_accessible, assert_layout, watch_csp
from test_m10_assist_panel import (
    D1,
    DETAIL2,
    DRAFT,
    FLOW,
    FLOW_ID,
    H2,
    ME,
    PEOPLE,
    RID,
    ROW1,
    ROW2,
    V1,
    V2,
    answer,
    open_editor,
    panel,
)

FIXED_ALERT = "Calls to models are not set up on this server. Ask an administrator."
V2_PATH = f"flows/{FLOW_ID}/versions/{H2.replace(':', '%3A')}"
SAVED = {**DETAIL2, "text": DRAFT.replace("version: 1.0.0", "version: 1.0.7")}


@pytest.mark.l4("C-68df1786")
def test_a_failed_read_of_the_draft_never_says_it_is_in_the_editor(page: Page) -> None:
    csp = watch_csp(page)
    page.set_viewport_size({"width": 1366, "height": 860})
    answer(page, "me", (200, ME))
    answer(page, "people", (200, PEOPLE))
    answer(page, f"flows/{FLOW_ID}", (200, FLOW))
    answer(page, f"flows/{FLOW_ID}/versions", (200, {"items": [V2, V1], "next_cursor": None}))
    reads = answer(
        page,
        V2_PATH,
        (503, {"error": {"code": "EGRESS_UNAVAILABLE", "message": "sk-secret"}}),
        (200, SAVED),
    )
    answer(page, "author-requests", (201, ROW1), method="POST")
    answer(page, f"author-requests/{RID}/rounds", (201, ROW2), method="POST")
    open_editor(page)
    panel(page).get_by_role("textbox", name="Describe the flow", exact=True).fill(D1)
    panel(page).get_by_role("button", name="Draft the flow", exact=True).click()

    alert = panel(page).get_by_role("alert")
    expect(alert).to_have_count(1)
    expect(alert).to_have_text(FIXED_ALERT)
    assert "sk-secret" not in page.content()
    expect(panel(page)).not_to_contain_text("It is in the editor.")
    expect(panel(page).get_by_role("status")).to_have_text(
        "The draft is saved as version 2. It could not be loaded."
    )
    flow_text = page.get_by_role("textbox", name="Flow text", exact=True)
    expect(flow_text).to_contain_text("version: 1.0.0")
    expect(flow_text).not_to_contain_text("version: 1.0.7")
    assert len(reads) == 1

    load = panel(page).get_by_role("button", name="Load the draft", exact=True)
    expect(load).to_be_visible()
    load.click()
    expect(flow_text).to_contain_text("version: 1.0.7")
    expect(flow_text).not_to_contain_text("version: 1.0.0")
    expect(alert).to_have_count(0)
    expect(panel(page).get_by_role("status")).to_have_text(
        "Draft ready: version 2 (validated). It is in the editor."
    )
    assert len(reads) == 2
    assert csp == []
    assert_accessible(page)
    assert_layout(page, 72)
````

## 1.3

Fix: the textarea has no `rows={1}` and the classes `field-sizing-content max-h-60 overflow-y-auto` next to `ui-input`. At
390 px the box beside the button is too narrow for its text, so the form is a column there and a row from `sm` up.

`web/src/assist/description-box.test.ts`:

````ts
/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

import { findInlineStyleUse } from "../kit/contrast.ts";

const WEB_SRC = new URL("../", import.meta.url);
const PANEL_URL = new URL("./DescribePanel.tsx", import.meta.url);
const BROWSER_URL = new URL("../../../e2e/test_m10_assist_description.py", import.meta.url);

function cssSources(dir: URL): string {
  let text = "";
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    // a folder needs its closing slash, or the names inside it resolve against its parent
    const url = new URL(entry.isDirectory() ? `${entry.name}/` : entry.name, dir);
    if (entry.isDirectory()) {
      text += cssSources(url);
    } else if (entry.name.endsWith(".css")) {
      text += readFileSync(url, "utf8") + "\n";
    }
  }
  return text;
}

test("C-49bdf4a3 The description box shows the whole of a short description", () => {
  const panel = readFileSync(PANEL_URL, "utf8");
  assert.deepEqual(findInlineStyleUse(panel), [], "DescribePanel holds no inline style");
  const textarea = panel.slice(panel.indexOf("<textarea"));
  assert.equal(
    /\brows=\{1\}/.test(textarea),
    false,
    "the description box is not fixed to one row",
  );

  const styles = cssSources(WEB_SRC);
  const growth =
    /field-sizing\s*:\s*content/.test(styles) ||
    /field-sizing-content/.test(panel) ||
    /rows=\{[^}]*description/.test(textarea);
  assert.ok(growth, "the description box grows with its text");
  const bounded = /max-height\s*:/.test(styles) || /max-h-(?:\d+|\[)/.test(panel);
  assert.ok(bounded, "the description box has a bounded height");
  const scrolls =
    /overflow(?:-y)?\s*:\s*(?:auto|scroll)/.test(styles) || /overflow-(?:y-)?auto/.test(panel);
  assert.ok(scrolls, "the description box scrolls after its cap");

  const browser = readFileSync(BROWSER_URL, "utf8");
  assert.ok(
    browser.includes('@pytest.mark.l4("C-49bdf4a3")'),
    "the browser test carries the criterion",
  );
  for (const token of ["1366", "390", "scrollHeight", "clientHeight", "MAX_FLOW_PAGE_PX"]) {
    assert.ok(browser.includes(token), `the browser test checks ${token}`);
  }
});
````

`e2e/test_m10_assist_description.py`:

````python
"""FB-003: the description box shows the whole of a short description."""

import pytest
from playwright.sync_api import Page, expect

from conftest import assert_accessible, assert_layout, watch_csp
from test_m10_assist_panel import (
    FLOW,
    FLOW_ID,
    ME,
    PEOPLE,
    V1,
    V2,
    answer,
    open_editor,
    panel,
)

DESCRIPTION = (
    "Draft a flow that checks every payment amount against the approved limit, "
    "reads the vendor record from the catalogue, and sends exceptions to an "
    "administrator for review before the payment is created."
)
MAX_FLOW_PAGE_PX = 3000


def box_metrics(page: Page) -> dict[str, int]:
    box = panel(page).get_by_role("textbox", name="Describe the flow", exact=True)
    return box.evaluate("el => ({ scroll: el.scrollHeight, client: el.clientHeight })")


@pytest.mark.l4("C-49bdf4a3")
def test_the_description_box_shows_the_whole_of_a_short_description(page: Page) -> None:
    assert 180 <= len(DESCRIPTION) <= 220
    csp = watch_csp(page)
    page.set_viewport_size({"width": 1366, "height": 860})
    answer(page, "me", (200, ME))
    answer(page, "people", (200, PEOPLE))
    answer(page, f"flows/{FLOW_ID}", (200, FLOW))
    answer(page, f"flows/{FLOW_ID}/versions", (200, {"items": [V2, V1], "next_cursor": None}))
    open_editor(page)

    box = panel(page).get_by_role("textbox", name="Describe the flow", exact=True)
    for width, height in ((1366, 860), (390, 844)):
        page.set_viewport_size({"width": width, "height": height})
        empty = box_metrics(page)
        assert 38 <= empty["client"] <= 44, f"empty box at {width}px is {empty}"
        assert empty["scroll"] <= empty["client"], f"empty box scrolls at {width}px: {empty}"
        assert page.evaluate("document.documentElement.scrollHeight") <= MAX_FLOW_PAGE_PX

        box.fill(DESCRIPTION)
        expect(box).to_have_value(DESCRIPTION)
        filled = box_metrics(page)
        assert filled["client"] > empty["client"], f"box did not grow at {width}px: {filled}"
        assert filled["scroll"] <= filled["client"], f"box scrolls at {width}px: {filled}"

        box.fill("")
        expect(box).to_have_value("")
        cleared = box_metrics(page)
        assert cleared["client"] == empty["client"], f"empty box changed at {width}px: {cleared}"
        assert cleared["scroll"] <= cleared["client"], f"empty box scrolls at {width}px: {cleared}"
        assert page.evaluate("document.documentElement.scrollHeight") <= MAX_FLOW_PAGE_PX

    assert csp == []
    assert_accessible(page)
    assert_layout(page, 72)
````

## 1.4

No production code changes: the test passes on the code of the base.

`e2e/test_m10_assist_stop_draft.py`:

````python
"""FB-004: Stop loads a saved draft whose text differs from the starter."""

import json
import re

import pytest
from playwright.sync_api import Page, Route, expect

from conftest import assert_accessible, assert_layout, watch_csp
from test_m10_assist_panel import (
    D1,
    DETAIL1,
    DRAFT,
    FLOW,
    FLOW_ID,
    H1,
    HOLD,
    ME,
    PEOPLE,
    RID,
    ROW1,
    ROW2,
    V1,
    answer,
    open_editor,
    panel,
)

SAVED = {**DETAIL1, "text": DRAFT.replace("version: 1.0.0", "version: 1.0.7")}


@pytest.mark.l4("C-b61f6e36")
def test_stop_loads_a_saved_draft_that_differs_from_the_starter(page: Page) -> None:
    csp = watch_csp(page)
    page.set_viewport_size({"width": 1366, "height": 860})
    answer(page, "me", (200, ME))
    answer(page, "people", (200, PEOPLE))
    answer(page, f"flows/{FLOW_ID}", (200, FLOW))
    answer(
        page,
        f"flows/{FLOW_ID}/versions",
        (200, {"items": [], "next_cursor": None}),
        (200, {"items": [V1], "next_cursor": None}),
    )
    reads = answer(
        page,
        f"flows/{FLOW_ID}/versions/{H1.replace(':', '%3A')}",
        (200, SAVED),
    )
    posts = answer(page, "author-requests", HOLD, method="POST")
    round_posts = answer(page, f"author-requests/{RID}/rounds", (201, ROW2), method="POST")
    open_editor(page)
    flow_text = page.get_by_role("textbox", name="Flow text", exact=True)
    expect(flow_text).to_contain_text("version: 1.0.0")
    panel(page).get_by_role("textbox", name="Describe the flow", exact=True).fill(D1)
    with page.expect_request(re.compile(r"/api/v1/author-requests(?:\?.*)?$")):
        panel(page).get_by_role("button", name="Draft the flow", exact=True).click()
    stop = panel(page).get_by_role("button", name="Stop", exact=True)
    expect(stop).to_be_visible()
    stop.click()
    route = posts[0]["route"]
    assert isinstance(route, Route)
    route.fulfill(status=201, content_type="application/json", body=json.dumps(ROW1))

    expect(panel(page).get_by_role("status")).to_have_text(
        "Stopped after round 1. The latest draft is saved as version 1."
    )
    expect(flow_text).to_contain_text("version: 1.0.7")
    expect(flow_text).not_to_contain_text("version: 1.0.0")
    assert len(reads) == 1
    assert len(posts) == 1
    assert len(round_posts) == 0
    assert csp == []
    assert_accessible(page)
    assert_layout(page, 72)
````
