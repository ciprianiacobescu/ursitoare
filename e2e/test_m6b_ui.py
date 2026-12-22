"""The M6b closing journey: every page of every role, checked and photographed."""

import json
import os
import re
import struct
from pathlib import Path

import pytest
from playwright.sync_api import Page, expect

from conftest import assert_accessible, assert_layout, login, watch_csp

WIDE = {"width": 1366, "height": 860}
NARROW = {"width": 900, "height": 800}
MAX_BANNER_PX = 72
MAX_FLOW_PAGE_PX = 3000

_REPO_ROOT = Path(__file__).resolve().parent.parent
VISUAL_DIR = Path(os.environ.get("E2E_VISUAL_DIR") or (_REPO_ROOT / ".l4-out" / "visual"))

VISUAL_PAGES: dict[str, list[str]] = {
    "signed-out": ["/", "/sign-in", "/no-such-page"],
    "alice": [
        "/",
        "/flows",
        "/flows/demo-ui",
        "/runs/{run_id}",
        "/runs",
        "/flows/demo-ui/graph",
    ],
    "carol": [
        "/",
        "/admin/users",
        "/admin/roles-and-teams",
        "/admin/group-mappings",
        "/admin/audit",
        "/admin/tool-servers",
        "/admin/tool-servers?server=acme",
        "/admin/grants",
        "/admin/policies",
    ],
}

DEMO_UI = "\n".join(
    [
        'ursitoare: "0.1"',
        "flow: demo-ui",
        "version: 1.0.0",
        "inputs:",
        "  type: object",
        "  properties:",
        "    vendor_name: { type: string }",
        "    amount: { type: number }",
        "  required: [vendor_name, amount]",
        "start: lookup",
        "nodes:",
        '  lookup: { kind: block, uses: erp.lookup_vendor@1, with: { vendor_name: "${{ inputs.vendor_name }}" }, next: route }',
        '  route: { kind: switch, on: "${{ nodes.lookup.output.status }}", cases: { active: pay }, default: blocked }',
        "  pay:",
        "    kind: block",
        "    uses: erp.create_payment@1",
        '    with: { vendor_id: "${{ nodes.lookup.output.vendor_id }}", amount: "${{ inputs.amount }}", currency: EUR, reference: demo }',
        "    next: done",
        '  done: { kind: end, status: completed, output: { payment_id: "${{ nodes.pay.output.payment_id }}" } }',
        "  blocked: { kind: end, status: failed }",
        "",
    ]
)

LOOKUP_OUTPUT = '{"vendor_id":"V-1","status":"active"}'
PAY_OUTPUT = '{"payment_id":"P-1","status":"created"}'
PREVIEWS = [json.loads(LOOKUP_OUTPUT), json.loads(PAY_OUTPUT), {"payment_id": "P-1"}]

LINK_NAME = re.compile(r"^Open run [A-Za-z0-9_-]+$")
LOADING = re.compile(r"^\s*(Loading|Checking)")


def shot_name(role: str, path: str, suffix: str = "") -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", path.replace("?server=", "/").lower()).strip("-")
    return f"{role}-{slug or 'home'}{suffix}.png"


def png_height(path: Path) -> int:
    with path.open("rb") as handle:
        header = handle.read(24)
    return struct.unpack(">II", header[16:24])[1]


def see(locator):
    def ready(_page: Page) -> None:
        expect(locator).to_be_visible()

    return ready


def region(page: Page, name: str):
    return page.get_by_role("region", name=name, exact=True)


