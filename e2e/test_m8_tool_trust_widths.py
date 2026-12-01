"""The trust tables keep their controls wide enough to read at 1366x860 and 390x844 (C-9d536467)."""

import json
import re

import pytest
from playwright.sync_api import Locator, Page, expect

from conftest import assert_layout, login, watch_csp
from test_m8_tool_trust import DOCJ, EMPTY, answer as answer_register, start
from test_m8_tool_trust_review import DET, S, T, answer as answer_review, mcp

MIN_WIDTH = 128


def assert_wide(locator: Locator, what: str) -> None:
    expect(locator).to_be_visible()
    found = locator.evaluate("el => el.getBoundingClientRect().width")
    assert found >= MIN_WIDTH, f"{what} is {found}px wide, less than {MIN_WIDTH}px"


def assert_comboboxes_wide(page: Page, prefix: str) -> None:
    controls = page.get_by_role("combobox", name=re.compile("^" + re.escape(prefix)))
    count = controls.count()
    assert count > 0, f"the table holds {prefix.strip().lower()} controls"
    for index in range(count):
        assert_wide(controls.nth(index), prefix.strip())


@pytest.mark.milestone("M8")
@pytest.mark.l4("C-9d536467")
def test_register_operation_controls_keep_a_readable_minimum_width(page: Page) -> None:
    csp = start(page)

    def op(operation_id: str, method: str, path: str) -> dict[str, object]:
        return {
            "operationId": operation_id,
            "method": method,
            "path": path,
            "name": None,
            "excluded": None,
        }

    preview = {
        "version": "3.0",
        "basePath": "/v1",
        "operations": [
            op("createPayment", "POST", "/payments"),
            op("listVendors", "GET", "/vendors"),
        ],
    }
    answer_register(page, "tool-servers", EMPTY)
    answer_register(page, "credentials", EMPTY)
    answer_register(page, "tool-registrations/openapi/preview", (200, preview), method="POST")

    page.goto("/admin/tool-servers/new")
    page.get_by_role("radio", name="OpenAPI document", exact=True).check()
    page.get_by_label("Server id", exact=True).fill("ledger")
    page.get_by_label("Origin", exact=True).fill("https://tools.fake.test")
    page.get_by_label("OpenAPI document (JSON)", exact=True).fill(json.dumps(DOCJ))
    page.get_by_role("button", name="Preview operations", exact=True).click()

    table = page.get_by_role("table", name="Operations", exact=True)
    expect(table).to_be_visible()
    expect(table.get_by_role("row")).to_have_count(3)
    for viewport in ({"width": 1366, "height": 860}, {"width": 390, "height": 844}):
        page.set_viewport_size(viewport)
        for prefix in ("Effect of ", "Data class of "):
            assert_comboboxes_wide(page, prefix)
        assert_layout(page)
    assert csp == []


@pytest.mark.milestone("M8")
@pytest.mark.l4("C-9d536467")
def test_tool_settings_controls_keep_a_readable_minimum_width(
    page: Page, fresh_state: None, users: dict[str, dict[str, str]]
) -> None:
    page.set_viewport_size({"width": 1366, "height": 860})
    csp = watch_csp(page)
    answer_review(page, "tool-servers", EMPTY)
    answer_review(page, "credentials", EMPTY)

    find_vendor = T(
        "find_vendor",
        "read",
        mcp("find_vendor", "structured"),
        untrusted_result=False,
        data_class="private",
    )
    log_note = T("log_note", "write", mcp("log_note", "text"), unsafe_to_retry=False)
    pending = S(find_vendor, log_note)
    answer_review(page, "tool-servers/crm", (200, DET("drifted", pending, pending)))

    login(page, users["carol"])
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto("/admin/tool-servers?server=crm")

    settings = page.get_by_role("table", name="Tool settings", exact=True)
    expect(settings).to_be_visible()
    names = settings.get_by_role("textbox", name=re.compile(r"^Tool name of "))
    effects = settings.get_by_role("combobox", name=re.compile(r"^Effect of "))
    datas = settings.get_by_role("combobox", name=re.compile(r"^Data class of "))
    expect(names).to_have_count(2)
    expect(effects).to_have_count(2)
    expect(datas).to_have_count(2)
    for locator, what in ((names, "Tool name"), (effects, "Effect"), (datas, "Data class")):
        for index in range(locator.count()):
            assert_wide(locator.nth(index), what)
    assert_layout(page)
    assert csp == []
