"""The M9 Models page Alias grants section: mocked answers, no sign-in.

The two tests prove the ADDED browser scenarios of add-web-llm-grants
(test-plan-browser.md): a role and a user grant created, a revocation and the
deploy state of each row, and the capabilities that show the section.
"""

import json
import os
import re
from pathlib import Path

import pytest
from playwright.sync_api import Locator, Page, Route, expect

from conftest import assert_accessible, assert_layout, watch_csp

_REPO_ROOT = Path(__file__).resolve().parent.parent
VISUAL_DIR = Path(os.environ.get("E2E_VISUAL_DIR") or (_REPO_ROOT / ".l4-out" / "visual"))

CSRF = "csrf_" + "a" * 38
EMPTY = (200, {"items": [], "next_cursor": None})


def ME(*caps: str) -> dict[str, object]:
    return {
        "user": {"id": "user-1", "displayName": "Carol Example", "email": None},
        "tenant": {"id": "tenant-1", "name": "E2E tenant", "reviewProfile": "solo"},
        "capabilities": list(caps),
        "csrfToken": CSRF,
    }


EDITOR = ME("read_registry", "manage_credentials", "edit_profile")
ADMIN = ME("read_registry", "manage_credentials", "edit_profile", "deploy_policy")
NOREAD = ME("edit_profile", "deploy_policy")


def L(*items: object) -> tuple[int, dict[str, object]]:
    return (200, {"items": list(items), "next_cursor": None})


C1 = {
    "id": "claude",
    "kind": "anthropic",
    "origin": "https://api.anthropic.com",
    "local": False,
    "region": "us",
    "state": "active",
    "noKeyNeeded": False,
    "credential": None,
}

HAIKU = {
    "alias": "haiku-fast",
    "currentVersion": 1,
    "providerId": "claude",
    "region": "us",
    "model": "claude-haiku",
    "snapshot": "claude-haiku-2026-12-01",
    "price": {"inputMicrosPerMtok": 1000000, "outputMicrosPerMtok": 5000000, "currency": "USD"},
    "retireOn": None,
    "versions": 5,
    "updatedBy": "u_carol",
    "updatedAt": "2026-12-01T10:00:00.000000Z",
}


def GR(n: int, **over: object) -> dict[str, object]:
    record: dict[str, object] = {
        "id": f"alias_grant_{n:012d}",
        "subject": {"kind": "role", "role": "author"},
        "modelAlias": "haiku-fast",
        "state": "active",
        "createdBy": "u_carol",
        "createdAt": "2026-12-01T10:00:00.000000Z",
        "revokedAt": None,
        "deployed": False,
    }
    record.update(over)
    return record


def _request_body(request: object) -> object:
    data = getattr(request, "post_data")
    if data is None:
        return None
    try:
        return json.loads(data)
    except json.JSONDecodeError:
        return data


def _header(hit: dict[str, object], name: str) -> str | None:
    headers = hit["headers"]
    if not isinstance(headers, dict):
        return None
    for key, value in headers.items():
        if isinstance(key, str) and key.lower() == name.lower():
            return value
    return None


def answer(page: Page, path: str, *replies: object, method: str = "GET") -> list[dict[str, object]]:
    pattern = re.compile(rf"/api/v1/{re.escape(path)}(?:\?.*)?$")
    hits: list[dict[str, object]] = []

    def handler(route: Route) -> None:
        if route.request.method.upper() != method:
            route.fallback()
            return
        hits.append({"headers": route.request.headers, "body": _request_body(route.request)})
        reply = replies[min(len(hits) - 1, len(replies) - 1)]
        status, body = reply
        route.fulfill(status=status, content_type="application/json", body=json.dumps(body))

    page.route(pattern, handler)
    return hits


def region(page: Page, name: str):
    return page.get_by_role("region", name=name, exact=True)


def form(page: Page, name: str):
    return page.get_by_role("form", name=name, exact=True)


