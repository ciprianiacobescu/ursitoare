"""FB-001: cards on the run page keep their content at the top (C-a4af8939)."""

import json
import re

import pytest
from playwright.sync_api import Page, expect

from conftest import assert_accessible, assert_layout, watch_csp

HASH = "sha256:" + "ab" * 32

RUN = {
    "id": "run_1",
    "flowId": "demo-pay",
    "flowHash": HASH,
    "mode": "mock",
    "trigger": "test",
    "state": "completed",
    "ownerTeam": "finance",
    "principal": {"userId": "user-1", "kind": "human"},
    "terminalNode": None,
    "error": None,
    "inputRef": None,
    "outputRef": None,
    "createdAt": "2026-12-01T09:59:59.000000Z",
    "startedAt": "2026-12-01T10:00:00.000000Z",
    "endedAt": "2026-12-01T10:00:07.300000Z",
}

STEP = {
    "seq": 0,
    "nodeId": "extract",
    "kind": "llm.extract",
    "state": "completed",
    "outcome": None,
    "effectSeq": 0,
    "attempt": 1,
    "inputRef": None,
    "outputRef": None,
    "error": None,
    "idemKey": None,
    "policyDecisionId": None,
    "taint": [],
    "hooks": [],
    "startedAt": "2026-12-01T10:00:00.000000Z",
    "endedAt": "2026-12-01T10:00:07.300000Z",
}

CALL = {
    "callId": "run_1:extract:0:0:1:0",
    "nodeId": "extract",
    "effectSeq": 0,
    "turn": 0,
    "attempt": 1,
    "generation": 0,
    "state": "received",
    "modelAlias": "haiku-fast",
    "providerId": "prov_1",
    "snapshotResolved": "fake-haiku-2026-12-01",
    "snapshotReported": None,
    "requestDigest": "rq1",
    "responseDigest": "rs1",
    "inputTokens": 120,
    "outputTokens": 45,
    "costMicros": 303,
    "currency": "USD",
    "taint": ["extracted"],
    "reissueCount": 0,
    "supersedes": None,
    "decisionId": None,
    "errorCode": None,
    "startedAt": "2026-12-01T10:00:00.000000Z",
    "endedAt": "2026-12-01T10:00:07.300000Z",
    "attempts": [
        {
            "issuedAt": "2026-12-01T10:00:00.000000Z",
            "requestDigest": "rq1",
            "responseDigest": "rs1",
            "inputTokens": 120,
            "outputTokens": 45,
            "costMicros": 303,
            "outcome": "received",
        }
    ],
}


def answer(page: Page, path: str, body: dict) -> None:
    def handle(route) -> None:
        route.fulfill(status=200, content_type="application/json", body=json.dumps(body))

    page.route(re.compile(r".*/api/v1" + path + r"(\?.*)?$"), handle)


def mock_run(page: Page) -> None:
    answer(
        page,
        "/me",
        {
            "user": {"id": "user-1", "displayName": "Alice Example", "email": None},
            "tenant": {"id": "tenant-1", "name": "E2E tenant", "reviewProfile": "solo"},
            "capabilities": ["read_run", "read_flow"],
            "csrfToken": "csrf_" + "a" * 38,
        },
    )
    answer(
        page,
        "/people",
        {"items": [{"userId": "user-1", "displayName": "Alice Example", "kind": "human"}]},
    )
    answer(page, "/runs/run_1", RUN)
    answer(page, "/runs/run_1/steps", {"items": [STEP], "next_cursor": None})
    answer(page, "/runs/run_1/llm-calls", {"items": [CALL], "next_cursor": None})


GAPS = """(name) => {
  const region = Array.from(document.querySelectorAll('.ui-section'))
    .find((el) => el.querySelector('.ui-section-title')?.textContent === name);
  if (!region) return null;
  const title = region.querySelector('.ui-section-title');
  const content = Array.from(region.children)
    .find((child) => child !== title && !child.classList.contains('ui-section-actions'));
  const card = region.getBoundingClientRect();
  // The title's own box stretches with its grid row, so the gap is measured from the title's text.
  const text = document.createRange();
  text.selectNodeContents(title);
  const heading = text.getBoundingClientRect();
  const body = content.getBoundingClientRect();
  // The two cards share a grid row and are stretched to one height, so the content's own height is what differs.
  const contentHeight = Array.from(content.children)
    .reduce((sum, child) => sum + child.getBoundingClientRect().height, 0);
  return { cardHeight: card.height, contentHeight, gap: body.top - heading.bottom };
}
"""


@pytest.mark.l4("C-a4af8939")
def test_section_cards_keep_their_content_at_the_top(page: Page) -> None:
    page.set_viewport_size({"width": 1366, "height": 860})
    violations = watch_csp(page)
    mock_run(page)

    page.goto("/runs/run_1")
    steps = page.get_by_role("list", name="Steps")
    expect(steps.get_by_role("button", name="extract", exact=True)).to_be_visible()
    steps.get_by_role("button", name="extract", exact=True).click()

    timeline = page.get_by_role("region", name="Timeline", exact=True)
    details = page.get_by_role("region", name="Step details", exact=True)
    expect(details).to_contain_text("Model alias")
    expect(details).to_contain_text("haiku-fast")
    calls = page.get_by_role("list", name="LLM calls")
    expect(calls.get_by_role("listitem")).to_have_count(1)
    expect(calls.get_by_role("listitem").first).to_contain_text("extract · attempt 1 · received")

    timeline_gap = page.evaluate(GAPS, "Timeline")
    details_gap = page.evaluate(GAPS, "Step details")
    assert timeline_gap is not None and details_gap is not None

    assert details_gap["contentHeight"] > timeline_gap["contentHeight"], (
        f"Step details holds more than Timeline: {details_gap} vs {timeline_gap}"
    )
    assert timeline_gap["gap"] > 0, timeline_gap
    assert details_gap["gap"] > 0, details_gap
    assert abs(timeline_gap["gap"] - details_gap["gap"]) <= 1, (
        "the short and tall cards keep the same gap between the title and first content: "
        f"{timeline_gap['gap']} vs {details_gap['gap']}"
    )
    assert timeline_gap["gap"] <= 24, (
        f"Timeline's first content starts directly under the title: {timeline_gap['gap']}px"
    )

    expect(timeline).to_be_visible()
    expect(details).to_be_visible()
    assert_layout(page)
    assert_accessible(page)
    assert violations == []
