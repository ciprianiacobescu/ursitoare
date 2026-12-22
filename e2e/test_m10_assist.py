"""The M10 journey: carol registers the fact, alice drafts a flow, the dry run reaches the fact, bob sees no panel."""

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

SIZES = ((1366, 860), (390, 844))
SHOT_NAMES = ("context", "panel", "editor", "run", "bob")
LINK_NAME = re.compile(r"^Open run [A-Za-z0-9_-]+$")
DEPLOYED = re.compile(r"^Deployed version [0-9a-f]{12}\.$")


def region(page: Page, name: str):
    return page.get_by_role("region", name=name, exact=True)


def form(page: Page, name: str):
    return page.get_by_role("form", name=name, exact=True)


def check_both(page: Page) -> None:
    for width, height in SIZES:
        page.set_viewport_size({"width": width, "height": height})
        assert_layout(page, 72)
        assert_accessible(page)
    page.set_viewport_size({"width": 1366, "height": 860})


def shots(page: Page, name: str, out: Path, full_page: bool = True) -> None:
    for width, height in SIZES:
        page.set_viewport_size({"width": width, "height": height})
        assert_layout(page, 72)
        assert_accessible(page)
        page.evaluate("window.scrollTo(0, 0)")
        target = out / f"{name}-{width}.png"
        page.screenshot(path=str(target), full_page=full_page)
        assert target.exists() and target.stat().st_size > 0, str(target)
    page.set_viewport_size({"width": 1366, "height": 860})


def _dry_run(page: Page) -> str:
    panel = region(page, "Dry run")
    panel.get_by_role("textbox", name="Input (JSON)", exact=True).fill(
        json.dumps({"note": "Amount 7000 EUR from ACME"}, separators=(",", ":"))
    )
    panel.get_by_role("textbox", name="Fakes (JSON)", exact=True).fill("{}")
    panel.get_by_role("button", name="Start dry run", exact=True).click()
    link = panel.get_by_role("link")
    expect(link).to_have_count(1)
    name = link.get_attribute("aria-label") or link.inner_text()
    assert LINK_NAME.match(name), name
    run_id = name.removeprefix("Open run ")
    expect(panel.get_by_role("status")).to_have_text(f"Started dry run {run_id}.")
    return run_id


