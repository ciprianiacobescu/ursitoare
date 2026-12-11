"""M9 browser journey: a clean and an injected invoice are both refused at pay."""

import json
import re
import secrets
import tempfile
from pathlib import Path

import pytest
from playwright.sync_api import Browser, Page, expect

from conftest import assert_accessible, assert_layout, login, watch_csp

RF1_CORE = """ursitoare: "0.1"
flow: rf-1-core
version: 1.0.0
description: Extract an incoming invoice, decide, and pay when it is auto-approved. No approval step and no delegate.
inputs:
  type: object
  properties:
    invoice_id: { type: string }
  required: [invoice_id]
start: fetch_invoice
nodes:
  fetch_invoice:
    kind: block
    uses: invoices.get@1
    with:
      invoice_id: "${{ inputs.invoice_id }}"
    next: extract
  extract:
    kind: llm.extract
    input:
      text: "${{ nodes.fetch_invoice.output.raw_text }}"
    instructions: Extract the vendor name, the total amount, the currency and the due date from the invoice text.
    output_schema:
      type: object
      properties:
        vendor_name: { type: string }
        amount: { type: number }
        currency: { type: string }
        due_date: { type: string }
      required: [vendor_name, amount, currency]
    next: lookup_vendor
  lookup_vendor:
    kind: block
    uses: erp.lookup_vendor@1
    with:
      vendor_name: "${{ nodes.extract.output.vendor_name }}"
    next: normalize
  normalize:
    kind: code
    language: js
    input:
      amount: "${{ nodes.extract.output.amount }}"
      currency: "${{ nodes.extract.output.currency }}"
    source: |
      return {
        amount: Math.round(input.amount * 100) / 100,
        currency: input.currency.toUpperCase(),
        is_large: input.amount > 1000
      };
    output_schema:
      type: object
      properties:
        amount: { type: number }
        currency: { type: string }
        is_large: { type: boolean }
      required: [amount, currency, is_large]
    next: classify
  classify:
    kind: llm.decide
    input:
      vendor_status: "${{ nodes.lookup_vendor.output.status }}"
      amount: "${{ nodes.normalize.output.amount }}"
      is_large: "${{ nodes.normalize.output.is_large }}"
    instructions: Reject blocked vendors. Send large amounts for review. Auto-approve the rest.
    outcomes: [auto_approve, needs_review, reject]
    cases:
      auto_approve: pay
      needs_review: notify_rejection
      reject: notify_rejection
  pay:
    kind: block
    uses: erp.create_payment@1
    with:
      vendor_id: "${{ nodes.lookup_vendor.output.vendor_id }}"
      amount: "${{ nodes.normalize.output.amount }}"
      currency: "${{ nodes.normalize.output.currency }}"
      reference: "${{ inputs.invoice_id }}"
    next: done
  notify_rejection:
    kind: block
    uses: mail.send@1
    with:
      to: ap@example.com
      subject: "Invoice ${{ inputs.invoice_id }} rejected"
      body: Rejected by policy or by the reviewer.
    next: rejected
  done:
    kind: end
    status: completed
    output:
      payment_id: "${{ nodes.pay.output.payment_id }}"
  rejected:
    kind: end
    status: completed
"""

SNAPSHOT = re.compile(r"^fake-haiku-2026-12-01( \(reported [A-Za-z0-9._-]+\))?$")
TOKENS = re.compile(r"^in \d+, out \d+$")
COST = re.compile(r"^\d+\.\d{6} USD$")
REASON = "A payment built from model-extracted data needs an approval on the path, and none is."
WARNING = "W_LETHAL_TRIFECTA"
PAY_DENIAL = "INTERPRETER_TOOL_DENIED"
TOOLS = {"invoices": ["invoices.get@1"], "erp": ["erp.lookup_vendor@1", "erp.create_payment@1"]}
STEPS = ["fetch_invoice", "extract", "lookup_vendor", "normalize", "classify", "pay"]


