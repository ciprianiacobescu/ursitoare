# l4: generated test (l4/generated-test@1); rewritten by the harness
import json
import os

import pytest
from playwright.sync_api import Page, expect

from conftest import login

BASE = os.environ["L4_E2E_BASE_URL"]


def _mock_me(page: Page, capabilities: list[str]) -> None:
    page.unroute("**/api/v1/me")

    def handler(route):
        response = route.fetch()
        try:
            body = response.json()
        except Exception:
            body = {}
        body["capabilities"] = capabilities
        route.fulfill(
            status=200,
            content_type="application/json",
            body=json.dumps(body),
        )

    page.route("**/api/v1/me", handler)


@pytest.mark.l4("C-3f0f69a0")
def test_models_follows_capabilities(page: Page, users, fresh_state, e2e_profile: str) -> None:
    user = next(iter(users.values()))
    login(page, user)

    models_link = page.get_by_role("link", name="Models", exact=True)

    # 1: edit_profile + manage_credentials -> link and register form
    _mock_me(page, ["edit_profile", "manage_credentials"])
    page.goto(BASE + "/admin/models")
    providers = page.get_by_role("region", name="Providers", exact=True)
    expect(models_link).to_be_visible()
    expect(page.get_by_role("heading", name="Models").first).to_be_visible()
    expect(providers.get_by_role("textbox").first).to_be_visible()

    # 2: edit_profile only -> table, no provider forms
    _mock_me(page, ["edit_profile"])
    page.goto(BASE + "/admin/models")
    expect(models_link).to_be_visible()
    expect(page.get_by_role("heading", name="Models").first).to_be_visible()
    if e2e_profile == "stack":
        # The stack seeds no provider: the list is the empty state, not a table.
        empty = providers.get_by_role("group", name="Provider list", exact=True)
        expect(empty.get_by_role("heading", name="No providers", exact=True)).to_be_visible()
    else:
        expect(providers.get_by_role("table", name="Provider list", exact=True)).to_be_visible()
    expect(providers.get_by_role("textbox")).to_have_count(0)
    expect(providers.get_by_role("combobox")).to_have_count(0)

    # 3: neither -> no link, an alert
    _mock_me(page, [])
    page.goto(BASE + "/admin/models")
    expect(page.get_by_role("alert").first).to_be_visible()
    expect(models_link).to_have_count(0)
