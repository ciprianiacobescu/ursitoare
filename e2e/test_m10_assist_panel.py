"""The mocked Describe a flow panel: rounds, Stop, unsaved edits and fixed errors."""

import json
import re

import pytest
from playwright.sync_api import Page, Route, expect

from conftest import assert_accessible, assert_layout, watch_csp

CSRF = "csrf_" + "a" * 38
T = "2026-12-04T10:00:00.000000Z"
H1 = "sha256:" + "a" * 64
H2 = "sha256:" + "b" * 64
RID = "author_00000000-0000-7000-8000-000000000000"
D1 = "M10-JOURNEY-ASSIST: check an amount against the approved limit"
FLOW_ID = "ap-limit-check"
HOLD = object()
ABORT = object()

ME = {
    "user": {"id": "u_alice", "displayName": "Alice Example", "email": None},
    "tenant": {"id": "tenant-1", "name": "E2E tenant", "reviewProfile": "solo"},
    "capabilities": ["read_flow", "edit_flow", "author_flow"],
    "csrfToken": CSRF,
}
PEOPLE = {"items": []}
FLOW = {
    "flowId": FLOW_ID,
    "ownerTeam": "finance",
    "createdBy": "u_alice",
    "createdAt": T,
    "versionCount": 0,
    "latest": None,
}
V1 = {
    "flowId": FLOW_ID,
    "number": 1,
    "hash": H1,
    "state": "draft",
    "surface": "yaml",
    "author": "u_alice",
    "requestedBy": "u_alice",
    "createdAt": T,
    "validatedAt": None,
    "validationOk": None,
}
V2 = {
    **V1,
    "number": 2,
    "hash": H2,
    "state": "validated",
    "validatedAt": T,
    "validationOk": True,
}
DRAFT = "\n".join(
    [
        'ursitoare: "0.1"',
        f"flow: {FLOW_ID}",
        "version: 1.0.0",
        "inputs:",
        "  type: object",
        "  properties: {}",
        "start: done",
        "nodes:",
        "  done:",
        "    kind: end",
        "    status: completed",
        "",
    ]
)
EDITED = DRAFT.replace("version: 1.0.0", "version: 9.9.9")
RESULT = {
    "ok": True,
    "errors": [],
    "warnings": [],
    "layers_run": ["L1", "L2", "L3"],
}
DETAIL1 = {
    **V1,
    "text": DRAFT,
    "canonical": {"flow": FLOW_ID},
    "result": RESULT,
}
DETAIL2 = {
    **V2,
    "text": DRAFT,
    "canonical": {"flow": FLOW_ID},
    "result": RESULT,
}

E1 = {
    "layer": "L2",
    "code": "L2_UNKNOWN_BLOCK",
    "node": "lookup",
    "path": "/nodes/lookup/uses",
    "message": 'block "crm.lookup_account@1" is not in the catalogue',
}
LINT1 = {
    "layer": "LINT",
    "code": "LINT_NO_GRANT",
    "node": "lookup",
    "path": "/nodes/lookup/uses",
    "message": (
        'block "crm.lookup_account@1" has no grant for your roles or your user; '
        "ask an administrator for a grant"
    ),
}
SITE = {"at": "/nodes/lookup/uses", "tool": "crm.lookup_account@1"}
FACT_SITE = {"at": "/nodes/check/context/0", "tool": "resource://policies/ap-limits"}
CAP1 = {
    "reads_untrusted": True,
    "reads_private": True,
    "has_send_or_pay": True,
    "evidence": {
        "reads_untrusted": [SITE],
        "reads_private": [SITE, FACT_SITE],
        "has_send_or_pay": [SITE],
    },
}
CAP2 = {
    "reads_untrusted": False,
    "reads_private": True,
    "has_send_or_pay": False,
    "evidence": {
        "reads_untrusted": [],
        "reads_private": [FACT_SITE],
        "has_send_or_pay": [],
    },
}
ROW1 = {
    "requestId": RID,
    "flowId": FLOW_ID,
    "round": 1,
    "maxRounds": 5,
    "state": "open",
    "endReason": None,
    "outcome": "errors",
    "draft": {
        "hash": H1,
        "number": 1,
        "state": "draft",
        "created": True,
        "requestedBy": "u_alice",
    },
    "errors": [E1],
    "warnings": [],
    "lint": [LINT1],
    "truncated": False,
    "capabilities": CAP1,
    "decisionId": "dec_1",
    "errorCode": None,
}
ROW2 = {
    **ROW1,
    "round": 2,
    "state": "converged",
    "endReason": "clean",
    "outcome": "clean",
    "draft": {
        "hash": H2,
        "number": 2,
        "state": "validated",
        "created": True,
        "requestedBy": "u_alice",
    },
    "errors": [],
    "lint": [],
    "capabilities": CAP2,
}