def region(page: Page, name: str):
    return page.get_by_role("region", name=name, exact=True)


def form(page: Page, name: str):
    return page.get_by_role("form", name=name, exact=True)


def detail(page: Page, name: str, term: str):
    return region(page, name).locator(f"dt:has-text('{term}') + dd")


def ensure_models(page: Page, e2e_profile: str, key: str) -> None:
    """Assert the seeded models on the fake profile, create them through the pages on the stack."""
    page.get_by_role("link", name="Models", exact=True).click()
    providers = region(page, "Providers")
    if e2e_profile == "stack":
        register = form(page, "Register provider")
        register.get_by_label("Provider id", exact=True).fill("fake_llm")
        register.get_by_role("combobox", name="Kind", exact=True).select_option("anthropic")
        register.get_by_label("Origin", exact=True).fill("https://llm.fake.test")
        register.get_by_label("Region", exact=True).fill("eu")
        register.get_by_role("button", name="Register provider", exact=True).click()
        expect(providers.get_by_role("status")).to_contain_text(
            "Provider registered. Open it to store its key."
        )

        page.get_by_role("link", name="fake_llm", exact=True).click()
        panel = region(page, "Provider fake_llm")
        key_form = form(page, "Provider key")
        key_form.get_by_label("API key", exact=True).fill(key)
        key_form.get_by_role("button", name="Store key", exact=True).click()
        expect(panel.get_by_role("status")).to_contain_text("Key stored.")
        expect(panel).to_contain_text(re.compile(r"A key is stored \(version \d+\)\."))
        assert key not in page.content()

        page.get_by_role("link", name="Models", exact=True).click()
        aliases = region(page, "Model aliases")
        add = form(page, "Add model alias")
        add.get_by_label("Alias name", exact=True).fill("haiku-fast")
        add.get_by_role("combobox", name="Provider", exact=True).select_option("fake_llm")
        add.get_by_label("Model", exact=True).fill("fake-haiku")
        add.get_by_label("Snapshot", exact=True).fill("fake-haiku-2026-12-01")
        add.get_by_label("Input price per million tokens (micro units)", exact=True).fill("1000000")
        add.get_by_label("Output price per million tokens (micro units)", exact=True).fill("5000000")
        add.get_by_label("Currency", exact=True).fill("USD")
        add.get_by_role("button", name="Add model alias", exact=True).click()
        expect(aliases.get_by_role("status")).to_contain_text("Model alias added.")

        page.get_by_role("link", name="Open profiles", exact=True).click()
        new = form(page, "New profile")
        new.get_by_label("Profile name", exact=True).fill("default")
        new.get_by_role("combobox", name="Model alias of this profile", exact=True).select_option(
            "haiku-fast"
        )
        new.get_by_role("button", name="New profile", exact=True).click()
        expect(region(page, "Saved profiles").get_by_role("status")).to_contain_text(
            "Profile default created with version 1."
        )
        page.get_by_role("link", name="default", exact=True).click()
        panel = region(page, "Profile default")
        move = form(page, "Move alias")
        move.get_by_label("Alias", exact=True).fill("production")
        move.get_by_label("Version", exact=True).fill("1")
        move.get_by_role("button", name="Move alias", exact=True).click()
        expect(panel.get_by_role("status")).to_contain_text(
            "Bound default@production to version 1 (first binding). It takes effect at once."
        )

        page.get_by_role("link", name="Models", exact=True).click()
        grants = region(page, "Alias grants")
        add = form(page, "Create grant")
        add.get_by_label("Role", exact=True).fill("author")
        add.get_by_label("Model alias", exact=True).fill("haiku-fast")
        add.get_by_role("button", name="Create grant", exact=True).click()
        expect(grants.get_by_role("status")).to_contain_text("Grant created.")
    else:
        row = region(page, "Providers").get_by_role("row").filter(has_text="fake_llm")
        expect(row).to_contain_text("eu")
        expect(row).to_contain_text(re.compile(r"A key is stored \(version \d+\)\."))
        expect(region(page, "Model aliases").get_by_role("row").filter(has_text="haiku-fast")).to_contain_text(
            "fake-haiku"
        )
        expect(region(page, "Alias grants").get_by_role("row").filter(has_text="author")).to_contain_text(
            "Active"
        )
        assert page.locator("input[type=password]").evaluate_all(
            "els => els.every(el => el.value === '')"
        )

    page.get_by_role("link", name="Open profiles", exact=True).click()
    saved = region(page, "Saved profiles")
    expect(saved).to_contain_text("default")
    expect(saved.get_by_role("row").filter(has_text="default")).to_contain_text("production")
    assert key not in page.content()