class Visual:
    def __init__(self, page: Page, role: str, display_name: str | None = None) -> None:
        self.page = page
        self.role = role
        self.display_name = display_name
        self.csp = watch_csp(page)
        self.shots: list[Path] = []

    def loaded(self, ready) -> None:
        banner = self.page.get_by_role("banner")
        if self.display_name is None:
            expect(
                banner.get_by_role("navigation", name="Main", exact=True)
            ).to_be_visible()
        else:
            expect(banner).to_contain_text(f"Signed in as {self.display_name}")
        ready(self.page)
        expect(
            self.page.locator("main").get_by_text(LOADING).filter(visible=True)
        ).to_have_count(0)

    def settle(self) -> None:
        toasts = self.page.locator(".ui-toasts .ui-toast")
        try:
            expect(toasts).to_have_count(0, timeout=8000)
        except AssertionError:
            pass
        while toasts.count() > 0:
            self.page.locator(".ui-toasts").get_by_role(
                "button", name="Dismiss", exact=True
            ).first.click()
        expect(toasts).to_have_count(0)
        assert_layout(self.page, MAX_BANNER_PX)
        assert_accessible(self.page)

    def shoot(self, path: str, suffix: str = "") -> None:
        VISUAL_DIR.mkdir(parents=True, exist_ok=True)
        self.page.evaluate("window.scrollTo(0, 0)")
        height = self.page.evaluate("document.documentElement.scrollHeight")
        target = VISUAL_DIR / shot_name(self.role, path, suffix)
        self.page.screenshot(path=str(target), full_page=True)
        assert target.is_file()
        assert target.stat().st_size > 0
        assert png_height(target) >= height - 1
        self.shots.append(target)

    def check(self, path: str, ready, suffix: str = "") -> None:
        self.loaded(ready)
        self.settle()
        self.shoot(path, suffix)


def open_visual(page: Page, role: str, viewport: dict, display_name: str | None = None):
    page.set_viewport_size(viewport)
    return Visual(page, role, display_name)


def ready_signed_out_home(page: Page) -> None:
    expect(page.get_by_role("status").filter(has_text="Engine healthy")).to_be_visible()


def ready_sign_in(page: Page) -> None:
    expect(page.get_by_role("button", name="Sign in", exact=True)).to_be_visible()


def ready_not_found(page: Page) -> None:
    expect(
        page.get_by_role("heading", name="Page not found", exact=True)
    ).to_be_visible()


def ready_home_empty(page: Page) -> None:
    expect(page.get_by_role("status").filter(has_text="Engine healthy")).to_be_visible()
    expect(region(page, "Recent runs")).to_contain_text("No runs yet")
    expect(region(page, "Recent flows")).to_contain_text("No flows yet")
    expect(
        region(page, "Next steps").get_by_role(
            "link", name="Create your first flow", exact=True
        )
    ).to_be_visible()


def ready_flows(page: Page) -> None:
    expect(page.get_by_text("No flows yet", exact=True)).to_be_visible()


def ready_flow(page: Page) -> None:
    expect(
        region(page, "Test run").get_by_role(
            "button", name="Answers for pay", exact=True
        )
    ).to_be_visible()
    expect(
        region(page, "Test run").get_by_role(
            "button", name="Start test run", exact=True
        )
    ).to_be_visible()


def ready_answers(page: Page) -> None:
    expect(
        region(page, "Test run").get_by_role(
            "textbox", name="Output 1 for pay", exact=True
        )
    ).to_be_visible()


def ready_run(page: Page) -> None:
    expect(page.get_by_role("list", name="Steps", exact=True)).to_be_visible()


def ready_runs(page: Page) -> None:
    expect(
        page.get_by_role("table", name="Runs", exact=True)
        .get_by_role("row")
        .filter(has_text="demo-ui")
    ).to_be_visible()


def ready_graph(page: Page) -> None:
    expect(region(page, "Graph")).to_contain_text(
        "Flow graph: 5 nodes, 4 edges, 4 layers."
    )


def ready_carol_home(page: Page) -> None:
    expect(region(page, "Recent runs")).to_contain_text("No runs yet")
    expect(region(page, "Next steps")).to_contain_text("Review pending tool servers")


def ready_admin_users(page: Page) -> None:
    expect(
        page.get_by_role("table", name="Users", exact=True)
        .get_by_role("row")
        .filter(has_text="Carol Example")
    ).to_be_visible()


