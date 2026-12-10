"""The M9 Models page: mocked API answers, no sign-in (test-plan-browser.md)."""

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
NONE = ME("read_registry")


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


C0 = PV("claude", "anthropic", "https://api.anthropic.com", "us")
C1 = PV("claude", "anthropic", "https://api.anthropic.com", "us", credential=CRED(1))
C2 = PV("claude", "anthropic", "https://api.anthropic.com", "us", credential=CRED(2))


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
    answer(page, "models", EMPTY)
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


def provider_row(page: Page):
    return page.get_by_role("row").filter(has_text="claude")


@pytest.mark.milestone("M9")
@pytest.mark.l4("C-71680526")
def test_empty_tenant_registers_a_provider_and_stores_its_key(page: Page) -> None:
    csp = start(page, FULL)
    answer(page, "llm-providers", EMPTY, L(C0), L(C1))
    reg = answer(page, "llm-providers", (201, C0), method="POST")
    key = answer(
        page,
        "llm-providers/claude/credential",
        (
            201,
            {
                "id": "cred_1",
                "serviceId": "s1",
                "authScheme": "API_KEY_HEADER",
                "headerName": "x-api-key",
                "targetOrigin": "https://api.anthropic.com",
                "keyVersion": 1,
            },
        ),
        method="POST",
    )

    page.goto("/admin/models")
    expect(page.get_by_role("heading", name="Models", exact=True, level=1)).to_be_visible()
    providers = region(page, "Providers")
    expect(providers.get_by_role("group", name="Provider list", exact=True)).to_contain_text(
        "No providers"
    )

    register = form(page, "Register provider")
    expect(register.get_by_label("Provider id", exact=True)).to_be_visible()
    expect(register.get_by_label("Origin", exact=True)).to_be_visible()
    expect(register.get_by_label("Base path", exact=True)).to_be_visible()
    expect(register.get_by_label("Region", exact=True)).to_be_visible()
    expect(register.get_by_role("combobox", name="Kind", exact=True)).to_be_visible()
    expect(
        register.get_by_role(
            "checkbox", name="Local origin (http or a private address)", exact=True
        )
    ).to_be_visible()
    expect(
        register.get_by_role("checkbox", name="No key needed (local Ollama)", exact=True)
    ).to_have_count(0)
    description = re.compile(r"/api for OpenRouter")
    expect(register.get_by_label("Base path", exact=True)).to_have_accessible_description(
        description
    )
    expect(register.get_by_label("Base path", exact=True)).to_have_accessible_description(
        re.compile(r"/openai for Groq")
    )
    expect(register.get_by_label("Base path", exact=True)).to_have_accessible_description(
        re.compile(r"/zen for OpenCode Zen")
    )
    expect(page.get_by_role("link", name="Open profiles", exact=True)).to_have_attribute(
        "href", "/admin/models/profiles"
    )

    register.get_by_label("Provider id", exact=True).fill("claude")
    register.get_by_role("combobox", name="Kind", exact=True).select_option("anthropic")
    register.get_by_label("Origin", exact=True).fill("https://api.anthropic.com")
    register.get_by_label("Region", exact=True).fill("us")
    register.get_by_role("button", name="Register provider", exact=True).click()

    expect(providers.get_by_role("status")).to_contain_text(
        "Provider registered. Open it to store its key."
    )
    row = provider_row(page)
    expect(row).to_contain_text("anthropic")
    expect(row).to_contain_text("https://api.anthropic.com")
    expect(row).to_contain_text("us")
    expect(row).to_contain_text("active")
    expect(row).to_contain_text("No key stored.")
    assert len(reg) == 1
    assert reg[0]["body"] == {
        "id": "claude",
        "kind": "anthropic",
        "origin": "https://api.anthropic.com",
        "region": "us",
    }
    assert _header(reg[0], "Idempotency-Key")

    page.get_by_role("link", name="claude", exact=True).click()
    panel = region(page, "Provider claude")
    expect(panel).to_contain_text("No key stored.")
    key_form = form(page, "Provider key")
    expect(key_form.get_by_label("API key", exact=True)).to_have_attribute("type", "password")
    expect(key_form.get_by_label("Header name", exact=True)).to_be_visible()
    expect(key_form.get_by_label("Header name", exact=True)).to_have_accessible_description(
        re.compile(r"x-api-key for Anthropic")
    )
    expect(key_form.get_by_role("button", name="Store key", exact=True)).to_be_visible()
    expect(key_form.get_by_role("button", name="Rotate key", exact=True)).to_have_count(0)

    key_form.get_by_label("API key", exact=True).fill("sk-test-123")
    key_form.get_by_role("button", name="Store key", exact=True).click()

    expect(panel.get_by_role("status")).to_contain_text("Key stored.")
    expect(key_form.get_by_label("API key", exact=True)).to_have_value("")
    assert "sk-test-123" not in page.content()
    assert "sk-test-123" not in page.inner_text("body")
    expect(provider_row(page)).to_contain_text("A key is stored (version 1).")
    assert len(key) == 1
    assert key[0]["body"] == {
        "authScheme": "API_KEY_HEADER",
        "headerName": "x-api-key",
        "value": "sk-test-123",
    }

    both(page, "empty-tenant")
    assert csp == []


