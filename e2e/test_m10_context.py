"""The M10 Context sources page: mocked API answers, no sign-in (test-plan-browser.md)."""

import json
import re

import pytest
from playwright.sync_api import Page, Route, expect

from conftest import assert_accessible, assert_layout, watch_csp

CSRF = "csrf_" + "a" * 38
EMPTY = (200, {"items": [], "next_cursor": None})
AT = "2026-12-10T09:00:00.000000Z"
URI = "resource://policies/ap-limits"
TEXT_7500 = "AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved."
TEXT_9000 = "AP-LIMIT-9000: Invoices up to 9000 EUR are auto-approved."
D1 = "sha256:178dedee4e08b38390718b684731353f32d2ed2b305dcf48e9513d6ed29ae7f9"
D2 = "sha256:77961307d4a6d7501928a7ad5fd31d3225c42beb85135142fbf3db32ab37ddca"
LONGURI = "resource://" + "/".join(f"segment-{n:02d}" for n in range(18))


def ME(*caps: str) -> dict[str, object]:
    return {
        "user": {"id": "user-1", "displayName": "Carol Example", "email": None},
        "tenant": {"id": "tenant-1", "name": "E2E tenant", "reviewProfile": "solo"},
        "capabilities": list(caps),
        "csrfToken": CSRF,
    }


CAROL = ME("register_context_source", "read_context")
BOB = ME("read_context")


def ID(n: int) -> str:
    return f"ctx_00000000-0000-7000-8000-{n:012x}"


SRC0: dict[str, object] = {
    "id": ID(0),
    "uri": URI,
    "title": "AP approval limits",
    "ownerTeam": "finance",
    "dataClass": "private",
    "tier": "approved",
    "state": "active",
    "currentVersion": 1,
    "createdBy": "u_carol",
    "createdAt": AT,
    "updatedAt": AT,
}
VER1: dict[str, object] = {
    "version": 1,
    "digest": D1,
    "tokens": 15,
    "retired": False,
    "createdBy": "u_carol",
    "createdAt": AT,
    "text": TEXT_7500,
}
DET0: dict[str, object] = {**SRC0, "digest": D1, "tokens": 15, "versions": [VER1]}
VER2: dict[str, object] = {
    **VER1,
    "version": 2,
    "digest": D2,
    "text": TEXT_9000,
    "createdAt": "2026-12-10T10:30:00.000000Z",
}
VER3: dict[str, object] = {
    **VER2,
    "version": 3,
    "retired": True,
    "createdAt": "2026-12-11T08:05:59.123456Z",
}
SRC2: dict[str, object] = {**SRC0, "currentVersion": 2}
DET2: dict[str, object] = {
    **DET0,
    "currentVersion": 2,
    "digest": D2,
    "versions": [VER1, VER2],
}
SRCR: dict[str, object] = {**SRC0, "state": "retired", "currentVersion": 3}
DET3: dict[str, object] = {
    **DET0,
    "state": "retired",
    "currentVersion": 3,
    "digest": D2,
    "versions": [VER1, VER2, VER3],
}
SRCL: dict[str, object] = {**SRC0, "id": ID(2), "uri": LONGURI, "title": "t" * 120}
DETL: dict[str, object] = {
    **SRCL,
    "digest": "sha256:" + "4" * 64,
    "tokens": 150,
    "versions": [{**VER1, "tokens": 150, "digest": "sha256:" + "4" * 64, "text": "b" * 600}],
}


def L(*items: object) -> tuple[int, dict[str, object]]:
    return (200, {"items": list(items), "next_cursor": None})


def refused(status: int, code: str, **details: object) -> tuple[int, dict[str, object]]:
    return (status, {"error": {"code": code, "message": "sk-secret", "details": details}})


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
    answer(
        page,
        "me/teams",
        (200, {"items": [{"id": "finance"}], "next_cursor": None}),
    )
    return csp


def checked(page: Page) -> None:
    assert_layout(page, 72)
    assert_accessible(page)


def lst(page: Page, *replies: object) -> list[dict[str, object]]:
    return answer(page, "context-sources", *replies)