def _request_body(request: object) -> object:
    data = getattr(request, "post_data")
    if data is None:
        return None
    try:
        return json.loads(data)
    except json.JSONDecodeError:
        return data


def answer(page: Page, path: str, *replies: object, method: str = "GET") -> list[dict[str, object]]:
    pattern = re.compile(rf"/api/v1/{re.escape(path)}(?:\?.*)?$")
    hits: list[dict[str, object]] = []

    def handler(route: Route) -> None:
        if route.request.method.upper() != method:
            route.fallback()
            return
        hit: dict[str, object] = {
            "headers": route.request.headers,
            "body": _request_body(route.request),
        }
        hits.append(hit)
        reply = replies[min(len(hits) - 1, len(replies) - 1)]
        if reply is HOLD:
            hit["route"] = route
            return
        if reply is ABORT:
            route.abort()
            return
        status, body = reply
        route.fulfill(status=status, content_type="application/json", body=json.dumps(body))

    page.route(pattern, handler)
    return hits


def key_of(hit: dict[str, object]) -> str | None:
    headers = hit["headers"]
    if not isinstance(headers, dict):
        return None
    for name, value in headers.items():
        if isinstance(name, str) and name.lower() == "idempotency-key" and isinstance(value, str):
            return value
    return None


def region(page: Page, name: str):
    return page.get_by_role("region", name=name, exact=True)


def panel(page: Page):
    return region(page, "Describe a flow")


def start(page: Page) -> tuple[list[str], dict[str, list[dict[str, object]]]]:
    csp = watch_csp(page)
    page.set_viewport_size({"width": 1366, "height": 860})
    answer(page, "me", (200, ME))
    answer(page, "people", (200, PEOPLE))
    answer(page, f"flows/{FLOW_ID}", (200, FLOW))
    versions = answer(
        page,
        f"flows/{FLOW_ID}/versions",
        (200, {"items": [], "next_cursor": None}),
        (200, {"items": [V2, V1], "next_cursor": None}),
    )
    hits = {
        "versions": versions,
        "v1": answer(page, f"flows/{FLOW_ID}/versions/{H1.replace(':', '%3A')}", (200, DETAIL1)),
        "v2": answer(page, f"flows/{FLOW_ID}/versions/{H2.replace(':', '%3A')}", (200, DETAIL2)),
    }
    return csp, hits


def open_editor(page: Page) -> None:
    page.goto(f"/flows/{FLOW_ID}")
    expect(panel(page)).to_be_visible()


@pytest.mark.l4("C-b61f6e36")
def test_two_rounds_then_the_saved_draft_is_loaded(page: Page) -> None:
    csp, hits = start(page)
    posts = answer(page, "author-requests", (201, ROW1), method="POST")
    round_posts = answer(page, f"author-requests/{RID}/rounds", (201, ROW2), method="POST")
    open_editor(page)
    panel(page).get_by_role("textbox", name="Describe the flow", exact=True).fill(D1)
    panel(page).get_by_role("button", name="Draft the flow", exact=True).click()
    items = panel(page).get_by_role("list", name="Rounds", exact=True).get_by_role("listitem")
    expect(items.nth(0)).to_contain_text("Round 1 of 5: 1 error, 1 lint finding")
    expect(items.nth(0)).to_contain_text("L2_UNKNOWN_BLOCK /nodes/lookup/uses")
    expect(items.nth(0)).to_contain_text("LINT_NO_GRANT /nodes/lookup/uses")
    expect(items.nth(1)).to_contain_text("Round 2 of 5: no problems")
    expect(items.nth(1)).to_contain_text("Reads private data: /nodes/check/context/0")
    expect(panel(page).get_by_role("status")).to_have_text(
        "Draft ready: version 2 (validated). It is in the editor."
    )
    expect(
        page.get_by_role("status").filter(has_text="Version 2 saved and validated.")
    ).to_be_visible()
    expect(page.get_by_role("button", name="Open version 2", exact=True)).to_be_visible()

    assert len(posts) == 1
    assert posts[0]["body"] == {"flowId": FLOW_ID, "description": D1}
    assert len(round_posts) == 1
    assert round_posts[0]["body"] == {}
    first_key = key_of(posts[0])
    second_key = key_of(round_posts[0])
    assert first_key and second_key and first_key != second_key
    assert len(hits["v2"]) == 1

    page.set_viewport_size({"width": 390, "height": 844})
    assert csp == []
    assert_accessible(page)
    assert_layout(page, 72)


