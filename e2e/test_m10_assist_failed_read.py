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
        "The draft is saved as version 2. Your editor has unsaved changes."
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