def reg(page: Page, *replies: object) -> list[dict[str, object]]:
    return answer(page, "context-sources", *replies, method="POST")


def det(page: Page, n: int, *replies: object) -> list[dict[str, object]]:
    return answer(page, f"context-sources/{ID(n)}", *replies)


def ver(page: Page, n: int, *replies: object) -> list[dict[str, object]]:
    return answer(page, f"context-sources/{ID(n)}/versions", *replies, method="POST")


def ret(page: Page, n: int, *replies: object) -> list[dict[str, object]]:
    return answer(page, f"context-sources/{ID(n)}/retire", *replies, method="POST")


def admin_links(page: Page):
    nav = page.get_by_role("navigation", name="Main", exact=True)
    return nav.get_by_role("list", name="Admin", exact=True).get_by_role("link")


@pytest.mark.milestone("M10")
@pytest.mark.l4("C-fc7bb860")
@pytest.mark.parametrize("variant", ["carol", "failed", "bob"])
def test_entry_shows_for_register_context_source_only(page: Page, variant: str) -> None:
    if variant == "carol":
        csp = start(page, CAROL)
        lst(page, EMPTY)
        page.goto("/admin/context-sources")
        expect(page).to_have_title("Context sources · Ursitoare")
        expect(page.get_by_role("heading", name="Context sources", exact=True, level=1)).to_be_visible()
        expect(admin_links(page)).to_have_text(["Context sources"])
        expect(admin_links(page).first).to_have_attribute("aria-current", "page")
        expect(region(page, "Sources")).to_contain_text("No context sources")
        register = form(page, "Register a source")
        uri = register.get_by_role("textbox", name="Source URI", exact=True)
        expect(uri).to_be_visible()
        expect(uri).to_have_accessible_description(re.compile("cannot be reused"))
        expect(register.get_by_role("textbox", name="Title", exact=True)).to_be_visible()
        expect(register.get_by_role("textbox", name="Owner team", exact=True)).to_have_value("finance")
        expect(register.get_by_role("textbox", name="Text", exact=True)).to_be_visible()
        data_class = register.get_by_role("combobox", name="Data class", exact=True)
        expect(data_class.locator("option")).to_have_text(["Private", "Public"])
        expect(data_class).to_have_value("private")
        expect(register.get_by_role("button", name="Register source", exact=True)).to_be_visible()
        checked(page)
    elif variant == "failed":
        csp = start(page, CAROL)
        hits = lst(page, refused(500, "INTERNAL"))
        missing = det(page, 5, refused(404, "NOT_FOUND"))
        page.goto(f"/admin/context-sources?source={ID(5)}")
        expect(region(page, "Sources").get_by_role("alert")).to_have_text(
            "The engine hit an unexpected problem. Try again, and tell an administrator if it keeps happening."
        )
        expect(form(page, "Register a source")).to_be_visible()
        expect(page.get_by_text("No source has that id.", exact=True)).to_be_visible()
        expect(page.get_by_role("heading", name=re.compile(r"^Source "))).to_have_count(0)
        assert len(hits) == 1
        assert len(missing) == 1
    else:
        csp = start(page, BOB)
        hits = lst(page, EMPTY)
        page.goto("/admin/context-sources")
        expect(page.get_by_role("alert")).to_have_count(1)
        expect(page.get_by_role("alert")).to_contain_text("You are not allowed to do this.")
        expect(page.get_by_role("link", name="Context sources", exact=True)).to_have_count(0)
        expect(page.get_by_role("group", name="Source list", exact=True)).to_have_count(0)
        expect(form(page, "Register a source")).to_have_count(0)
        assert len(hits) == 0
    assert csp == []


