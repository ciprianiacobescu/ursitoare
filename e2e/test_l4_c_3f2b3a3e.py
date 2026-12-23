"""FB-002: an LLM call shows its Duration when it has ended (C-3f2b3a3e)."""

import json
import re

import pytest
from playwright.sync_api import Page, expect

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

OPEN_CALL = {
    **CALL,
    "callId": "run_1:extract:0:0:2:0",
    "attempt": 2,
    "state": "sent",
    "responseDigest": None,
    "startedAt": "2026-12-01T10:00:08.000000Z",
    "endedAt": None,
    "attempts": [
        {
            "issuedAt": "2026-12-01T10:00:08.000000Z",
            "requestDigest": "rq2",
            "responseDigest": None,
            "inputTokens": None,
            "outputTokens": None,
            "costMicros": None,
            "outcome": "sent",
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
    answer(page, "/runs/run_1/llm-calls", {"items": [CALL, OPEN_CALL], "next_cursor": None})


@pytest.mark.l4("C-3f2b3a3e")
def test_llm_call_shows_duration_once_ended(page: Page) -> None:
    mock_run(page)
    page.goto("/runs/run_1")

    calls = page.get_by_role("list", name="LLM calls")
    expect(calls.get_by_role("listitem")).to_have_count(2)
    first = calls.get_by_role("listitem").nth(0)
    second = calls.get_by_role("listitem").nth(1)

    expect(first).to_contain_text("extract · attempt 1 · received")
    expect(second).to_contain_text("extract · attempt 2 · sent")
    expect(first.get_by_text("Duration", exact=True)).to_be_visible()
    expect(first.locator(".runs-detail-row").filter(has_text="Duration")).to_contain_text("7.3 s")
    expect(second.get_by_text("Duration", exact=True)).to_have_count(0)
