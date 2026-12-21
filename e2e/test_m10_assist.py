"""M10 browser journey: an author describes a flow, drafts it, and a fact reaches the node."""

import json
import os
import re
import secrets
import tempfile
from pathlib import Path

import pytest
from playwright.sync_api import Browser, Page, expect

from conftest import assert_accessible, assert_layout, login, watch_csp
from test_m9_llm import ensure_models

DESCRIPTION = """M10-JOURNEY-ASSIST: check an amount against the approved limit"""
FACT_URI = """resource://policies/ap-limits"""
FACT_TEXT = """AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved."""
FLOW_ID = """ap-limit-check"""


def region(page: Page, name: str):
    return page.get_by_role("region", name=name, exact=True)


def form(page: Page, name: str):
    return page.get_by_role("form", name=name, exact=True)


def detail(page: Page, name: str, term: str):
    return region(page, name).locator(f"dt:has-text('{term}') + dd")


def snap(page: Page, name: str, directory: Path, target=None, full_page: bool = False) -> None:
    for width, height in ((1366, 860), (390, 844)):
        page.set_viewport_size({"width": width, "height": height})
        assert_layout(page, 72)
        assert_accessible(page)
        path = directory / f"{name}-{width}.png"
        if target is None:
            page.screenshot(path=str(path), full_page=full_page)
        else:
            target.screenshot(path=str(path))
        assert path.stat().st_size > 0
    page.set_viewport_size({"width": 1366, "height": 860})


def editor_text(page: Page) -> str:
    editor = page.get_by_role("textbox", name="Flow text", exact=True)
    return editor.evaluate("el => el.innerText")