def ready_admin_roles_teams(page: Page) -> None:
    expect(
        page.get_by_role("table", name="Roles", exact=True)
        .get_by_role("row")
        .filter(has_text="tenant_admin")
    ).to_be_visible()
    expect(
        page.get_by_role("table", name="Teams", exact=True)
        .get_by_role("row")
        .filter(has_text="finance")
    ).to_be_visible()


def ready_admin_group_mappings(page: Page) -> None:
    expect(
        page.get_by_role("table", name="Group mappings", exact=True)
        .get_by_role("row")
        .filter(has_text="ursitoare-authors")
    ).to_be_visible()


def ready_admin_audit(page: Page) -> None:
    expect(region(page, "Chain verification").get_by_role("status")).to_contain_text(
        "Audit chain verified"
    )
    expect(
        page.get_by_role("table", name="Audit events", exact=True)
        .get_by_role("row")
        .filter(has_text="identity.team_created")
    ).to_be_visible()


def ready_admin_tool_servers(page: Page) -> None:
    expect(
        page.get_by_role("table", name="Tool servers", exact=True)
        .get_by_role("row")
        .filter(has_text="acme")
    ).to_be_visible()


def ready_admin_tool_servers_acme(page: Page) -> None:
    expect(
        page.get_by_role("table", name="Tools", exact=True)
        .get_by_role("row")
        .filter(has_text="lookup_vendor")
    ).to_be_visible()
    expect(
        page.get_by_role("button", name="Approve surface", exact=True)
    ).to_be_visible()


def ready_admin_grants(page: Page) -> None:
    expect(page.get_by_text("No grants", exact=True)).to_be_visible()
    expect(page.get_by_role("combobox", name="Tool", exact=True)).to_be_visible()


def ready_admin_policies(page: Page) -> None:
    expect(
        page.get_by_role("textbox", name="Hand-written Cedar", exact=True)
    ).to_be_visible()


ADMIN_VISITS = [
    ("/admin/users", "Users", ready_admin_users),
    ("/admin/roles-and-teams", "Roles and teams", ready_admin_roles_teams),
    ("/admin/group-mappings", "Group mappings", ready_admin_group_mappings),
    ("/admin/audit", "Audit log", ready_admin_audit),
    ("/admin/tool-servers", "Tool servers", ready_admin_tool_servers),
    (
        "/admin/tool-servers?server=acme",
        "Tool servers",
        ready_admin_tool_servers_acme,
    ),
    ("/admin/grants", "Grants", ready_admin_grants),
    ("/admin/policies", "Policies", ready_admin_policies),
]


@pytest.mark.milestone("M6b")
@pytest.mark.l4("C-f417704e", "C-54891f4b")
def test_signed_out_pages_are_styled(page: Page, fresh_state: None) -> None:
    visual = open_visual(page, "signed-out", WIDE)

    page.goto("/")
    visual.check("/", ready_signed_out_home)
    expect(page.get_by_role("status")).to_have_text("Engine healthy")
    expect(
        page.get_by_role("banner").get_by_role("navigation", name="Main", exact=True)
    ).to_be_visible()
    expect(
        page.get_by_role("heading", name="Ursitoare", level=1, exact=True)
    ).to_be_visible()

    page.goto("/sign-in")
    visual.check("/sign-in", ready_sign_in)
    expect(page.get_by_role("heading", name="Sign in", exact=True)).to_be_visible()
    expect(page.get_by_role("button", name="Sign in", exact=True)).to_have_count(1)

    page.goto("/no-such-page")
    visual.check("/no-such-page", ready_not_found)
    expect(
        page.get_by_role("heading", name="Page not found", exact=True)
    ).to_be_visible()
    expect(
        page.get_by_role("link", name="Go to the landing page", exact=True)
    ).to_be_visible()

    assert visual.csp == []
    assert len(visual.shots) == 3


