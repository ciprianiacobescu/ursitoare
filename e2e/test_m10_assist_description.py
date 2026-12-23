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
