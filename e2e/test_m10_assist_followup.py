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
