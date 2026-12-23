# Test plan

These test files were run in an earlier attempt of this unit: each fails on the code of the base for the reason its
task names, and passes with the fix described under it. The red step of a task writes the files of its section exactly
as they stand here, and no other test. The green step changes production code only.

## 1.1

Fix: `align-content: start` on `.ui-section` in `web/src/kit/theme.css`. The two cards of a row keep one height.

`web/src/kit/section-top.test.ts`:

````ts
/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const THEME_URL = new URL("./theme.css", import.meta.url);

interface CssRule {
  selector: string;
  body: string;
}

function cssRules(css: string): CssRule[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const found: CssRule[] = [];
  for (const match of withoutComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = match[1];
    const body = match[2];
    if (selector === undefined || body === undefined) continue;
    found.push({ selector: selector.trim().replace(/\s+/g, " "), body });
  }
  return found;
}

function declarations(body: string): Map<string, string> {
  const declared = new Map<string, string>();
  for (const piece of body.split(";")) {
    const colon = piece.indexOf(":");
    if (colon === -1) continue;
    declared.set(
      piece.slice(0, colon).trim().toLowerCase(),
      piece.slice(colon + 1).trim().replace(/\s+/g, " "),
    );
  }
  return declared;
}

test("C-a4af8939 a section packs its rows at the top", () => {
  const theme = readFileSync(THEME_URL, "utf8");
  const rules = cssRules(theme);

  const section = rules.filter((rule) => rule.selector === ".ui-section");
  assert.equal(section.length, 1, ".ui-section is one rule");
  const declared = declarations(section[0]?.body ?? "");

  assert.equal(
    declared.get("align-content"),
    "start",
    "a stretched section packs its rows at the top instead of spreading them",
  );
});
````

`e2e/test_l4_c_a4af8939.py`:

````python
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
````

## 1.2

Fix: a new file `web/src/runs/llm-call-duration.ts` exports `callDurationDetails(call: LlmCallView)`: an empty list while
`endedAt` is null, else one `{ term: "Duration", value }` with `formatDuration` of `web/src/ui/format.ts`. `RunPage.tsx` shows
it after `row.details` of the same call. `callRows` and `llm-calls.ts` stay as they are: the accepted scenario "Section
states and call rows" lists the details of `callRows` exactly, and "A mocked run page shows the calls" limits the imports of
`llm-calls.ts`.

`web/src/runs/llm-call-duration.test.ts`:

````ts
/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { callDurationDetails } from "./llm-call-duration.ts";
import type { LlmCallView } from "./llm-calls.ts";

const BASE: LlmCallView = {
  callId: "run_1:extract:0:0:1:0",
  nodeId: "extract",
  effectSeq: 0,
  turn: 0,
  attempt: 1,
  generation: 0,
  state: "received",
  modelAlias: "haiku-fast",
  providerId: "prov_1",
  snapshotResolved: "fake-haiku-2026-12-01",
  snapshotReported: null,
  requestDigest: "rq1",
  responseDigest: "rs1",
  inputTokens: 120,
  outputTokens: 45,
  costMicros: 303,
  currency: "USD",
  taint: ["extracted"],
  reissueCount: 0,
  supersedes: null,
  decisionId: null,
  errorCode: null,
  startedAt: "2026-12-01T10:00:00.000000Z",
  endedAt: "2026-12-01T10:00:07.300000Z",
  attempts: [
    {
      issuedAt: "2026-12-01T10:00:00.000000Z",
      requestDigest: "rq1",
      responseDigest: "rs1",
      inputTokens: 120,
      outputTokens: 45,
      costMicros: 303,
      outcome: "received",
    },
  ],
};

test("C-3f2b3a3e an LLM call shows Duration only once it has ended", () => {
  assert.deepEqual(callDurationDetails(BASE), [{ term: "Duration", value: "7.3 s" }]);
  assert.deepEqual(callDurationDetails({ ...BASE, state: "sent", endedAt: null }), []);
});
````

`e2e/test_l4_c_3f2b3a3e.py`:

````python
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
````