@pytest.mark.milestone("M6b")
@pytest.mark.l4("C-0462bba1", "C-1beceb27", "C-de5dc745")
def test_alice_builds_tests_and_reads_a_flow(
    page: Page, fresh_state: None, users: dict[str, dict[str, str]]
) -> None:
    visual = open_visual(page, "alice", WIDE, users["alice"]["displayName"])
    login(page, users["alice"])
    nav = page.get_by_role("navigation", name="Main", exact=True)

    expect(
        region(page, "Next steps").get_by_role(
            "link", name="Create your first flow", exact=True
        )
    ).to_be_visible()
    expect(page.get_by_role("link", name="Create a flow", exact=True)).to_be_visible()
    expect(region(page, "Recent runs")).to_contain_text("No runs yet")
    visual.check("/", ready_home_empty, "-empty")

    nav.get_by_role("link", name="Flows", exact=True).click()
    expect(page.get_by_label("Owner team", exact=True)).to_have_value("finance")
    page.get_by_label("Flow name", exact=True).fill("demo-ui")
    visual.check("/flows", ready_flows)
    page.get_by_role("button", name="Create flow", exact=True).click()
    expect(page).to_have_title("Flow demo-ui · Ursitoare")

    page.get_by_role("textbox", name="Flow text", exact=True).fill(DEMO_UI)
    page.get_by_role("button", name="Save version", exact=True).click()
    page.get_by_role("button", name="Validate", exact=True).click()
    expect(region(page, "Diagnostics")).to_contain_text("Valid. 0 errors")
    expect(
        region(page, "Graph").get_by_role(
            "link", name="Open the graph on its own page", exact=True
        )
    ).to_be_visible()
    expect(
        region(page, "Test run").get_by_role(
            "button", name="Start test run", exact=True
        )
    ).to_be_visible()
    expect(
        region(page, "Test run").get_by_role("group", name="Inputs", exact=True)
    ).to_be_visible()

    def top(name: str) -> float:
        box = region(page, name).bounding_box()
        assert box is not None
        return box["y"] + page.evaluate("window.scrollY")

    assert abs(top("Describe a flow") - top("Edit the flow")) <= 8
    assert top("Graph") > top("Describe a flow")
    assert abs(top("Test run") - top("Dry run")) <= 8
    assert page.evaluate("document.documentElement.scrollHeight") <= MAX_FLOW_PAGE_PX
    visual.check("/flows/demo-ui", ready_flow)

    test_run = region(page, "Test run")
    test_run.get_by_role("textbox", name="Vendor name (required)", exact=True).fill(
        "ACME"
    )
    test_run.get_by_role("textbox", name="Amount (required)", exact=True).fill("12.5")
    test_run.get_by_role("button", name="Answers for lookup", exact=True).click()
    test_run.get_by_role("textbox", name="Output 1 for lookup", exact=True).fill(
        LOOKUP_OUTPUT
    )
    test_run.get_by_role("button", name="Answers for pay", exact=True).click()
    test_run.get_by_role("textbox", name="Output 1 for pay", exact=True).fill(
        PAY_OUTPUT
    )
    visual.check("/flows/demo-ui", ready_answers, "-answers")

    test_run.get_by_role("button", name="Start test run", exact=True).click()
    link = test_run.get_by_role("link")
    expect(link).to_have_count(1)
    name = link.get_attribute("aria-label") or link.inner_text()
    assert LINK_NAME.match(name), name
    run_id = name.removeprefix("Open run ")
    link.click()

    expect(page).to_have_url(re.compile(rf"/runs/{re.escape(run_id)}$"))
    status = page.get_by_role("status", name="Run state", exact=True)
    expect(status).to_have_text("State: completed", timeout=20000)
    expect(status).to_have_attribute("data-tone", "success")
    expect(page.get_by_text("Started by Alice Example", exact=True)).to_be_visible()
    previews = page.locator("p.runs-preview")
    expect(previews).to_have_count(3)
    for index in range(3):
        expect(previews.nth(index)).to_have_text(re.compile(r"^\{.+\}$"))
    assert [json.loads(text) for text in previews.all_inner_texts()] == PREVIEWS

    started = page.locator("time").filter(has_text=re.compile(r"^Started ")).first
    started.focus()
    expect(page.get_by_role("tooltip")).to_have_text(
        re.compile(r"^\d{4}-\d\d-\d\d \d\d:\d\d UTC$")
    )
    visual.loaded(ready_run)
    visual.settle()
    page.keyboard.press("Escape")
    expect(page.get_by_role("tooltip")).to_have_count(0)
    visual.shoot("/runs/{run_id}")

    nav.get_by_role("link", name="Runs", exact=True).click()
    row = (
        page.get_by_role("table", name="Runs", exact=True)
        .get_by_role("row")
        .filter(has_text="demo-ui")
    )
    expect(row).to_contain_text("completed")
    expect(row).to_contain_text("Alice Example")
    expect(row).to_contain_text("<1 s")
    visual.check("/runs", ready_runs)

    nav.get_by_role("link", name="Home", exact=True).click()
    expect(region(page, "Recent runs")).to_contain_text(
        f"Run {run_id[-8:]} of demo-ui"
    )
    expect(
        region(page, "Recent flows").get_by_role("link", name="demo-ui", exact=True)
    ).to_be_visible()
    expect(region(page, "Next steps")).to_contain_text("Start a test run")

    def ready_home_after(page_after: Page) -> None:
        expect(page_after.get_by_role("status").filter(has_text="Engine healthy")).to_be_visible()
        expect(region(page_after, "Recent runs")).to_contain_text(
            f"Run {run_id[-8:]} of demo-ui"
        )
        expect(
            region(page_after, "Recent flows").get_by_role(
                "link", name="demo-ui", exact=True
            )
        ).to_be_visible()
        expect(region(page_after, "Next steps")).to_contain_text("Start a test run")

    visual.check("/", ready_home_after)

    page.goto("/flows/demo-ui/graph")
    expect(
        page.get_by_role("heading", name="Graph of demo-ui", level=1, exact=True)
    ).to_be_visible()
    visual.check("/flows/demo-ui/graph", ready_graph)

    assert visual.csp == []
    assert len(visual.shots) == 8