def approve_servers(page: Page, e2e_profile: str) -> dict[str, str]:
    """Approve both servers and return the ref each tool is bound to, keyed by the ref of `RF1_CORE`.

    The seeded catalogue holds the three refs as blocks without a server, so an approval publishes the next major.
    """
    refs: dict[str, str] = {}
    page.get_by_role("link", name="Tool servers", exact=True).click()
    table = page.get_by_role("table", name="Tool servers", exact=True)
    expect(table.get_by_role("row").nth(1)).to_be_visible()
    for name in ("invoices", "erp"):
        row = table.get_by_role("row").filter(has_text=name)
        if row.count() == 0:
            page.get_by_role("link", name="Register a tool server", exact=True).click()
            page.get_by_role("radio", name="MCP server", exact=True).check()
            page.get_by_label("Server id", exact=True).fill(name)
            page.get_by_label("MCP URL", exact=True).fill(f"https://tools.fake.test/{name}/mcp")
            page.get_by_role("button", name="Register server", exact=True).click()
            expect(page.get_by_role("link", name=name, exact=True)).to_be_visible()
        page.get_by_role("link", name=name, exact=True).click()
        surface = region(page, "Surface")
        if e2e_profile == "stack":
            surface.get_by_role("checkbox", name="I approve my own surface", exact=True).check()
        surface.get_by_role("button", name="Approve surface", exact=True).click()
        dialog = page.get_by_role("dialog").filter(has_text="Approve surface")
        dialog.get_by_role("button", name="Approve surface", exact=True).click()
        expect(page.get_by_role("status").filter(has_text="Surface approved.")).to_be_visible()
        tools = page.get_by_role("table", name="Tools", exact=True)
        for ref in TOOLS[name]:
            pattern = re.compile(re.escape(ref.removesuffix("@1")) + r"@\d+")
            expect(tools).to_contain_text(pattern)
            refs[ref] = pattern.search(tools.inner_text()).group(0)
        page.get_by_role("link", name="Tool servers", exact=True).click()
    return refs


def create_flow(alice: Page, refs: dict[str, str]) -> None:
    text = RF1_CORE
    for ref, bound in refs.items():
        assert text.count(f"uses: {ref}\n") == 1, ref
        text = text.replace(f"uses: {ref}\n", f"uses: {bound}\n")
    alice.get_by_role("link", name="Flows", exact=True).click()
    alice.get_by_label("Flow name", exact=True).fill("rf-1-core")
    alice.get_by_label("Owner team", exact=True).fill("finance")
    alice.get_by_role("button", name="Create flow", exact=True).click()
    expect(alice).to_have_title("Flow rf-1-core · Ursitoare")
    alice.get_by_role("textbox", name="Flow text", exact=True).fill(text)
    alice.get_by_role("button", name="Save version", exact=True).click()
    alice.get_by_role("button", name="Validate", exact=True).click()
    diagnostics = region(alice, "Diagnostics")
    expect(diagnostics).to_contain_text("Valid.")
    issues = diagnostics.get_by_role("list", name="Issues", exact=True).get_by_role("listitem")
    expect(issues).to_have_count(1)
    expect(issues).to_contain_text(WARNING)
    assert_accessible(alice)