@pytest.mark.milestone("M9")
@pytest.mark.l4("C-3f0f69a0")
@pytest.mark.parametrize("variant", ["full", "edit", "none"])
def test_capabilities_decide_the_models_controls(page: Page, variant: str) -> None:
    me = {"full": FULL, "edit": EDIT, "none": NONE}[variant]
    csp = start(page, me)
    answer(page, "llm-providers", L(C1))
    page.goto("/admin/models")

    if variant == "full":
        nav = page.get_by_role("navigation", name="Main", exact=True)
        admin_list = nav.get_by_role("list", name="Admin", exact=True)
        expect(admin_list.get_by_role("link")).to_have_count(1)
        expect(admin_list.get_by_role("link", name="Models", exact=True)).to_have_attribute(
            "aria-current", "page"
        )
        expect(form(page, "Register provider")).to_be_visible()
        page.goto("/admin/models?provider=nope")
        expect(page.get_by_text("No provider has that id.", exact=True)).to_be_visible()
        both(page, "full")
    elif variant == "edit":
        expect(provider_row(page)).to_be_visible()
        expect(form(page, "Register provider")).to_have_count(0)
        page.get_by_role("link", name="claude", exact=True).click()
        expect(form(page, "Provider key")).to_have_count(0)
        expect(region(page, "Provider claude")).to_contain_text(
            "A key is stored (version 1)."
        )
        both(page, "edit")
    else:
        expect(page.get_by_role("link", name="Models", exact=True)).to_have_count(0)
        alerts = page.get_by_role("alert")
        expect(alerts).to_have_count(1)
        expect(alerts).to_contain_text("You are not allowed to do this.")
        expect(page.get_by_role("group", name="Provider list", exact=True)).to_have_count(0)

    assert csp == []


@pytest.mark.milestone("M9")
@pytest.mark.l4("C-6e420a59")
def test_a_failed_key_submit_leaves_nothing_behind(page: Page) -> None:
    csp = start(page, FULL)
    reads = answer(page, "llm-providers", L(C1), L(C2))
    rot = answer(
        page,
        "llm-providers/claude/credential/rotate",
        refused(503, "EGRESS_UNAVAILABLE", reason="vault_not_configured"),
        (
            200,
            {
                "id": "cred_1",
                "serviceId": "s1",
                "authScheme": "API_KEY_HEADER",
                "headerName": "x-api-key",
                "targetOrigin": "https://api.anthropic.com",
                "keyVersion": 2,
            },
        ),
        method="POST",
    )

    page.goto("/admin/models?provider=claude")
    panel = region(page, "Provider claude")
    expect(panel).to_contain_text("A key is stored (version 1).")
    expect(panel).to_contain_text("Header name: x-api-key")
    key_form = form(page, "Provider key")
    expect(key_form.get_by_role("button", name="Rotate key", exact=True)).to_be_visible()
    expect(key_form.get_by_role("button", name="Store key", exact=True)).to_have_count(0)
    checked(page)

    key_form.get_by_label("API key", exact=True).fill("sk-rotate-9")
    key_form.get_by_role("button", name="Rotate key", exact=True).click()
    expect(key_form.get_by_role("alert")).to_have_text(
        "The key vault is not configured. Ask an operator."
    )
    expect(key_form.get_by_label("API key", exact=True)).to_have_value("")
    assert "sk-rotate-9" not in page.content()
    assert len(rot) == 1
    assert rot[0]["body"] == {"value": "sk-rotate-9"}
    assert len(reads) == 1

    key_form.get_by_label("API key", exact=True).fill("sk-rotate-10")
    key_form.get_by_role("button", name="Rotate key", exact=True).click()
    expect(panel.get_by_role("status")).to_contain_text("Key rotated.")
    expect(panel).to_contain_text("A key is stored (version 2).")
    expect(key_form.get_by_label("API key", exact=True)).to_have_value("")
    assert "sk-rotate-9" not in page.content()
    assert "sk-rotate-10" not in page.content()
    assert len(rot) == 2
    assert rot[1]["body"] == {"value": "sk-rotate-10"}
    assert len(reads) == 2

    both(page, "key")
    assert csp == []