def start(page: Page, me: dict[str, object]) -> list[str]:
    csp = watch_csp(page)
    page.set_viewport_size({"width": 1366, "height": 860})
    answer(page, "me", (200, me))
    return csp


def checked(page: Page) -> None:
    assert_layout(page)
    assert_accessible(page)


def under(scope: Locator, label: str, text: str) -> None:
    expect(scope.get_by_label(label, exact=True)).to_have_accessible_description(
        re.compile(re.escape(text))
    )


def shot(page: Page, name: str) -> None:
    VISUAL_DIR.mkdir(parents=True, exist_ok=True)
    size = page.viewport_size or {"width": 1366, "height": 860}
    target = VISUAL_DIR / f"m9-{name}-{size['width']}x{size['height']}.png"
    page.screenshot(full_page=True, path=str(target))
    assert target.stat().st_size > 0


def both(page: Page, name: str) -> None:
    checked(page)
    shot(page, name)
    page.set_viewport_size({"width": 390, "height": 844})
    checked(page)
    shot(page, name)


@pytest.mark.milestone("M9")
@pytest.mark.l4("C-fc0964f4")
def test_a_grant_is_created_for_a_role_and_a_user_revoked_and_deployed(page: Page) -> None:
    csp = start(page, ADMIN)
    answer(page, "llm-providers", L(C1))
    answer(page, "models", L(HAIKU))
    user = GR(2, subject={"kind": "user", "userId": "u_alice"}, modelAlias="opus-big")
    revoked = GR(1, state="revoked", revokedAt="2026-12-01T11:00:00.000000Z")
    mg = answer(
        page,
        "model-grants",
        EMPTY,
        L(GR(1)),
        L(GR(1), user),
        L({**GR(1), "deployed": True}, user),
        L(revoked, user),
        L({**revoked, "deployed": True}, {**user, "deployed": True}),
    )
    mk = answer(page, "model-grants", (201, GR(1)), (201, user), method="POST")
    rv = answer(
        page,
        "model-grants/alias_grant_000000000001/revoke",
        (200, revoked),
        method="POST",
    )

    page.goto("/admin/models")

    sec = region(page, "Alias grants")
    expect(sec).to_contain_text("No alias grants")
    expect(sec).to_contain_text("A grant takes effect at the next policy deploy.")
    expect(sec).to_contain_text("Waiting for deploy: 0")
    expect(sec.get_by_role("link", name="Open policies", exact=True)).to_have_attribute(
        "href", "/admin/policies"
    )
    add = form(page, "Create grant")
    grant_to = add.get_by_role("combobox", name="Grant to", exact=True)
    expect(grant_to).to_be_visible()
    assert grant_to.locator("option").all_inner_texts() == ["Role", "User"]
    expect(add.get_by_label("Role", exact=True)).to_be_visible()
    under(add, "Role", "such as author")
    expect(add.get_by_label("Model alias", exact=True)).to_be_visible()
    under(add, "Model alias", "such as haiku-fast")
    expect(add.get_by_label("User", exact=True)).to_have_count(0)

    add.get_by_label("Role", exact=True).fill("Bad Role")
    add.get_by_label("Model alias", exact=True).fill("haiku-fast")
    add.get_by_role("button", name="Create grant", exact=True).click()
    under(add, "Role", "Enter a role name")
    assert len(mk) == 0

    add.get_by_label("Role", exact=True).fill("author")
    add.get_by_role("button", name="Create grant", exact=True).click()
    row = sec.get_by_role("row").filter(has_text="alias_grant_000000000001")
    expect(row).to_contain_text("Role author")
    expect(row).to_contain_text("haiku-fast")
    expect(row).to_contain_text("Active, waiting for deploy")
    expect(sec).to_contain_text("Waiting for deploy: 1")
    expect(sec.get_by_role("status")).to_contain_text("Grant created.")
    expect(add.get_by_label("Role", exact=True)).to_have_value("")
    expect(add.get_by_label("Model alias", exact=True)).to_have_value("")
    assert len(mk) == 1
    assert mk[0]["body"] == {
        "subject": {"kind": "role", "role": "author"},
        "modelAlias": "haiku-fast",
    }
    assert _header(mk[0], "Idempotency-Key")

    grant_to.select_option(label="User")
    expect(add.get_by_label("Role", exact=True)).to_have_count(0)
    add.get_by_label("User", exact=True).fill("u_alice")
    add.get_by_label("Model alias", exact=True).fill("opus-big")
    add.get_by_role("button", name="Create grant", exact=True).click()
    second = sec.get_by_role("row").filter(has_text="alias_grant_000000000002")
    expect(second).to_contain_text("User u_alice")
    expect(second).to_contain_text("opus-big")
    expect(second).to_contain_text("Active, waiting for deploy")
    expect(sec).to_contain_text("Waiting for deploy: 2")
    assert len(mk) == 2
    assert mk[1]["body"] == {
        "subject": {"kind": "user", "userId": "u_alice"},
        "modelAlias": "opus-big",
    }

    page.goto("/admin/models")
    first = sec.get_by_role("row").filter(has_text="alias_grant_000000000001")
    second = sec.get_by_role("row").filter(has_text="alias_grant_000000000002")
    expect(first).to_contain_text("Active, deployed")
    expect(second).to_contain_text("Active, waiting for deploy")
    expect(sec).to_contain_text("Waiting for deploy: 1")
    expect(first.get_by_role("button", name="Revoke", exact=True)).to_have_accessible_description(
        "alias_grant_000000000001"
    )
    expect(second.get_by_role("button", name="Revoke", exact=True)).to_have_accessible_description(
        "alias_grant_000000000002"
    )
    assert len(mg) == 4

    first.get_by_role("button", name="Revoke", exact=True).click()
    revoked_row = sec.get_by_role("row").filter(has_text="alias_grant_000000000001")
    expect(revoked_row).to_contain_text("Revoked, still in force until the next deploy")
    expect(revoked_row.get_by_role("button", name="Revoke", exact=True)).to_have_count(0)
    expect(second.get_by_role("button", name="Revoke", exact=True)).to_have_count(1)
    expect(sec).to_contain_text("Waiting for deploy: 2")
    expect(sec.get_by_role("status")).to_contain_text("Grant revoked.")
    assert len(rv) == 1
    assert rv[0]["body"] == {}

    page.goto("/admin/models")
    expect(sec.get_by_role("row").filter(has_text="alias_grant_000000000001")).to_contain_text(
        "Revoked"
    )
    expect(sec.get_by_role("row").filter(has_text="alias_grant_000000000002")).to_contain_text(
        "Active, deployed"
    )
    expect(sec).to_contain_text("Waiting for deploy: 0")
    assert len(mg) == 6

    both(page, "models-grants")
    assert csp == []


@pytest.mark.milestone("M9")
@pytest.mark.l4("C-8d6ed0d4")
@pytest.mark.parametrize(
    ("variant", "me"),
    [("editor", EDITOR), ("noread", NOREAD), ("admin", ADMIN)],
)
def test_the_grants_section_needs_deploy_policy_and_read_registry(
    page: Page, variant: str, me: dict[str, object]
) -> None:
    csp = start(page, me)
    answer(page, "llm-providers", L(C1))
    answer(page, "models", L(HAIKU))
    mg = answer(page, "model-grants", EMPTY)

    page.goto("/admin/models")
    expect(page.get_by_role("link", name="Open profiles", exact=True)).to_be_visible()

    sec = region(page, "Alias grants")
    if variant == "admin":
        expect(sec).to_be_visible()
        expect(sec).to_contain_text("No alias grants")
        expect(form(page, "Create grant")).to_be_visible()
        assert len(mg) == 1
        both(page, "models-grants-empty")
    else:
        expect(sec).to_have_count(0)
        assert len(mg) == 0

    assert csp == []