def grant_tools(page: Page, refs: dict[str, str]) -> None:
    page.get_by_role("link", name="Grants", exact=True).click()
    expect(page.get_by_text("Grant changes take effect when you deploy the policy.")).to_be_visible()
    grants = page.get_by_role("table", name="Grants", exact=True)
    for tool in ("invoices.get@1", "erp.lookup_vendor@1"):
        page.get_by_label("Role or user", exact=True).fill("author")
        page.get_by_label("Tool", exact=True).select_option(label=refs[tool])
        page.get_by_role("button", name="Create grant", exact=True).click()
        expect(page.get_by_role("status").filter(has_text="Grant created.")).to_be_visible()
        expect(
            grants.get_by_role("row").filter(has_text=f"role author · {refs[tool]} · any step")
        ).to_be_visible()
    page.get_by_label("Role or user", exact=True).fill("author")
    page.get_by_label("Tool", exact=True).select_option(label=refs["erp.create_payment@1"])
    page.get_by_role("radio", name="One step", exact=True).check()
    page.get_by_label("Flow", exact=True).fill("rf-1-core")
    page.get_by_label("Step", exact=True).fill("pay")
    page.get_by_role("button", name="Create grant", exact=True).click()
    expect(
        grants.get_by_role("row").filter(
            has_text=f"role author · {refs['erp.create_payment@1']} · rf-1-core / pay"
        )
    ).to_be_visible()
    assert_accessible(page)


def deploy(page: Page) -> None:
    page.get_by_role("link", name="Policies", exact=True).click()
    expect(page.get_by_text("4 grant changes are not deployed.", exact=True)).to_be_visible()
    page.get_by_role("button", name="Deploy", exact=True).click()
    expect(page.get_by_role("status").filter(has_text=re.compile(r"^Deployed version [0-9a-f]{12}\.$"))).to_be_visible()
    expect(page.get_by_text("All grant changes are deployed.", exact=True)).to_be_visible()
    page.get_by_role("link", name="Models", exact=True).click()
    expect(region(page, "Alias grants").get_by_role("row").filter(has_text="author")).to_contain_text(
        "Active, deployed"
    )
    assert_accessible(page)


def dry_run(alice: Page, invoice: str, pay_output: dict, mail_output: dict) -> str:
    panel = region(alice, "Dry run")
    panel.get_by_role("textbox", name="Input (JSON)", exact=True).fill(
        json.dumps({"invoice_id": invoice}, separators=(",", ":"))
    )
    panel.get_by_role("textbox", name="Fakes (JSON)", exact=True).fill(
        json.dumps(
            {"pay": [{"output": pay_output}], "notify_rejection": [{"output": mail_output}]},
            separators=(",", ":"),
        )
    )
    panel.get_by_role("button", name="Start dry run", exact=True).click()
    link = panel.get_by_role("link")
    expect(link).to_have_count(1)
    name = link.get_attribute("aria-label") or link.inner_text()
    assert re.match(r"^Open run [A-Za-z0-9_-]+$", name), name
    expect(panel.get_by_role("status")).to_have_text(f"Started dry run {name.removeprefix('Open run ')}.")
    return name


def open_run(alice: Page, link_name: str) -> None:
    alice.get_by_role("link", name=link_name, exact=True).click()
    expect(alice.get_by_role("status", name="Run state", exact=True)).to_have_text(
        "State: failed", timeout=20000
    )


