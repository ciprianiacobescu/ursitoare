# l4: generated test (l4/generated-test@1); rewritten by the harness
import json
import os
import re
from urllib.parse import urlsplit

import pytest
from playwright.sync_api import Page, expect

from conftest import login

BASE = os.environ["L4_E2E_BASE_URL"]


def _step(seq, node, kind, outcome=None):
    return {
        "seq": seq, "nodeId": node, "kind": kind, "effectSeq": 0, "attempt": 1,
        "state": "completed", "outcome": outcome, "error": None, "inputRef": None,
        "outputRef": None, "idemKey": None, "policyDecisionId": None, "taint": [],
        "startedAt": "2026-12-01T10:00:01.000000Z", "endedAt": "2026-12-01T10:00:02.000000Z",
    }


def _run(run_id):
    return {
        "id": run_id, "flowId": "rf-1-core", "flowHash": "sha256:" + "a" * 64,
        "mode": "stub", "trigger": "test", "state": "failed", "ownerTeam": "finance",
        "principal": {"userId": "u_alice", "kind": "human"}, "terminalNode": "pay",
        "error": None, "inputRef": None, "outputRef": None,
        "createdAt": "2026-12-01T10:00:00.000000Z",
        "startedAt": "2026-12-01T10:00:01.000000Z",
        "endedAt": "2026-12-01T10:00:02.000000Z",
    }


def _call(node, taint):
    return {
        "callId": f"run_1:{node}:0:0:1:0", "nodeId": node, "effectSeq": 0, "turn": 0,
        "attempt": 1, "generation": 0, "state": "received", "modelAlias": "haiku-fast",
        "providerId": "prov_1", "snapshotResolved": "fake-haiku-2026-12-01",
        "snapshotReported": None, "requestDigest": "rq1", "responseDigest": "rs1",
        "inputTokens": 120, "outputTokens": 45, "costMicros": 303, "currency": "USD",
        "taint": taint, "reissueCount": 0, "supersedes": None, "decisionId": None,
        "errorCode": None, "startedAt": "2026-12-01T10:00:00.000000Z",
        "endedAt": "2026-12-01T10:00:01.000000Z",
        "attempts": [{
            "issuedAt": "2026-12-01T10:00:00.000000Z", "requestDigest": "rq1",
            "responseDigest": "rs1", "inputTokens": 120, "outputTokens": 45,
            "costMicros": 303, "outcome": "received",
        }],
    }


def _json(route, status, body):
    route.fulfill(status=status, content_type="application/json", body=json.dumps(body))


def _install(page, steps_by_run, hits, call_answers):
    def handler(route):
        path = urlsplit(route.request.url).path
        m = re.fullmatch(r"/api/v1/runs/([^/]+)(/.*)?", path)
        if not m or route.request.method != "GET":
            return route.fallback()
        run_id, rest = m.group(1), m.group(2) or ""
        if run_id not in steps_by_run:
            return route.fallback()
        if rest == "":
            return _json(route, 200, _run(run_id))
        if rest == "/steps":
            return _json(route, 200, {"items": steps_by_run[run_id], "next_cursor": None})
        if rest == "/llm-calls":
            hits.append(run_id)
            return call_answers(route, len(hits))
        if rest == "/policy-decisions":
            return _json(route, 200, {"items": [], "next_cursor": None})
        return route.fallback()

    page.route("**/api/v1/runs/**", handler)


@pytest.mark.l4("C-6fd6c518")
def test_run_page_lists_llm_calls_and_confines_a_failed_read(page: Page, users):
    hits = []

    def answers(route, n):
        if n == 1:
            return _json(route, 500, {"error": {"code": "INTERNAL", "message": "boom", "details": {}}})
        return _json(route, 200, {
            "items": [_call("extract", ["extracted"]), _call("classify", [])],
            "next_cursor": None,
        })

    steps = {
        "run_1": [
            _step(0, "extract", "llm.extract"),
            _step(1, "classify", "llm.decide", "auto_approve"),
            _step(2, "pay", "block"),
        ],
        "run_2": [_step(0, "lookup", "block"), _step(1, "pay", "block")],
    }
    _install(page, steps, hits, answers)
    login(page, users["alice"])
    page.goto(f"{BASE}/runs/run_1")

    region = page.get_by_role("region", name="LLM calls")
    expect(region.get_by_text("LLM call details could not be loaded.")).to_be_visible()
    expect(region.get_by_role("button", name="Try again")).to_be_visible()
    expect(page.get_by_role("list", name="LLM calls")).to_have_count(0)
    expect(page.get_by_text("State: failed")).to_be_visible()
    expect(page.get_by_text("extract", exact=False).first).to_be_visible()
    expect(page.get_by_text("classify", exact=False).first).to_be_visible()
    expect(page.get_by_text("pay", exact=False).first).to_be_visible()
    expect(page.get_by_role("alert")).to_have_count(0)
    assert len(hits) == 1

    region.get_by_role("button", name="Try again").click()
    calls = page.get_by_role("list", name="LLM calls")
    expect(calls.get_by_role("listitem")).to_have_count(2)
    expect(calls.get_by_role("listitem").nth(0)).to_contain_text("extract · attempt 1 · received")
    expect(calls.get_by_role("listitem").nth(0)).to_contain_text("extracted")
    expect(calls.get_by_role("listitem").nth(1)).to_contain_text("classify · attempt 1 · received")
    expect(region.get_by_role("button", name="Try again")).to_have_count(0)
    assert len(hits) == 2

    page.get_by_role("button", name=re.compile("extract")).first.click()
    details = page.get_by_role("region", name="Step details")
    expect(details).to_contain_text("Model alias")
    expect(details).to_contain_text("haiku-fast")
    expect(details).to_contain_text("Cost")
    expect(details).to_contain_text("0.000303 USD")

    hits.clear()
    page.goto(f"{BASE}/runs/run_2")
    expect(page.get_by_text("lookup", exact=False).first).to_be_visible()
    expect(page.get_by_role("region", name="LLM calls")).to_have_count(0)
    assert hits == []