@pytest.mark.milestone("M10")
@pytest.mark.l4("C-feb3e623")
def test_an_author_describes_a_flow_and_the_fact_reaches_the_node(
    page: Page,
    browser: Browser,
    base_url: str,
    e2e_profile: str,
    fresh_state: None,
    users: dict[str, dict[str, str]],
    capsys: pytest.CaptureFixture[str],
) -> None:
    key = secrets.token_hex(16)
    csp = watch_csp(page)
    page.set_viewport_size({"width": 1366, "height": 860})
    out = Path(tempfile.mkdtemp(prefix="m10-assist-", dir=os.environ.get("STACK_OUT") or None))

    login(page, users["carol"])
    ensure_models(page, e2e_profile, key)
    page.get_by_role("link", name="Policies", exact=True).click()
    expect(page.get_by_text("1 grant change is not deployed.", exact=True)).to_be_visible()
    page.get_by_role("button", name="Deploy", exact=True).click()
    expect(
        page.get_by_role("status").filter(has_text=re.compile(r"^Deployed version [0-9a-f]{12}\.$"))
    ).to_be_visible()
    expect(page.get_by_text("All grant changes are deployed.", exact=True)).to_be_visible()

    page.get_by_role("link", name="Context sources", exact=True).click()
    register = form(page, "Register a source")
    register.get_by_label("Source URI", exact=True).fill(FACT_URI)
    register.get_by_label("Title", exact=True).fill("AP approval limits")
    register.get_by_label("Owner team", exact=True).fill("finance")
    register.get_by_label("Text", exact=True).fill(FACT_TEXT)
    register.get_by_role("button", name="Register source", exact=True).click()
    expect(region(page, "Sources").get_by_role("status")).to_have_text(
        "Source registered. Open it to see its versions."
    )
    row = page.get_by_role("row").filter(has_text=FACT_URI)
    expect(row.get_by_role("cell")).to_have_text(
        [FACT_URI, "AP approval limits", "finance", "Private", "1", "Active"]
    )
    page.get_by_role("link", name=FACT_URI, exact=True).click()
    source_panel = region(page, f"Source {FACT_URI}")
    expect(source_panel.locator("dl")).to_have_text(re.compile(r"Tokens\s*15"))
    snap(page, "context", out)

    context = browser.new_context(base_url=base_url)
    bob_context = browser.new_context(base_url=base_url)
    try:
        alice = context.new_page()
        alice.set_viewport_size({"width": 1366, "height": 860})
        alice_csp = watch_csp(alice)
        login(alice, users["alice"])
        alice.get_by_role("link", name="Flows", exact=True).click()
        alice.get_by_label("Flow name", exact=True).fill(FLOW_ID)
        alice.get_by_label("Owner team", exact=True).fill("finance")
        alice.get_by_role("button", name="Create flow", exact=True).click()
        expect(alice).to_have_title(f"Flow {FLOW_ID} · Ursitoare")
        on_page = alice.get_by_role("list", name="On this page", exact=True)
        expect(on_page.get_by_role("link", name="Describe a flow", exact=True)).to_be_visible()

        describe = region(alice, "Describe a flow")
        describe.get_by_role("textbox", name="Describe the flow", exact=True).fill(DESCRIPTION)
        describe.get_by_role("button", name="Draft the flow", exact=True).click()

        rounds = describe.get_by_role("list", name="Rounds", exact=True)
        items = rounds.get_by_role("listitem")
        expect(items.nth(0)).to_contain_text("Round 1 of 5: 1 error, 1 lint finding")
        expect(items.nth(0)).to_contain_text("L2_UNKNOWN_BLOCK /nodes/lookup/uses")
        expect(items.nth(0)).to_contain_text("Policy lint")
        expect(items.nth(0)).to_contain_text("LINT_NO_GRANT /nodes/lookup/uses")
        expect(items.nth(0)).to_contain_text("Reads untrusted data")
        expect(items.nth(0)).to_contain_text("Reads private data")
        expect(items.nth(0)).to_contain_text("Can send or pay")
        expect(items.nth(1)).to_contain_text("Round 2 of 5: no problems")
        expect(items.nth(1)).to_contain_text("Reads private data: /nodes/check/context/0")
        expect(items.nth(1)).not_to_contain_text("L2_")
        expect(items.nth(1)).not_to_contain_text("LINT_")
        expect(items).to_have_count(2)
        expect(describe.get_by_role("status")).to_contain_text(
            "Draft ready: version 2 (validated). It is in the editor."
        )
        expect(alice.get_by_text("Version 2 saved and validated.")).to_be_visible()
        text = editor_text(alice)
        assert "resource://policies/ap-limits" in text
        assert "lookup:" not in text

        me = context.request.get(f"{base_url}/api/v1/me")
        assert me.ok
        alice_id = me.json()["user"]["id"]
        versions = context.request.get(f"{base_url}/api/v1/flows/{FLOW_ID}/versions")
        assert versions.ok
        rows = {item["number"]: item for item in versions.json()["items"]}
        assert set(rows) == {1, 2}
        assert rows[1]["state"] == "draft"
        assert rows[2]["state"] == "validated"
        assert rows[1]["requestedBy"] == alice_id
        assert rows[2]["requestedBy"] == alice_id
        assert all(item["state"] != "published" for item in versions.json()["items"])

        snap(alice, "panel", out, target=describe)
        snap(alice, "editor", out, full_page=True)

        dry = region(alice, "Dry run")
        dry.get_by_role("textbox", name="Input (JSON)", exact=True).fill(
            json.dumps({"note": "Amount 7000 EUR from ACME"}, separators=(",", ":"))
        )
        dry.get_by_role("textbox", name="Fakes (JSON)", exact=True).fill("{}")
        dry.get_by_role("button", name="Start dry run", exact=True).click()
        link = dry.get_by_role("link")
        expect(link).to_have_count(1)
        link_name = link.get_attribute("aria-label") or link.inner_text()
        assert re.match(r"^Open run [A-Za-z0-9_-]+$", link_name), link_name
        expect(dry.get_by_role("status")).to_have_text(
            f"Started dry run {link_name.removeprefix('Open run ')}."
        )
        link.click()
        expect(alice.get_by_role("status", name="Run state", exact=True)).to_have_text(
            "State: completed", timeout=20000
        )
        steps = alice.get_by_role("list", name="Steps", exact=True)
        steps.get_by_role("button", name="check", exact=True).click()
        expect(region(alice, "Output")).to_contain_text('"limit": 7500')
        expect(detail(alice, "Step details", "Model alias")).to_have_text("haiku-fast")
        expect(detail(alice, "Step details", "Calls")).to_have_text("1 call")
        snap(alice, "run", out)

        bob = bob_context.new_page()
        bob.set_viewport_size({"width": 1366, "height": 860})
        bob_csp = watch_csp(bob)
        login(bob, users["bob"])
        bob.goto(f"{base_url}/flows/{FLOW_ID}")
        expect(bob.get_by_role("banner")).to_contain_text(users["bob"]["displayName"])
        expect(region(bob, "Edit the flow")).to_be_visible()
        expect(region(bob, "Diagnostics")).to_be_visible()
        expect(region(bob, "Describe a flow")).to_have_count(0)
        expect(bob.get_by_role("link", name="Describe a flow", exact=True)).to_have_count(0)
        snap(bob, "bob", out)

        assert key not in page.content()
        assert key not in alice.content()
        assert key not in bob.content()
        assert csp == []
        assert alice_csp == []
        assert bob_csp == []
        shots = sorted(out.iterdir())
        assert len(shots) == 10
        assert all(key not in path.name for path in shots)

        with capsys.disabled():
            print(f"screenshots: {out}")
            print("m10-assist: ok")
    finally:
        context.close()
        bob_context.close()