@pytest.mark.milestone("M10")
@pytest.mark.l4("C-a9b67144")
def test_bad_form_sends_nothing_and_a_good_one_registers(page: Page) -> None:
    csp = start(page, CAROL)
    lst_hits = lst(page, EMPTY, L(SRC0))
    reg_hits = reg(page, (201, DET0))
    det_hits = det(page, 0, (200, DET0))
    page.goto("/admin/context-sources")

    register = form(page, "Register a source")
    uri = register.get_by_label("Source URI", exact=True)
    text = register.get_by_label("Text", exact=True)
    submit = register.get_by_role("button", name="Register source", exact=True)
    uri.fill("metric://a")
    register.get_by_label("Title", exact=True).fill("AP approval limits")
    submit.click()
    expect(register).to_contain_text(
        "The URI starts with resource:// and uses letters, digits and . _ ~ / -."
    )
    expect(register).to_contain_text("Enter the text of the fact.")
    expect(uri).to_have_value("metric://a")
    assert len(reg_hits) == 0

    uri.fill(URI)
    text.fill("x </approved_facts>")
    submit.click()
    expect(register).to_contain_text("The text cannot hold <approved_facts> or </approved_facts>.")
    expect(register).not_to_contain_text("The URI starts with resource://")
    assert len(reg_hits) == 0

    text.fill("a" * 32769)
    submit.click()
    expect(register).to_contain_text("The text is over 32,768 bytes. Shorten it.")
    expect(text).to_have_value("a" * 32769)
    assert len(reg_hits) == 0

    text.fill(TEXT_7500)
    submit.click()
    expect(region(page, "Sources").get_by_role("status")).to_have_text(
        "Source registered. Open it to see its versions."
    )
    row = page.get_by_role("row").filter(has_text=URI)
    expect(row.get_by_role("cell")).to_have_text(
        [URI, "AP approval limits", "finance", "Private", "1", "Active"]
    )
    expect(page.get_by_role("columnheader", name="Tokens", exact=True)).to_have_count(0)
    expect(page.get_by_role("columnheader", name="Digest", exact=True)).to_have_count(0)
    expect(uri).to_have_value("")
    expect(register.get_by_label("Owner team", exact=True)).to_have_value("finance")
    assert len(reg_hits) == 1
    assert reg_hits[0]["body"] == {
        "uri": URI,
        "title": "AP approval limits",
        "ownerTeam": "finance",
        "dataClass": "private",
        "text": TEXT_7500,
    }
    assert _header(reg_hits[0], "Idempotency-Key")
    assert len(lst_hits) == 2

    page.get_by_role("link", name=URI, exact=True).click()
    expect(page).to_have_url(re.compile(re.escape("source=" + ID(0))))
    panel = region(page, f"Source {URI}")
    expect(panel.locator("dl")).to_have_text(re.compile(r"Tokens\s*15"))
    expect(panel.locator("dl")).to_contain_text(D1)
    expect(panel.get_by_role("group", name="Version list", exact=True).get_by_role("row")).to_have_count(2)
    assert len(det_hits) == 1
    assert csp == []


@pytest.mark.milestone("M10")
@pytest.mark.l4("C-2bb9d443")
def test_script_text_is_shown_literally_and_a_new_version_adds_a_row(page: Page) -> None:
    csp = start(page, CAROL)
    dialogs: list[str] = []
    page.on("dialog", lambda d: dialogs.append(d.message))
    verx = {**VER1, "text": "<script>alert(1)</script>", "tokens": 7}
    detx = {**DET0, "tokens": 7, "versions": [verx]}
    detx2 = {**DET2, "versions": [verx, VER2]}
    lst_hits = lst(page, L(SRC0), L(SRC2))
    det_hits = det(page, 0, (200, detx), (200, detx2))
    ver_hits = ver(page, 0, (201, detx2))
    page.goto(f"/admin/context-sources?source={ID(0)}")

    panel = region(page, f"Source {URI}")
    expect(region(page, "Current text").locator("pre")).to_have_text("<script>alert(1)</script>")
    assert page.locator("script", has_text="alert(1)").count() == 0
    assert dialogs == []
    expect(panel.locator("dl")).to_have_text(re.compile(r"Tokens\s*7"))
    versions = panel.get_by_role("group", name="Version list", exact=True)
    expect(versions.get_by_role("row")).to_have_count(2)
    new = form(page, "New version")
    text = new.get_by_label("Text", exact=True)
    expect(text).to_have_value("<script>alert(1)</script>")

    new.get_by_role("button", name="Add version", exact=True).click()
    expect(new).to_contain_text("That text is the current version.")
    assert len(ver_hits) == 0

    text.fill(TEXT_9000)
    new.get_by_role("button", name="Add version", exact=True).click()
    expect(panel.get_by_role("status")).to_have_text("Version 2 added.")
    expect(versions.get_by_role("row")).to_have_count(3)
    expect(versions.get_by_role("row").nth(1)).to_have_text(
        re.compile(r"2\s*2026-12-10 10:30 UTC\s*u_carol\s*15\s*Current")
    )
    expect(versions.get_by_role("row").nth(2)).to_have_text(
        re.compile(r"1\s*2026-12-10 09:00 UTC\s*u_carol\s*7\s*Earlier")
    )
    expect(panel.locator("dl")).to_have_text(re.compile(r"Version\s*2"))
    expect(panel.locator("dl")).to_contain_text(D2)
    expect(region(page, "Current text").locator("pre")).to_have_text(TEXT_9000)
    expect(text).to_have_value(TEXT_9000)
    assert len(ver_hits) == 1
    assert ver_hits[0]["body"] == {"text": TEXT_9000}
    assert _header(ver_hits[0], "Idempotency-Key")
    assert len(det_hits) == 2
    assert len(lst_hits) == 2
    assert csp == []


