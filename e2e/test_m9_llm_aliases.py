"""The M9 Models page aliases and region change: mocked API answers, no sign-in.

The four tests prove the ADDED browser scenarios of add-web-llm-models
(test-plan-browser.md): the alias add reads its provider's region, aliases need
edit_profile while the region form needs manage_credentials, a region change
waits for its dialog, and an alias gets a version and moves.
"""

import json
import os
import re
from pathlib import Path

import pytest
from playwright.sync_api import Page, Route, expect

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


FULL = ME("read_registry", "manage_credentials", "edit_profile")
EDIT = ME("read_registry", "edit_profile")


def PV(id: str, kind: str, origin: str, region: str, **over: object) -> dict[str, object]:
    record: dict[str, object] = {
        "id": id,
        "kind": kind,
        "origin": origin,
        "local": False,
        "region": region,
        "state": "active",
        "noKeyNeeded": False,
        "registeredBy": "u_carol",
        "registeredAt": "2026-12-01T10:00:00.000000Z",
        "credential": None,
    }
    record.update(over)
    return record


def CRED(version: int) -> dict[str, object]:
    return {
        "id": "cred_1",
        "authScheme": "API_KEY_HEADER",
        "headerName": "x-api-key",
        "keyVersion": version,
        "rotatedAt": None,
    }


def L(*items: object) -> tuple[int, dict[str, object]]:
    return (200, {"items": list(items), "next_cursor": None})


def refused(status: int, code: str, **details: object) -> tuple[int, dict[str, object]]:
    return (status, {"error": {"code": code, "message": "m", "details": details}})