@pytest.mark.l4("C-b61f6e36")
def test_stop_ends_after_the_round_in_flight(page: Page) -> None:
    csp, hits = start(page)
    posts = answer(page, "author-requests", HOLD, method="POST")
    round_posts = answer(page, f"author-requests/{RID}/rounds", (201, ROW2), method="POST")
    open_editor(page)
    panel(page).get_by_role("textbox", name="Describe the flow", exact=True).fill(D1)
    with page.expect_request(re.compile(r"/api/v1/author-requests(?:\?.*)?$")):
        panel(page).get_by_role("button", name="Draft the flow", exact=True).click()
    stop = panel(page).get_by_role("button", name="Stop", exact=True)
    expect(stop).to_be_visible()
    stop.click()
    route = posts[0]["route"]
    assert isinstance(route, Route)
    route.fulfill(status=201, content_type="application/json", body=json.dumps(ROW1))
    expect(panel(page).get_by_role("status")).to_have_text(
        "Stopped after round 1. The latest draft is saved as version 1."
    )
    expect(page.get_by_role("textbox", name="Flow text", exact=True)).to_contain_text(
        "version: 1.0.0"
    )
    assert len(posts) == 1
    assert len(round_posts) == 0
    assert len(hits["v1"]) == 1
    assert csp == []
    assert_accessible(page)
    assert_layout(page, 72)


@pytest.mark.l4("C-b61f6e36")
def test_unsaved_edits_are_kept_until_the_draft_is_loaded(page: Page) -> None:
    csp, hits = start(page)
    posts = answer(page, "author-requests", (201, ROW1), method="POST")
    round_posts = answer(page, f"author-requests/{RID}/rounds", (201, ROW2), method="POST")
    open_editor(page)
    page.get_by_role("textbox", name="Flow text", exact=True).fill(EDITED)
    panel(page).get_by_role("textbox", name="Describe the flow", exact=True).fill(D1)
    panel(page).get_by_role("button", name="Draft the flow", exact=True).click()
    items = panel(page).get_by_role("list", name="Rounds", exact=True).get_by_role("listitem")
    expect(items.nth(0)).to_contain_text("Round 1 of 5: 1 error, 1 lint finding")
    expect(items.nth(1)).to_contain_text("Round 2 of 5: no problems")
    expect(panel(page).get_by_role("status")).to_have_text(
        "The draft is saved as version 2. Your editor has unsaved changes."
    )
    load = panel(page).get_by_role("button", name="Load the draft", exact=True)
    expect(load).to_be_visible()
    expect(
        page.get_by_role("status").filter(has_text="Version 2 saved and validated.")
    ).to_have_count(0)
    assert len(hits["v2"]) == 0
    load.click()
    expect(
        page.get_by_role("status").filter(has_text="Version 2 saved and validated.")
    ).to_be_visible()
    assert len(hits["v2"]) == 1
    assert len(posts) == 1
    assert len(round_posts) == 1
    assert csp == []
    assert_accessible(page)
    assert_layout(page, 72)


@pytest.mark.l4("C-b61f6e36")
def test_a_network_failure_repeats_the_key_and_a_refusal_has_its_text(page: Page) -> None:
    csp, hits = start(page)
    posts = answer(
        page,
        "author-requests",
        ABORT,
        (409, {"error": {"code": "IDEMPOTENCY_IN_PROGRESS", "message": "sk-secret"}}),
        (201, ROW1),
        method="POST",
    )
    round_posts = answer(
        page,
        f"author-requests/{RID}/rounds",
        (503, {"error": {"code": "EGRESS_UNAVAILABLE", "message": "sk-secret"}}),
        method="POST",
    )
    open_editor(page)
    panel(page).get_by_role("textbox", name="Describe the flow", exact=True).fill(D1)
    draft = panel(page).get_by_role("button", name="Draft the flow", exact=True)
    alert = panel(page).get_by_role("alert")
    draft.click()
    expect(alert).to_have_text("The round is still running. Wait a moment and try again.")
    expect(alert).to_have_count(1)
    assert "sk-secret" not in page.content()
    assert len(posts) == 2
    first_key = key_of(posts[0])
    second_key = key_of(posts[1])
    assert first_key and first_key == second_key

    draft.click()
    expect(alert).to_have_text("Calls to models are not set up on this server. Ask an administrator.")
    items = panel(page).get_by_role("list", name="Rounds", exact=True).get_by_role("listitem")
    expect(items).to_have_count(1)
    expect(items.nth(0)).to_contain_text("Round 1 of 5: 1 error, 1 lint finding")
    expect(panel(page)).not_to_contain_text("Draft ready")
    expect(panel(page)).not_to_contain_text("Stopped after")
    assert len(hits["v1"]) == 1
    assert len(round_posts) == 1
    assert "sk-secret" not in page.content()
    assert csp == []
    assert_accessible(page)
    assert_layout(page, 72)