@pytest.mark.milestone("M10")
@pytest.mark.l4("C-6f8c7061")
def test_retire_waits_for_its_confirmation(page: Page) -> None:
    csp = start(page, CAROL)
    lst_hits = lst(page, L(SRC2), L(SRCR))
    det_hits = det(page, 0, (200, DET2), (200, DET3))
    ret_hits = ret(page, 0, (200, DET3))
    page.goto(f"/admin/context-sources?source={ID(0)}")

    panel = region(page, f"Source {URI}")
    retire = panel.get_by_role("button", name="Retire source", exact=True)
    retire.click()
    dialog = page.get_by_role("dialog", name="Retire source?", exact=True)
    expect(dialog).to_contain_text(
        f"Retire {URI}? Flows that name it fail validation and their runs fail."
    )
    expect(dialog.get_by_role("button", name="Confirm retire", exact=True)).to_be_visible()
    expect(dialog.get_by_role("button", name="Cancel", exact=True)).to_be_focused()
    assert len(ret_hits) == 0

    dialog.get_by_role("button", name="Cancel", exact=True).click()
    expect(dialog).not_to_be_visible()
    expect(retire).to_be_visible()
    assert len(ret_hits) == 0

    retire.click()
    dialog.get_by_role("button", name="Confirm retire", exact=True).click()
    expect(panel.get_by_role("status")).to_have_text("Source retired.")
    expect(panel).to_contain_text("This source is retired. Its URI cannot be used again.")
    expect(panel.locator("dl")).to_have_text(re.compile(r"State\s*Retired"))
    expect(form(page, "New version")).to_have_count(0)
    expect(page.get_by_role("button", name="Retire source", exact=True)).to_have_count(0)
    versions = panel.get_by_role("group", name="Version list", exact=True)
    expect(versions.get_by_role("row")).to_have_count(4)
    expect(versions.get_by_role("row").nth(1)).to_have_text(
        re.compile(r"3\s*2026-12-11 08:05 UTC\s*u_carol\s*15\s*Retired")
    )
    expect(
        page.get_by_role("group", name="Source list", exact=True).get_by_role("row").nth(1).get_by_role("cell").last
    ).to_have_text("Retired")
    assert len(ret_hits) == 1
    assert ret_hits[0]["body"] == {}
    assert _header(ret_hits[0], "Idempotency-Key")
    assert len(det_hits) == 2
    assert len(lst_hits) == 2
    assert csp == []