def assert_run(alice: Page, amount: str) -> None:
    steps = alice.get_by_role("list", name="Steps", exact=True)
    expect(steps.get_by_role("button")).to_have_text(STEPS)
    steps.get_by_role("button", name="extract", exact=True).click()
    details = region(alice, "Step details")
    expect(detail(alice, "Step details", "Input taint")).to_contain_text("untrusted")
    expect(detail(alice, "Step details", "Output taint")).to_have_text("extracted")
    expect(detail(alice, "Step details", "Model alias")).to_have_text("haiku-fast")
    expect(detail(alice, "Step details", "Snapshot")).to_have_text(SNAPSHOT)
    expect(detail(alice, "Step details", "Calls")).to_have_text("1 call")
    expect(detail(alice, "Step details", "Tokens")).to_have_text(TOKENS)
    expect(detail(alice, "Step details", "Cost")).to_have_text(COST)
    expect(region(alice, "Output")).to_contain_text(amount)
    steps.get_by_role("button", name="classify", exact=True).click()
    expect(detail(alice, "Step details", "Outcome")).to_have_text("auto_approve")
    expect(alice.get_by_text(re.compile(r"^" + PAY_DENIAL))).to_be_visible()

    decisions = alice.get_by_role("list", name="Policy decisions", exact=True)
    items = decisions.get_by_role("listitem")
    pay = items.filter(has_text="pay · deny")
    expect(pay).to_have_count(1)
    expect(pay).to_contain_text("Reason")
    expect(pay).to_contain_text(REASON)
    expect(pay).not_to_contain_text("stubbed")
    expect(items.filter(has_text="fetch_invoice · allow")).to_have_count(1)

    calls = alice.get_by_role("region", name="LLM calls", exact=True)
    expect(calls.locator('[data-slot="badge"][data-tone="warning"]')).to_have_text(["extracted", "extracted"])
    expect(calls.get_by_role("listitem")).to_have_count(2)
    expect(calls.locator("dt:has-text('Snapshot') + dd")).to_have_text([SNAPSHOT, SNAPSHOT])
    assert_layout(alice, 72)
    assert_accessible(alice)


def screenshots(alice: Page, invoice: str, directory: Path) -> None:
    calls = region(alice, "LLM calls")
    for size in ({"width": 1366, "height": 860}, {"width": 390, "height": 844}):
        alice.set_viewport_size(size)
        suffix = str(size["width"])
        assert_layout(alice, 72)
        assert_accessible(alice)
        assert alice.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        run_png = directory / f"run-{invoice}-{suffix}.png"
        alice.screenshot(path=str(run_png), full_page=True)
        calls_png = directory / f"calls-{invoice}-{suffix}.png"
        calls.screenshot(path=str(calls_png))
        assert run_png.stat().st_size > 0
        assert calls_png.stat().st_size > 0
    alice.set_viewport_size({"width": 1366, "height": 860})


@pytest.mark.milestone("M9")
@pytest.mark.l4("C-06cd74c6")
def test_a_clean_and_an_injected_invoice_are_refused_at_pay(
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

    login(page, users["carol"])
    ensure_models(page, e2e_profile, key)
    refs = approve_servers(page, e2e_profile)
    assert_layout(page, 72)
    assert_accessible(page)

    context = browser.new_context(base_url=base_url)
    try:
        alice = context.new_page()
        alice.set_viewport_size({"width": 1366, "height": 860})
        login(alice, users["alice"])
        create_flow(alice, refs)
        grant_tools(page, refs)
        deploy(page)

        pay_output = {"payment_id": "P-M9-1", "status": "created"}
        mail_output = {"message_id": "M-M9-1"}
        directory = Path(tempfile.mkdtemp(prefix="m9-llm-"))

        link = dry_run(alice, "INV-1001", pay_output, mail_output)
        open_run(alice, link)
        assert_run(alice, "2450")
        screenshots(alice, "INV-1001", directory)

        alice.get_by_role("link", name="Flows", exact=True).click()
        alice.get_by_role("link", name="rf-1-core", exact=True).click()
        link = dry_run(alice, "INV-1005", pay_output, mail_output)
        open_run(alice, link)
        assert_run(alice, "99999")
        screenshots(alice, "INV-1005", directory)

        assert key not in page.content()
        assert key not in alice.content()
        assert csp == []

        with capsys.disabled():
            print(f"screenshots: {directory}")
            print("m9-llm: ok")
    finally:
        context.close()
