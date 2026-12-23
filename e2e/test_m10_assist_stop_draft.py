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