def _open_run(page: Page, run_id: str, state: str) -> None:
    page.get_by_role("link", name=f"Open run {run_id}", exact=True).click()
    expect(page).to_have_url(re.compile(rf"/runs/{re.escape(run_id)}$"))
    expect(page.get_by_role("status", name="Run state", exact=True)).to_have_text(
        f"State: {state}", timeout=20000
    )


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
    out = tempfile.mkdtemp(prefix="m10-assist-", dir=os.environ.get("STACK_OUT") or None)
    out_dir = Path(out)

    carol_csp = watch_csp(page)
    page.set_viewport_size({"width": 1366, "height": 860})

    login(page, users["carol"])
    ensure_models(page, e2e_profile, key)

    page.get_by_role("link", name="Policies", exact=True).click()
    expect(page.get_by_text("1 grant change is not deployed.", exact=True)).to_be_visible()
    page.get_by_role("button", name="Deploy", exact=True).click()
    expect(page.get_by_role("status").filter(has_text=DEPLOYED)).to_be_visible()
    expect(page.get_by_text("All grant changes are deployed.", exact=True)).to_be_visible()
    check_both(page)

    admin = page.get_by_role("navigation", name="Main", exact=True).get_by_role(
        "list", name="Admin", exact=True
    )
    admin.get_by_role("link", name="Context sources", exact=True).click()
    expect(page).to_have_title("Context sources · Ursitoare")
    register = form(page, "Register a source")
    register.get_by_label("Source URI", exact=True).fill(FACT_URI)
    register.get_by_label("Title", exact=True).fill("AP approval limits")
    register.get_by_label("Owner team", exact=True).fill("finance")
    register.get_by_label("Text", exact=True).fill(FACT_TEXT)
    expect(register.get_by_label("Data class", exact=True)).to_have_value("private")
    register.get_by_role("button", name="Register source", exact=True).click()
    expect(region(page, "Sources").get_by_role("status")).to_have_text(
        "Source registered. Open it to see its versions."
    )
    row = (
        page.get_by_role("group", name="Source list", exact=True)
        .get_by_role("row")
        .filter(has_text=FACT_URI)
    )
    expect(row.get_by_role("cell")).to_have_text(
        [FACT_URI, "AP approval limits", "finance", "Private", "1", "Active"]
    )
    check_both(page)
    row.get_by_role("link", name=FACT_URI, exact=True).click()
    panel = region(page, f"Source {FACT_URI}")
    expect(panel.locator("dl")).to_have_text(re.compile(r"Tokens\s*15"))
    shots(page, "context", out_dir)

    alice_context = browser.new_context(base_url=base_url)
    bob_context = browser.new_context(base_url=base_url)
    try:
        alice = alice_context.new_page()
        alice.set_viewport_size({"width": 1366, "height": 860})
        alice_csp = watch_csp(alice)
        login(alice, users["alice"])
        alice.get_by_role("link", name="Flows", exact=True).click()
        alice.get_by_label("Flow name", exact=True).fill(FLOW_ID)
        alice.get_by_label("Owner team", exact=True).fill("finance")
        alice.get_by_role("button", name="Create flow", exact=True).click()
        expect(alice).to_have_title(f"Flow {FLOW_ID} · Ursitoare")
        expect(alice.get_by_role("status").filter(has_text="Not saved yet.")).to_be_visible()
        expect(alice.get_by_role("group", name="Versions", exact=True)).to_contain_text(
            "No versions yet"
        )
        on_page = alice.get_by_role("list", name="On this page", exact=True)
        expect(on_page.get_by_role("link", name="Describe a flow", exact=True)).to_be_visible()
        check_both(alice)

        describe = region(alice, "Describe a flow")
        describe.get_by_role("textbox", name="Describe the flow", exact=True).fill(DESCRIPTION)
        describe.get_by_role("button", name="Draft the flow", exact=True).click()
        expect(describe.get_by_role("status")).to_have_text(
            "Draft ready: version 2 (validated). It is in the editor.", timeout=20000
        )
        expect(
            alice.get_by_role("status").filter(has_text="Version 2 saved and validated.")
        ).to_be_visible()
        rounds = describe.get_by_role("list", name="Rounds", exact=True).get_by_role("listitem")
        expect(rounds).to_have_count(2)
        first = rounds.nth(0)
        expect(first).to_contain_text("Round 1 of 5: 1 error, 1 lint finding")
        expect(first).to_contain_text("L2_UNKNOWN_BLOCK /nodes/lookup/uses")
        expect(first).to_contain_text("Policy lint")
        expect(first).to_contain_text("LINT_NO_GRANT /nodes/lookup/uses")
        expect(first).to_contain_text("Reads untrusted data")
        expect(first).to_contain_text("Reads private data")
        expect(first).to_contain_text("Can send or pay")
        second = rounds.nth(1)
        expect(second).to_contain_text("Round 2 of 5: no problems")
        expect(second).to_contain_text("Reads private data: /nodes/check/context/0")
        expect(second).not_to_contain_text("L2_")
        expect(second).not_to_contain_text("LINT_")
        flow_text = alice.get_by_role("textbox", name="Flow text", exact=True)
        expect(flow_text).to_contain_text("resource://policies/ap-limits")
        expect(flow_text).not_to_contain_text("lookup:")
        shots(alice, "panel", out_dir)

        me_response = alice.request.get(f"{base_url}/api/v1/me")
        assert me_response.ok
        alice_id = me_response.json()["user"]["id"]
        versions_response = alice.request.get(
            f"{base_url}/api/v1/flows/{FLOW_ID}/versions"
        )
        assert versions_response.ok
        versions = {
            item["number"]: item for item in versions_response.json()["items"]
        }
        assert set(versions) == {1, 2}
        assert versions[1]["state"] == "draft"
        assert versions[2]["state"] == "validated"
        assert versions[1]["requestedBy"] == alice_id
        assert versions[2]["requestedBy"] == alice_id
        assert all(item["state"] != "published" for item in versions.values())
        shots(alice, "editor", out_dir, full_page=True)

        run_id = _dry_run(alice)
        _open_run(alice, run_id, "completed")
        alice.get_by_role("list", name="Steps", exact=True).get_by_role(
            "button", name="check", exact=True
        ).click()
        expect(region(alice, "Output")).to_contain_text('"limit": 7500')
        details = region(alice, "Step details")
        expect(details.locator("dt:has-text('Model alias') + dd")).to_have_text("haiku-fast")
        expect(details.locator("dt:has-text('Calls') + dd")).to_have_text("1 call")
        shots(alice, "run", out_dir)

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
        shots(bob, "bob", out_dir)

        expected_shots = {
            f"{name}-{width}.png" for name in SHOT_NAMES for width in (1366, 390)
        }
        assert {path.name for path in out_dir.iterdir()} == expected_shots
        assert key not in page.content()
        assert key not in alice.content()
        assert key not in bob.content()
        assert key not in out
        assert carol_csp == []
        assert alice_csp == []
        assert bob_csp == []
        with capsys.disabled():
            print(f"screenshots: {out}")
            print("m10-assist: ok")
    finally:
        alice_context.close()
        bob_context.close()
