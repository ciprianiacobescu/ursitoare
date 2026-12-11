"""The M9 Profiles page and owner confirmations: mocked API answers, no sign-in.

The three tests prove the ADDED browser scenarios of add-web-llm-profiles
(test-plan-browser.md): the first profile and alias binding, a confirmation that
sends the shown head and reports a moved head, and the capability rules.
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

CSRF = "cs" + "rf_" + "a" * 38
EMPTY = (200, {"items": [], "next_cursor": None})


def ME(*caps: str) -> dict[str, object]:
    return {
        "user": {"id": "user-1", "displayName": "Carol Example", "email": None},
        "tenant": {"id": "tenant-1", "name": "E2E tenant", "reviewProfile": "solo"},
        "capabilities": list(caps),
        "csrfToken": CSRF,
    }


PROF = ME("read_registry", "edit_profile", "read_flow", "edit_flow")
NOEDIT = ME("read_registry", "edit_profile", "read_flow")
NOPROF = ME("read_registry", "read_flow", "edit_flow")


def L(*items: object) -> tuple[int, dict[str, object]]:
    return (200, {"items": list(items), "next_cursor": None})


def CL(*items: object) -> tuple[int, dict[str, object]]:
    return (200, {"items": list(items)})


def refused(status: int, code: str, **details: object) -> tuple[int, dict[str, object]]:
    return (status, {"error": {"code": code, "message": "m", "details": details}})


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
FLOWS = L({"flowId": "rf-1-core", "ownerTeam": "finance"}, {"flowId": "triage-reads", "ownerTeam": "finance"})


def SUM(aliases: object, latest: int) -> dict[str, object]:
    return {"name": "default", "aliases": aliases, "latestVersion": latest}


def VER(n: int, **over: object) -> dict[str, object]:
    view: dict[str, object] = {
        "version": n,
        "modelAlias": "haiku-fast",
        "params": {},
        "schemaRetries": 2,
        "onJournalMismatch": "fail",
        "notes": None,
        "createdBy": "u_carol",
        "createdAt": "2026-12-01T10:00:00.000000Z",
    }
    view.update(over)
    return view


def DET(versions: object, aliases: object) -> dict[str, object]:
    return {"name": "default", "versions": versions, "aliases": aliases}


def PROD(n: int) -> list[dict[str, object]]:
    return [{"alias": "production", "version": n}]


def CF(head: int) -> dict[str, object]:
    return {
        "kind": "profile",
        "ref": "default@production",
        "heldVersion": 1,
        "headVersion": head,
        "flags": ["guards_consequential"],
        "heldBy": "u_carol",
        "heldAt": "2026-12-01T10:00:00.000000Z",
    }


FB = {
    "name": "default",
    "alias": "production",
    "kind": "profile",
    "from": None,
    "to": 1,
    "authorityChange": False,
    "guardsConsequential": False,
    "affectedFlows": [],
}
MR = {
    "name": "default",
    "alias": "production",
    "kind": "profile",
    "from": 1,
    "to": 2,
    "authorityChange": False,
    "guardsConsequential": True,
    "affectedFlows": [
        {"flowId": "rf-1-core", "flags": ["guards_consequential"], "needsConfirmation": True, "diffHash": "adh1_a"},
        {"flowId": "triage-reads", "flags": [], "needsConfirmation": False, "diffHash": "adh1_b"},
    ],
}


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
@pytest.mark.l4("C-9ee3f7b3")
def test_an_admin_of_an_empty_tenant_creates_a_profile_and_binds_its_first_alias(page: Page) -> None:
    csp = start(page, PROF)
    answer(page, "models", L(HAIKU))
    answer(page, "flows", FLOWS)
    answer(page, "profiles", EMPTY, L(SUM([], 1)), L(SUM([], 2)), L(SUM(PROD(1), 2)))
    answer(
        page,
        "profiles/default",
        (200, DET([VER(1)], [])),
        (200, DET([VER(1), VER(2, params={"temperature": 0.2})], [])),
        (200, DET([VER(1), VER(2, params={"temperature": 0.2})], PROD(1))),
    )
    mk = answer(
        page,
        "profiles/default/versions",
        (201, {"name": "default", "version": 1}),
        (201, {"name": "default", "version": 2}),
        method="POST",
    )
    mv = answer(page, "profiles/default/aliases/production", (200, FB), method="PUT")

    page.goto("/admin/models/profiles")
    expect(page.get_by_role("heading", name="Profiles", exact=True, level=1)).to_be_visible()
    expect(page.get_by_role("link", name="Open models", exact=True)).to_have_attribute(
        "href", "/admin/models"
    )
    saved = region(page, "Saved profiles")
    expect(saved).to_contain_text("No profiles yet")
    new = form(page, "New profile")
    for label in ["Profile name", "Temperature", "Max tokens", "Schema retries", "Notes"]:
        expect(new.get_by_label(label, exact=True)).to_be_visible()
    alias = new.get_by_role("combobox", name="Model alias of this profile", exact=True)
    assert alias.locator("option").all_inner_texts() == ["Choose a model alias", "haiku-fast"]
    mismatch = new.get_by_role("combobox", name="On journal mismatch", exact=True)
    assert mismatch.locator("option").all_inner_texts() == [
        "Default (fail the run)",
        "Fail the run",
        "Call the provider live",
    ]
    pending = region(page, "Pending confirmations")
    flow = pending.get_by_role("combobox", name="Flow", exact=True)
    assert flow.locator("option").all_inner_texts() == [
        "Choose a flow",
        "rf-1-core",
        "triage-reads",
    ]

    new.get_by_label("Profile name", exact=True).fill("Bad Name")
    alias.select_option("haiku-fast")
    new.get_by_role("button", name="New profile", exact=True).click()
    under(new, "Profile name", "Use 1 to 64 characters")
    assert len(mk) == 0

    new.get_by_label("Profile name", exact=True).fill("default")
    new.get_by_label("Temperature", exact=True).fill("3")
    new.get_by_role("button", name="New profile", exact=True).click()
    under(new, "Temperature", "Enter a number from 0 to 2")
    assert len(mk) == 0

    new.get_by_label("Temperature", exact=True).fill("")
    new.get_by_role("button", name="New profile", exact=True).click()
    expect(saved.get_by_role("status")).to_contain_text("Profile default created with version 1.")
    default_row = saved.get_by_role("row").filter(has_text="default")
    expect(default_row).to_contain_text("none")
    expect(default_row).to_contain_text("Version 1")
    assert len(mk) == 1
    assert mk[0]["body"] == {"modelAlias": "haiku-fast"}

    saved.get_by_role("link", name="default", exact=True).click()
    panel = region(page, "Profile default")
    versions = region(page, "Profile versions")
    first = versions.get_by_role("row").filter(has_text="haiku-fast")
    for text in ["1", "defaults", "2", "fail", "none"]:
        expect(first).to_contain_text(text)
    save = form(page, "Save version")
    expect(save.get_by_role("combobox", name="Model alias of this profile", exact=True)).to_have_value(
        "haiku-fast"
    )
    move = form(page, "Move alias")
    expect(move.get_by_label("Alias", exact=True)).to_be_visible()
    expect(move.get_by_label("Version", exact=True)).to_be_visible()

    save.get_by_label("Temperature", exact=True).fill("0.2")
    save.get_by_role("button", name="Save version", exact=True).click()
    expect(panel.get_by_role("status")).to_contain_text("Version 2 saved.")
    second = versions.get_by_role("row").filter(has_text="temperature 0.2")
    expect(second).to_contain_text("2")
    expect(second).to_contain_text("haiku-fast")
    assert len(mk) == 2
    assert mk[1]["body"] == {"modelAlias": "haiku-fast", "params": {"temperature": 0.2}}
    assert _header(mk[1], "Idempotency-Key")

    move.get_by_label("Alias", exact=True).fill("production")
    move.get_by_label("Version", exact=True).fill("1")
    move.get_by_role("button", name="Move alias", exact=True).click()
    expect(panel.get_by_role("status")).to_contain_text(
        "Bound default@production to version 1 (first binding). It takes effect at once."
    )
    expect(panel.get_by_role("list", name="Affected flows", exact=True)).to_contain_text(
        "No flow is affected."
    )
    expect(saved.get_by_role("row").filter(has_text="default")).to_contain_text(
        "production: version 1"
    )
    assert len(mv) == 1
    assert mv[0]["body"] == {"version": 1}

    both(page, "profiles-first")
    assert csp == []


@pytest.mark.milestone("M9")
@pytest.mark.l4("C-8e23f0e0")
def test_a_confirmation_sends_the_shown_head_and_a_moved_head_is_reported(page: Page) -> None:
    csp = start(page, PROF)
    answer(page, "models", L(HAIKU))
    answer(page, "flows", FLOWS)
    answer(page, "profiles", L(SUM(PROD(1), 2)))
    answer(page, "profiles/default", (200, DET([VER(1), VER(2)], PROD(1))))
    mv = answer(page, "profiles/default/aliases/production", (200, MR), method="PUT")
    cf = answer(
        page,
        "flows/rf-1-core/llm-confirmations",
        CL(CF(2)),
        CL(CF(3)),
        CL(),
    )
    cp = answer(
        page,
        "flows/rf-1-core/llm-confirmations",
        refused(409, "IN_USE", reason="head_moved"),
        refused(403, "FORBIDDEN", decisionId="dec_1"),
        (200, {"kind": "profile", "ref": "default@production", "from": 1, "to": 3}),
        method="POST",
    )
    pending = region(page, "Pending confirmations")

    page.goto("/admin/models/profiles?profile=default")
    move = form(page, "Move alias")
    move.get_by_label("Alias", exact=True).fill("production")
    move.get_by_label("Version", exact=True).fill("2")
    move.get_by_role("button", name="Move alias", exact=True).click()
    panel = region(page, "Profile default")
    expect(panel.get_by_role("status")).to_contain_text("Moved default@production from version 1 to 2.")
    flows = panel.get_by_role("list", name="Affected flows", exact=True)
    expect(flows).to_contain_text("rf-1-core: guards_consequential, needs confirmation")
    expect(flows).to_contain_text("triage-reads: no flags")
    expect(
        page.get_by_text(
            "This change needs the owner team to confirm it before rf-1-core uses it.", exact=True
        )
    ).to_have_count(1)
    review = panel.get_by_role("link", name="Review rf-1-core", exact=True)
    expect(review).to_have_attribute(
        "href", "/admin/models/profiles?profile=default&flow=rf-1-core"
    )
    assert len(mv) == 1
    assert mv[0]["body"] == {"version": 2}

    review.click()
    expect(pending.get_by_role("combobox", name="Flow", exact=True)).to_have_value("rf-1-core")
    row = pending.get_by_role("row").filter(has_text="default@production")
    for text in [
        "Profile default@production",
        "Version 1",
        "Version 2",
        "guards_consequential",
        "u_carol",
    ]:
        expect(row).to_contain_text(text)
    expect(panel.get_by_role("status")).to_contain_text("Moved default@production from version 1 to 2.")
    button = row.get_by_role("button", name="Confirm for rf-1-core", exact=True)
    expect(button).to_have_accessible_description(re.compile(r"Profile default@production"))
    assert len(cf) == 1

    button.click()
    dialog = page.get_by_role("dialog")
    expect(dialog).to_be_visible()
    expect(
        dialog.get_by_role("heading", name="Confirm default@production for rf-1-core", exact=True)
    ).to_be_visible()
    expect(dialog).to_contain_text(
        "rf-1-core keeps version 1 until you confirm. Confirming moves it to version 2. Flags: guards_consequential."
    )

    dialog.get_by_role("button", name="Cancel", exact=True).click()
    expect(page.get_by_role("dialog")).to_have_count(0)
    assert len(cp) == 0

    button.click()
    page.get_by_role("button", name="Confirm version 2", exact=True).click()
    expect(pending.get_by_role("alert")).to_have_count(1)
    expect(pending.get_by_role("alert")).to_contain_text(
        "The change moved after you reviewed it. The list now shows the new state; review it and confirm again."
    )
    expect(pending.get_by_role("row").filter(has_text="default@production")).to_contain_text(
        "Version 3"
    )
    assert len(cp) == 1
    assert cp[0]["body"] == {"kind": "profile", "ref": "default@production", "to": 2}
    assert len(cf) == 2

    button.click()
    page.get_by_role("button", name="Confirm version 3", exact=True).click()
    expect(pending.get_by_role("alert")).to_contain_text("Decision id: dec_1")
    expect(pending.get_by_role("row").filter(has_text="default@production")).to_contain_text(
        "Version 3"
    )
    assert len(cp) == 2
    assert cp[1]["body"] == {"kind": "profile", "ref": "default@production", "to": 3}
    assert len(cf) == 2

    button.click()
    page.get_by_role("button", name="Confirm version 3", exact=True).click()
    expect(pending.get_by_role("status")).to_contain_text(
        "Confirmed default@production for rf-1-core: it now uses version 3."
    )
    expect(pending).to_contain_text("Nothing waits for this flow")
    assert len(cp) == 3
    assert cp[2]["body"] == {"kind": "profile", "ref": "default@production", "to": 3}
    assert len(cf) == 3

    both(page, "profiles-confirm")
    assert csp == []


@pytest.mark.milestone("M9")
@pytest.mark.l4("C-6b891688")
@pytest.mark.parametrize("variant", ["full", "noedit", "noprof"])
def test_the_profiles_page_needs_edit_profile_and_the_confirm_button_needs_edit_flow(
    page: Page, variant: str
) -> None:
    csp = start(page, {"full": PROF, "noedit": NOEDIT, "noprof": NOPROF}[variant])
    answer(page, "models", L(HAIKU))
    answer(page, "flows", FLOWS)
    answer(page, "profiles", L(SUM(PROD(1), 2)))
    answer(page, "profiles/default", (200, DET([VER(1), VER(2)], PROD(1))))
    answer(page, "flows/rf-1-core/llm-confirmations", CL(CF(2)))

    page.goto("/admin/models/profiles?profile=default&flow=rf-1-core")
    pending = region(page, "Pending confirmations")
    if variant == "noprof":
        alerts = page.get_by_role("alert")
        expect(alerts).to_have_count(1)
        expect(alerts).to_contain_text("You are not allowed to do this.")
        expect(page.get_by_role("heading", name="Profiles", exact=True, level=1)).to_have_count(0)
        expect(form(page, "New profile")).to_have_count(0)
    else:
        expect(region(page, "Profile list")).to_be_visible()
        expect(form(page, "New profile")).to_be_visible()
        panel = region(page, "Profile default")
        expect(form(page, "Save version")).to_be_visible()
        expect(form(page, "Move alias")).to_be_visible()
        expect(panel).to_be_visible()
        if variant == "full":
            expect(
                pending.get_by_role("button", name="Confirm for rf-1-core", exact=True)
            ).to_be_visible()
            both(page, "profiles-full")
        else:
            expect(
                pending.get_by_role("row").filter(has_text="default@production")
            ).to_be_visible()
            expect(
                pending.get_by_role("button", name="Confirm for rf-1-core", exact=True)
            ).to_have_count(0)
    assert csp == []