C1 = PV("claude", "anthropic", "https://api.anthropic.com", "us", credential=CRED(1))
C1EU = PV("claude", "anthropic", "https://api.anthropic.com", "eu", credential=CRED(1))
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
RR = {
    "providerId": "claude",
    "from": "us",
    "to": "eu",
    "authorityChange": True,
    "affectedFlows": [
        {"flowId": "rf-1-core", "flags": ["widens_residency"], "diffHash": "adh1_abc"},
        {"flowId": "triage-reads", "flags": [], "diffHash": "adh1_def"},
    ],
}
MR = {
    "name": "haiku-fast",
    "alias": "haiku-fast",
    "kind": "model_alias",
    "from": 1,
    "to": 6,
    "authorityChange": True,
    "guardsConsequential": False,
    "affectedFlows": [
        {
            "flowId": "rf-1-core",
            "flags": ["widens_residency"],
            "needsConfirmation": True,
            "diffHash": "adh1_a",
        },
        {
            "flowId": "triage-reads",
            "flags": [],
            "needsConfirmation": False,
            "diffHash": "adh1_b",
        },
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


def shot(page: Page, name: str) -> None:
    VISUAL_DIR.mkdir(parents=True, exist_ok=True)
    size = page.viewport_size or {"width": 1366, "height": 860}
    target = VISUAL_DIR / f"m9-models-{name}-{size['width']}x{size['height']}.png"
    page.screenshot(full_page=True, path=str(target))
    assert target.stat().st_size > 0


def both(page: Page, name: str) -> None:
    checked(page)
    shot(page, name)
    page.set_viewport_size({"width": 390, "height": 844})
    checked(page)
    shot(page, name)


@pytest.mark.milestone("M9")
@pytest.mark.l4("C-23b5ca6e")
def test_an_admin_adds_an_alias_and_its_row_shows_the_provider_region(page: Page) -> None:
    csp = start(page, FULL)
    answer(page, "llm-providers", L(C1))
    answer(page, "models", EMPTY, L(HAIKU))
    mk = answer(page, "models", (201, {**HAIKU, "firstBinding": []}), method="POST")

    page.goto("/admin/models")

    aliases = region(page, "Model aliases")
    expect(aliases.get_by_role("group", name="Model alias list", exact=True)).to_contain_text(
        "No model aliases"
    )
    add = form(page, "Add model alias")
    for label in [
        "Alias name",
        "Model",
        "Snapshot",
        "Input price per million tokens (micro units)",
        "Output price per million tokens (micro units)",
        "Currency",
        "Retires on",
    ]:
        expect(add.get_by_label(label, exact=True)).to_be_visible()
    expect(add.get_by_label("Currency", exact=True)).to_have_value("USD")
    provider = add.get_by_role("combobox", name="Provider", exact=True)
    expect(provider).to_be_visible()
    expect(provider.locator("option")).to_have_count(2)
    assert provider.locator("option").all_inner_texts() == ["Choose a provider", "claude"]
    expect(page.get_by_role("link", name="Open profiles", exact=True)).to_have_attribute(
        "href", "/admin/models/profiles"
    )

    add.get_by_label("Alias name", exact=True).fill("haiku-fast")
    provider.select_option("claude")
    add.get_by_label("Model", exact=True).fill("claude-haiku")
    add.get_by_label("Snapshot", exact=True).fill("claude-haiku-2026-12-01")
    add.get_by_label("Input price per million tokens (micro units)", exact=True).fill("1000000")
    add.get_by_label("Output price per million tokens (micro units)", exact=True).fill("5000000")
    add.get_by_role("button", name="Add model alias", exact=True).click()

    expect(add.get_by_label("Region", exact=True)).to_have_count(0)
    expect(
        page.get_by_text("Region of this alias comes from its provider.", exact=True)
    ).to_be_visible()
    expect(aliases.get_by_role("status")).to_contain_text("Model alias added.")

    row = aliases.get_by_role("row").filter(has_text="haiku-fast")
    expect(row).to_contain_text("1 of 5")
    expect(row).to_contain_text("claude")
    expect(row).to_contain_text("us")
    expect(row).to_contain_text("claude-haiku")

    assert len(mk) == 1
    assert mk[0]["body"] == {
        "alias": "haiku-fast",
        "providerId": "claude",
        "model": "claude-haiku",
        "snapshot": "claude-haiku-2026-12-01",
        "price": {
            "inputMicrosPerMtok": 1000000,
            "outputMicrosPerMtok": 5000000,
            "currency": "USD",
        },
    }

    both(page, "alias")
    assert csp == []


@pytest.mark.milestone("M9")
@pytest.mark.l4("C-5d967ac2")
@pytest.mark.parametrize("variant", ["full", "edit"])
def test_aliases_need_edit_profile_and_the_region_form_needs_manage_credentials(
    page: Page, variant: str
) -> None:
    csp = start(page, FULL if variant == "full" else EDIT)
    answer(page, "llm-providers", L(C1))
    answer(page, "models", L(HAIKU))

    page.goto("/admin/models")
    expect(form(page, "Add model alias")).to_be_visible()
    page.get_by_role("link", name="claude", exact=True).click()

    if variant == "full":
        expect(form(page, "Provider region")).to_be_visible()
        expect(page.get_by_role("button", name="Change region", exact=True)).to_be_visible()
        page.goto("/admin/models?alias=nope")
        expect(page.get_by_text("No model alias has that name.", exact=True)).to_be_visible()
    else:
        expect(form(page, "Provider region")).to_have_count(0)
        expect(page.get_by_role("button", name="Change region", exact=True)).to_have_count(0)

    assert csp == []


@pytest.mark.milestone("M9")
@pytest.mark.l4("C-28a20897")
def test_a_region_change_waits_for_its_dialog_and_lists_the_flows(page: Page) -> None:
    csp = start(page, FULL)
    answer(page, "llm-providers", L(C1), L(C1EU))
    answer(page, "models", L(HAIKU), L({**HAIKU, "region": "eu"}))
    reg = answer(page, "llm-providers/claude/region", (200, RR), method="PUT")

    page.goto("/admin/models?provider=claude")
    panel = region(page, "Provider claude")
    region_form = form(page, "Provider region")
    expect(region_form.get_by_label("New region", exact=True)).to_be_visible()
    expect(region_form.get_by_role("button", name="Change region", exact=True)).to_be_visible()

    region_form.get_by_label("New region", exact=True).fill("EU")
    region_form.get_by_role("button", name="Change region", exact=True).click()
    expect(
        region_form.get_by_text(re.compile(r"Enter a region of 1 to 32 characters"))
    ).to_be_visible()
    expect(page.get_by_role("dialog")).to_have_count(0)
    assert len(reg) == 0

    region_form.get_by_label("New region", exact=True).fill("eu")
    region_form.get_by_role("button", name="Change region", exact=True).click()
    dialog = page.get_by_role("dialog")
    expect(dialog).to_be_visible()
    expect(dialog).to_contain_text(
        "New runs use the new region; runs already started keep theirs."
    )
    dialog.get_by_role("button", name="Cancel", exact=True).click()
    expect(page.get_by_role("dialog")).to_have_count(0)
    assert len(reg) == 0

    region_form.get_by_role("button", name="Change region", exact=True).click()
    page.get_by_role("button", name="Apply region change", exact=True).click()

    expect(panel.get_by_role("status")).to_contain_text(
        "Region of claude changed from us to eu."
    )
    flows = panel.get_by_role("list", name="Affected flows", exact=True)
    expect(flows).to_contain_text("rf-1-core: widens_residency")
    expect(flows).to_contain_text("triage-reads: no flags")
    expect(
        region(page, "Providers").get_by_role("row").filter(has_text="claude")
    ).to_contain_text("eu")
    expect(
        region(page, "Model aliases").get_by_role("row").filter(has_text="haiku-fast")
    ).to_contain_text("eu")

    assert len(reg) == 1
    assert reg[0]["body"] == {"region": "eu"}
    assert _header(reg[0], "Idempotency-Key")

    both(page, "region")
    assert csp == []


@pytest.mark.milestone("M9")
@pytest.mark.l4("C-b3162759")
def test_an_alias_gets_a_version_and_moves_and_lists_each_flow(page: Page) -> None:
    csp = start(page, FULL)
    answer(page, "llm-providers", L(C1))
    answer(page, "models", L(HAIKU))
    ver = answer(
        page,
        "models/haiku-fast/versions",
        (201, {"alias": "haiku-fast", "version": 6}),
        method="POST",
    )
    mv = answer(
        page,
        "models/haiku-fast/current",
        refused(404, "NOT_FOUND", modelAlias="haiku-fast", reason="version"),
        (200, MR),
        method="PUT",
    )

    page.goto("/admin/models?alias=haiku-fast")
    panel = region(page, "Model alias haiku-fast")
    add = form(page, "Add version")
    move = form(page, "Move alias")
    expect(add).to_be_visible()
    expect(move).to_be_visible()

    expect(add.get_by_label("Alias name", exact=True)).to_have_count(0)
    expect(add.get_by_label("Region", exact=True)).to_have_count(0)
    expect(add.get_by_role("combobox", name="Provider", exact=True)).to_have_value("claude")
    expect(add.get_by_label("Model", exact=True)).to_have_value("claude-haiku")
    expect(add.get_by_label("Snapshot", exact=True)).to_have_value("claude-haiku-2026-12-01")
    expect(
        add.get_by_label("Input price per million tokens (micro units)", exact=True)
    ).to_have_value("1000000")
    expect(
        add.get_by_label("Output price per million tokens (micro units)", exact=True)
    ).to_have_value("5000000")
    expect(add.get_by_label("Currency", exact=True)).to_have_value("USD")
    expect(add.get_by_label("Retires on", exact=True)).to_have_value("")

    add.get_by_label("Snapshot", exact=True).fill("claude-haiku-2026-12-20")
    add.get_by_role("button", name="Add version", exact=True).click()
    expect(panel.get_by_role("status")).to_contain_text("Version 6 added.")
    assert len(ver) == 1
    assert ver[0]["body"] == {
        "providerId": "claude",
        "model": "claude-haiku",
        "snapshot": "claude-haiku-2026-12-20",
        "price": {
            "inputMicrosPerMtok": 1000000,
            "outputMicrosPerMtok": 5000000,
            "currency": "USD",
        },
    }

    move.get_by_label("Move to version", exact=True).fill("9")
    move.get_by_role("button", name="Move head", exact=True).click()
    expect(move.get_by_role("alert")).to_have_text("That alias has no such version.")
    assert len(mv) == 1
    assert mv[0]["body"] == {"version": 9}

    move.get_by_label("Move to version", exact=True).fill("6")
    move.get_by_role("button", name="Move head", exact=True).click()
    expect(panel.get_by_role("status")).to_contain_text(
        "Moved haiku-fast from version 1 to 6."
    )
    flows = panel.get_by_role("list", name="Affected flows", exact=True)
    expect(flows).to_contain_text("rf-1-core: widens_residency, needs confirmation")
    expect(flows).to_contain_text("triage-reads: no flags")
    assert len(mv) == 2
    assert mv[1]["body"] == {"version": 6}

    both(page, "alias-move")
    assert csp == []