@pytest.mark.milestone("M6b")
@pytest.mark.l4("C-b744f8ee", "C-eca83679")
def test_carol_reads_every_admin_page_and_the_narrow_menu(
    page: Page, fresh_state: None, users: dict[str, dict[str, str]]
) -> None:
    visual = open_visual(page, "carol", WIDE, users["carol"]["displayName"])
    login(page, users["carol"])
    nav = page.get_by_role("navigation", name="Main", exact=True)

    expect(nav.get_by_text("Build", exact=True)).to_be_visible()
    expect(nav.get_by_text("Admin", exact=True)).to_be_visible()
    expect(region(page, "Next steps")).to_contain_text("Review pending tool servers")
    visual.check("/", ready_carol_home)

    for path, heading, ready in ADMIN_VISITS:
        page.goto(path)
        expect(
            page.get_by_role("heading", name=heading, level=1, exact=True)
        ).to_be_visible()
        visual.check(path, ready)

    page.set_viewport_size(NARROW)
    page.goto("/")
    menu = page.get_by_role("button", name="Menu", exact=True)
    expect(menu).to_have_attribute("aria-expanded", "false")
    menu.click()
    expect(
        nav.get_by_role("link", name="Audit log", exact=True)
    ).to_be_visible()

    def ready_narrow(page_narrow: Page) -> None:
        expect(
            page_narrow.get_by_role("navigation", name="Main", exact=True).get_by_role(
                "link", name="Audit log", exact=True
            )
        ).to_be_visible()

    visual.check("/", ready_narrow, "-narrow")

    assert visual.csp == []
    assert len(visual.shots) == 10
