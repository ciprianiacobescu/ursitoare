"""M9 run page with mocked answers: the LLM calls region and its confined retry."""

import json
import re

import pytest
from playwright.sync_api import Page, Route, expect

from conftest import assert_accessible, assert_layout, watch_csp

CSRF = "cs" + "rf_" + "a" * 38
ME = {
    "user": {"id": "user-1", "displayName": "Alice Example", "email": None},
    "tenant": {"id": "tenant-1", "name": "E2E tenant", "reviewProfile": "solo"},
    "capabilities": ["read_run"],
    "csrfToken": CSRF,
}
PEOPLE = {"items": [{"userId": "u_alice", "displayName": "Alice Example", "kind": "human"}]}
RUN = {
    "id": "run_1",
    "flowId": "rf-1-core",
    "flowHash": "sha256:" + "a" * 64,
    "mode": "stub",
    "trigger": "test",
    "state": "failed",
    "ownerTeam": "finance",
    "principal": {"userId": "u_alice", "kind": "human"},
    "terminalNode": "pay",
    "error": {"code": "INTERPRETER_TOOL_DENIED", "message": "denied", "node": "pay"},
    "inputRef": None,
    "outputRef": None,
    "createdAt": "2026-12-01T10:00:00.000000Z",
    "startedAt": "2026-12-01T10:00:01.000000Z",
    "endedAt": "2026-12-01T10:00:02.000000Z",
}
TIME = "2026-12-01T10:00:00.000000Z"
ENDED = "2026-12-01T10:00:01.000000Z"


def step(seq: int, node_id: str, kind: str, outcome: str | None = None, state: str = "completed") -> dict:
    return {
        "seq": seq,
        "nodeId": node_id,
        "kind": kind,
        "effectSeq": 0,
        "attempt": 1,
        "state": state,
        "outcome": outcome,
        "error": None,
        "inputRef": None,
        "outputRef": None,
        "idemKey": None,
        "policyDecisionId": None,
        "taint": [],
        "startedAt": TIME,
        "endedAt": ENDED,
    }


STEPS = [
    step(0, "extract", "llm.extract"),
    step(1, "classify", "llm.decide", "auto_approve"),
    step(2, "pay", "block", state="failed"),
]


def call(**over: object) -> dict:
    record = {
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
        "startedAt": TIME,
        "endedAt": ENDED,
        "attempts": [
            {
                "issuedAt": TIME,
                "requestDigest": "rq1",
                "responseDigest": "rs1",
                "inputTokens": 120,
                "outputTokens": 45,
                "costMicros": 303,
                "outcome": "received",
            }
        ],
    }
    record.update(over)
    return record


C1 = call()
C2 = call(
    nodeId="classify",
    callId="run_1:classify:0:0:1:0",
    inputTokens=11,
    outputTokens=18,
    costMicros=None,
    currency=None,
)
ERROR = (500, {"error": {"code": "INTERNAL", "message": "m"}})
CALLS = (200, {"items": [C1, C2], "next_cursor": None})


def install_answers(page: Page, steps: list[dict]) -> dict[str, list[object]]:
    hits: dict[str, list[object]] = {}

    def answer(path: str, *replies: tuple[int, object]) -> None:
        pattern = re.compile(r"/api/v1/" + re.escape(path) + r"(\?|$)")

        def handle(route: Route) -> None:
            seen = hits.setdefault(path, [])
            seen.append(route.request)
            status, body = replies[min(len(seen), len(replies)) - 1]
            route.fulfill(status=status, content_type="application/json", body=json.dumps(body))

        page.route(pattern, handle)

    answer("me", (200, ME))
    answer("people", (200, PEOPLE))
    answer("runs/run_1", (200, RUN))
    answer("runs/run_1/steps", (200, {"items": steps, "next_cursor": None}))
    answer("runs/run_1/decisions", (200, {"items": [], "next_cursor": None}))
    answer("runs/run_1/llm-calls", ERROR, CALLS)
    return hits


def start(page: Page, steps: list[dict]) -> tuple[list[str], dict[str, list[object]]]:
    csp = watch_csp(page)
    page.set_viewport_size({"width": 1366, "height": 860})
    hits = install_answers(page, steps)
    return csp, hits


@pytest.mark.milestone("M9")
@pytest.mark.l4("C-6fd6c518")
def test_calls_try_again_reads_the_calls(page: Page) -> None:
    csp, hits = start(page, STEPS)
    page.goto("/runs/run_1")

    expect(page.get_by_role("status", name="Run state", exact=True)).to_have_text("State: failed")
    expect(page.get_by_role("list", name="Steps", exact=True).get_by_role("button")).to_have_text(
        ["extract", "classify", "pay"]
    )
    region = page.get_by_role("region", name="LLM calls", exact=True)
    expect(region.get_by_role("paragraph").filter(has_text="LLM call details could not be loaded.")).to_have_count(1)
    retry = region.get_by_role("button", name="Try again", exact=True)
    expect(retry).to_have_count(1)
    expect(region.get_by_role("list", name="LLM calls", exact=True)).to_have_count(0)
    expect(page.get_by_role("alert")).to_have_count(0)
    assert len(hits["runs/run_1/llm-calls"]) == 1

    retry.click()
    items = region.get_by_role("list", name="LLM calls", exact=True).get_by_role("listitem")
    expect(items).to_have_count(2)
    first = items.nth(0)
    expect(first).to_contain_text("extract · attempt 1 · received")
    badge = first.locator('[data-slot="badge"][data-tone="warning"]')
    expect(badge).to_have_text("extracted")
    expect(items.nth(1)).to_contain_text("classify · attempt 1 · received")
    expect(region.get_by_role("button", name="Try again", exact=True)).to_have_count(0)
    assert len(hits["runs/run_1/llm-calls"]) == 2

    page.get_by_role("list", name="Steps", exact=True).get_by_role("button", name="extract", exact=True).click()
    details = page.get_by_role("region", name="Step details", exact=True)
    expect(details.locator("dt:has-text('Model alias') + dd")).to_have_text("haiku-fast")
    expect(details.locator("dt:has-text('Cost') + dd")).to_have_text("0.000303 USD")

    page.set_viewport_size({"width": 390, "height": 844})
    assert_layout(page, 72)
    assert_accessible(page)
    assert csp == []


@pytest.mark.milestone("M9")
@pytest.mark.l4("C-6fd6c518")
def test_a_run_of_blocks_never_asks_for_calls(page: Page) -> None:
    csp, hits = start(page, [step(2, "pay", "block", state="failed")])
    page.goto("/runs/run_1")

    expect(page.get_by_role("list", name="Steps", exact=True).get_by_role("button")).to_have_text(["pay"])
    expect(page.get_by_role("region", name="LLM calls", exact=True)).to_have_count(0)
    assert hits.get("runs/run_1/llm-calls", []) == []
    assert_layout(page, 72)
    assert_accessible(page)
    assert csp == []