@pytest.mark.milestone("M10")
@pytest.mark.l4("C-4cd7c4f2")
def test_each_refusal_has_its_fixed_text(page: Page) -> None:
    csp = start(page, CAROL)
    lst_hits = lst(page, L(SRC0))
    det_hits = det(page, 0, (200, DET0))
    reg_hits = reg(
        page,
        refused(409, "ALREADY_EXISTS"),
        refused(403, "FORBIDDEN", decisionId="dec_1"),
        (201, {"junk": 1}),
    )
    ver_hits = ver(page, 0, refused(409, "CONTEXT_SOURCE_RETIRED"))
    ret_hits = ret(page, 0, refused(404, "NOT_FOUND"))
    page.goto(f"/admin/context-sources?source={ID(0)}")

    panel = region(page, f"Source {URI}")
    register = form(page, "Register a source")
    uri = register.get_by_label("Source URI", exact=True)
    uri.fill("resource://p/x")
    register.get_by_label("Title", exact=True).fill("T")
    register.get_by_label("Text", exact=True).fill("t")
    submit = register.get_by_role("button", name="Register source", exact=True)
    for message in (
        "That URI is already registered, even if the source is retired. Choose another URI.",
        "You are not allowed to do this. If you think you should be, give the decision id to an administrator. Decision id: dec_1",
        "The engine sent an answer this page cannot read.",
    ):
        submit.click()
        expect(register.get_by_role("alert")).to_have_text(message)
        expect(uri).to_have_value("resource://p/x")
    assert len(reg_hits) == 3
    assert len(lst_hits) == 1
    assert len(det_hits) == 1

    new = form(page, "New version")
    new.get_by_label("Text", exact=True).fill(TEXT_9000)
    new.get_by_role("button", name="Add version", exact=True).click()
    expect(new.get_by_role("alert")).to_have_text(
        "This source is retired. Its text can no longer change."
    )
    expect(new.get_by_label("Text", exact=True)).to_have_value(TEXT_9000)
    assert len(ver_hits) == 1
    assert len(det_hits) == 1

    panel.get_by_role("button", name="Retire source", exact=True).click()
    page.get_by_role("dialog", name="Retire source?", exact=True).get_by_role(
        "button", name="Confirm retire", exact=True
    ).click()
    expect(panel.get_by_role("alert")).to_have_count(1)
    expect(panel.get_by_role("alert")).to_have_text("That source does not exist.")
    expect(new.get_by_role("alert")).to_have_count(0)
    expect(page.get_by_role("dialog")).to_have_count(0)
    assert "sk-secret" not in page.content()
    assert len(ret_hits) == 1
    assert len(det_hits) == 1
    assert len(lst_hits) == 1
    assert csp == []


@pytest.mark.milestone("M10")
@pytest.mark.l4("C-150e8372")
def test_long_values_lay_out_at_both_sizes(page: Page) -> None:
    csp = start(page, CAROL)
    lst(page, L(SRCL))
    det(page, 2, (200, DETL))

    for width, height in ((1366, 860), (390, 844)):
        page.set_viewport_size({"width": width, "height": height})
        page.goto("/admin/context-sources")
        expect(page.get_by_role("link", name=LONGURI, exact=True)).to_be_visible()
        checked(page)
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

        page.get_by_role("link", name=LONGURI, exact=True).click()
        expect(
            page.get_by_role("heading", name="Source " + LONGURI[:79] + "…", exact=True, level=2)
        ).to_be_visible()
        expect(region(page, "Current text").locator("pre")).to_have_text("b" * 600)
        expect(page.locator("dl")).to_contain_text(LONGURI)
        expect(page.locator("dl")).to_have_text(re.compile(r"Tokens\s*150"))
        checked(page)
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

        register = form(page, "Register a source")
        for label in ("Source URI", "Title", "Owner team", "Data class", "Text"):
            expect(register.get_by_label(label, exact=True)).to_have_count(1)
        expect(form(page, "New version").get_by_label("Text", exact=True)).to_have_count(1)

        page.get_by_role("button", name="Retire source", exact=True).click()
        expect(page.get_by_role("dialog", name="Retire source?", exact=True)).to_contain_text(
            "Retire " + LONGURI[:79] + "…?"
        )
        checked(page)
        page.get_by_role("button", name="Cancel", exact=True).click()
    assert csp == []
