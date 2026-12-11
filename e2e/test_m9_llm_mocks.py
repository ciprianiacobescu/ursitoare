"""M9 LLM mocks: the Test run panel's LLM rows, seeded answers and refusal notes.

Every API answer is mocked through ``page.route``; no sign-in and no stack fixtures are needed.
"""

import json
import re

import pytest
from playwright.sync_api import Page, expect

from conftest import assert_accessible, assert_layout, watch_csp

ME = {
    "user": {"id": "user-1", "displayName": "Alice Example", "email": None},
    "tenant": {"id": "tenant-1", "name": "E2E tenant", "reviewProfile": "solo"},
    "capabilities": ["read_self", "read_flow", "read_run", "test_flow", "dry_run_flow"],
    "csrfToken": "t" + "A" * 42,
}
HASH = "sha256:" + "a" * 64
ENC = HASH.replace(":", "%3A")
VERSION = {
    "flowId": "rf-1-core",
    "number": 1,
    "hash": HASH,
    "state": "validated",
    "surface": "yaml",
    "author": "user-1",
    "requestedBy": None,
    "createdAt": "2026-11-06T10:00:00.000000Z",
    "validatedAt": "2026-11-06T10:00:01.000000Z",
    "validationOk": True,
}
FLOW = {
    "flowId": "rf-1-core",
    "ownerTeam": "finance",
    "createdBy": "user-1",
    "createdAt": "2026-11-06T10:00:00.000000Z",
    "versionCount": 1,
    "latest": VERSION,
}
RESULT = {"ok": True, "errors": [], "warnings": [], "layers_run": ["L1", "L2", "L3"]}
RUN = {
    "id": "run_1",
    "flowId": "rf-1-core",
    "flowHash": HASH,
    "mode": "mock",
    "trigger": "test",
    "state": "queued",
    "ownerTeam": "finance",
    "principal": {"userId": "user-1", "kind": "human"},
    "createdAt": "2026-11-06T10:00:02.000000Z",
    "terminalNode": None,
    "error": None,
    "inputRef": None,
    "outputRef": None,
    "startedAt": None,
    "endedAt": None,
}
RF1 = {
    "flow": "rf-1-core",
    "start": "fetch_invoice",
    "version": "1.0.0",
    "ursitoare": "0.1",
    "inputs": {
        "type": "object",
        "required": ["invoice_id"],
        "properties": {"invoice_id": {"type": "string"}},
    },
    "nodes": {
        "fetch_invoice": {"kind": "block", "uses": "invoices.get@1", "next": "extract"},
        "extract": {
            "kind": "llm.extract",
            "input": {"text": "${{ nodes.fetch_invoice.output.raw_text }}"},
            "instructions": (
                "Extract the vendor name, the total amount, the currency and the due date "
                "from the invoice text."
            ),
            "output_schema": {
                "type": "object",
                "properties": {
                    "vendor_name": {"type": "string"},
                    "amount": {"type": "number"},
                    "currency": {"type": "string"},
                    "due_date": {"type": "string"},
                },
                "required": ["vendor_name", "amount", "currency"],
            },
            "next": "lookup_vendor",
        },
        "lookup_vendor": {"kind": "block", "uses": "erp.lookup_vendor@1", "next": "normalize"},
        "normalize": {"kind": "code", "language": "js", "next": "classify"},
        "classify": {
            "kind": "llm.decide",
            "input": {
                "vendor_status": "${{ nodes.lookup_vendor.output.status }}",
                "amount": "${{ nodes.normalize.output.amount }}",
            },
            "instructions": (
                "Reject blocked vendors. Send large amounts for review. Auto-approve the rest."
            ),
            "outcomes": ["auto_approve", "needs_review", "reject"],
            "cases": {
                "auto_approve": "pay",
                "needs_review": "notify_rejection",
                "reject": "notify_rejection",
            },
        },
        "pay": {"kind": "block", "uses": "erp.create_payment@1", "next": "done"},
        "notify_rejection": {"kind": "block", "uses": "mail.send@1", "next": "rejected"},
        "done": {"kind": "end", "status": "completed"},
        "rejected": {"kind": "end", "status": "completed"},
    },
}
SEED = {
    "extract": [{"output": {}}],
    "classify": [{"output": {"outcome": "auto_approve", "rationale": "ok"}}],
}
EXTRACTED = {"vendor_name": "Acme", "amount": 120.5, "currency": "USD"}
BLOCKS = ["fetch_invoice", "lookup_vendor", "notify_rejection", "pay"]
ANSWERS = {
    "fetch_invoice": {
        "invoice_id": "inv-1",
        "vendor_name": "Acme",
        "raw_text": "Invoice inv-1 from Acme: total 120.50 USD",
    },
    "lookup_vendor": {"vendor_id": "v1", "status": "active"},
    "notify_rejection": {"message_id": "m1"},
    "pay": {"payment_id": "pay-1", "status": "paid"},
}
NOTE = "Add an answer for this node."


def refusal(code: str, details: dict) -> dict:
    return {"error": {"code": code, "message": "The request is refused.", "details": details}}


def fulfill(route, body, status: int = 200) -> None:
    route.fulfill(status=status, content_type="application/json", body=json.dumps(body))


def mock(page: Page, details: list, posts: list, refuse: list) -> None:
    reads = {"n": 0}

    def me(route):
        fulfill(route, ME)

    def people(route):
        fulfill(
            route,
            {"items": [{"userId": "user-1", "displayName": "Alice Example", "kind": "human"}]},
        )

    def flow(route):
        fulfill(route, FLOW)

    def versions(route):
        fulfill(route, {"items": [VERSION], "next_cursor": None})

    def detail(route):
        doc = details[min(reads["n"], len(details) - 1)]
        reads["n"] += 1
        fulfill(
            route,
            {
                **VERSION,
                "text": 'ursitoare: "0.1"\nflow: rf-1-core\n',
                "canonical": doc,
                "result": RESULT,
            },
        )

    def validate(route):
        fulfill(route, {"version": VERSION, "result": RESULT})

    def post(route):
        segment = route.request.url.rstrip("/").split("/")[-1]
        posts.append((segment, route.request.post_data_json))
        if segment == "test" and refuse:
            fulfill(route, refuse.pop(0), 422)
            return
        fulfill(route, {"run": RUN})

    page.route(re.compile(r".*/api/v1/me(\?.*)?$"), me)
    page.route(re.compile(r".*/api/v1/people(\?.*)?$"), people)
    page.route(re.compile(r".*/api/v1/flows/rf-1-core(\?.*)?$"), flow)
    page.route(re.compile(r".*/api/v1/flows/rf-1-core/versions(\?.*)?$"), versions)
    page.route(re.compile(r".*/versions/" + ENC + r"(\?.*)?$"), detail)
    page.route(re.compile(r".*/versions/" + ENC + r"/validate$"), validate)
    page.route(re.compile(r".*/versions/" + ENC + r"/test$"), post)
    page.route(re.compile(r".*/versions/" + ENC + r"/dry-run$"), post)


def open_flow(page: Page, details: list | None = None):
    page.set_viewport_size({"width": 1366, "height": 860})
    csp = watch_csp(page)
    posts: list = []
    refuse: list = []
    mock(page, details if details is not None else [RF1], posts, refuse)
    page.goto("/flows/rf-1-core")
    expect(page.get_by_role("heading", name="Flow rf-1-core", exact=True)).to_be_visible()
    test_run = page.get_by_role("region", name="Test run", exact=True)
    dry_run = page.get_by_role("region", name="Dry run", exact=True)
    return test_run, dry_run, posts, refuse, csp


def row_names(region) -> list[str]:
    names = region.get_by_role("button", name=re.compile(r"^Answers for ")).all_inner_texts()
    return [name.strip() for name in names]


def box(locator) -> dict:
    found = locator.bounding_box()
    assert found is not None
    return found


@pytest.mark.milestone("M9")
@pytest.mark.l4("C-80295288")
def test_llm_nodes_get_answer_rows_in_the_test_run_panel_only(page: Page) -> None:
    test_run, dry_run, posts, _refuse, csp = open_flow(page)
    expect(
        test_run.get_by_role("button", name="Answers for classify", exact=True)
    ).to_be_visible()

    assert row_names(test_run) == [
        "Answers for fetch_invoice",
        "Answers for extract",
        "Answers for lookup_vendor",
        "Answers for classify",
        "Answers for notify_rejection",
        "Answers for pay",
    ]
    assert row_names(dry_run) == [
        "Answers for fetch_invoice",
        "Answers for lookup_vendor",
        "Answers for notify_rejection",
        "Answers for pay",
    ]
    mocks = test_run.get_by_role("textbox", name="Mocks (JSON)", exact=True)
    expect(mocks).to_have_value(json.dumps(SEED, indent=2))
    expect(dry_run.get_by_role("textbox", name="Fakes (JSON)", exact=True)).to_have_value("{}")

    extract = test_run.get_by_role("button", name="Answers for extract", exact=True)
    classify = test_run.get_by_role("button", name="Answers for classify", exact=True)
    expect(extract).to_have_attribute("aria-expanded", "false")
    extract.click()
    expect(extract).to_have_attribute("aria-expanded", "true")
    classify.click()

    expect(
        test_run.get_by_role("textbox", name="Output 1 for extract", exact=True)
    ).to_have_value("{}")
    expect(
        test_run.get_by_role("textbox", name="Output 1 for classify", exact=True)
    ).to_have_value('{\n  "outcome": "auto_approve",\n  "rationale": "ok"\n}')
    expect(mocks).to_have_value(json.dumps(SEED, indent=2))

    test_run.get_by_role("textbox", name="Output 1 for extract", exact=True).fill(
        json.dumps(EXTRACTED)
    )
    expect(mocks).to_have_value(
        json.dumps({**SEED, "extract": [{"output": EXTRACTED}]}, indent=2)
    )

    test_run.get_by_role("textbox", name="Invoice id (required)", exact=True).fill("inv-1")
    test_run.get_by_role("button", name="Start test run", exact=True).click()
    expect(test_run.get_by_role("status")).to_have_text("Started test run run_1.")
    assert posts == [
        (
            "test",
            {
                "input": {"invoice_id": "inv-1"},
                "mocks": {
                    "extract": [{"output": EXTRACTED}],
                    "classify": SEED["classify"],
                },
            },
        )
    ]
    assert csp == []


@pytest.mark.milestone("M9")
@pytest.mark.l4("C-05503a05")
def test_refusals_of_llm_answers_are_noted_on_their_rows(page: Page) -> None:
    test_run, _dry_run, posts, refuse, csp = open_flow(page)
    test_run.get_by_role("textbox", name="Invoice id (required)", exact=True).fill("inv-1")

    refuse.append(refusal("TEST_MOCK_MISSING", {"nodes": BLOCKS}))
    test_run.get_by_role("button", name="Start test run", exact=True).click()

    expect(
        test_run.get_by_text(
            "Error: A node has no mock. Add a list of mocks for every node. "
            "Missing: fetch_invoice, lookup_vendor, notify_rejection, pay.",
            exact=True,
        )
    ).to_have_count(1)
    rows = {name: test_run.get_by_role("button", name=name, exact=True) for name in
            ["Answers for fetch_invoice", "Answers for extract", "Answers for lookup_vendor",
             "Answers for classify", "Answers for notify_rejection", "Answers for pay"]}
    for name in ["Answers for fetch_invoice", "Answers for lookup_vendor",
                 "Answers for notify_rejection", "Answers for pay"]:
        expect(rows[name]).to_have_attribute("aria-expanded", "true")
    for name in ["Answers for extract", "Answers for classify"]:
        expect(rows[name]).to_have_attribute("aria-expanded", "false")
    expect(test_run.get_by_text(NOTE, exact=True)).to_have_count(4)
    assert posts == [("test", {"input": {"invoice_id": "inv-1"}, "mocks": SEED})]

    for block in BLOCKS:
        test_run.get_by_role("textbox", name=f"Output 1 for {block}", exact=True).fill(
            json.dumps(ANSWERS[block])
        )
    expect(test_run.get_by_text(NOTE, exact=True)).to_have_count(4)

    refuse.append(
        refusal(
            "TEST_MOCK_INVALID",
            {"problems": [{"nodeId": "extract", "index": 0, "reason": "schema",
                           "detail": "/ required"}]},
        )
    )
    test_run.get_by_role("button", name="Start test run", exact=True).click()

    expect(rows["Answers for extract"]).to_have_attribute("aria-expanded", "true")
    expect(rows["Answers for classify"]).to_have_attribute("aria-expanded", "false")
    expect(
        test_run.get_by_text(
            "The answer does not fit the node's output (schema / required).", exact=True
        )
    ).to_have_count(1)
    expect(
        test_run.get_by_text(
            "Error: A mock does not fit its node. Check the mocks against the node's output. "
            "First problem: extract (schema / required).",
            exact=True,
        )
    ).to_have_count(1)
    expect(test_run.get_by_text(NOTE, exact=True)).to_have_count(0)

    test_run.get_by_role("textbox", name="Output 1 for extract", exact=True).fill(
        json.dumps(EXTRACTED)
    )
    expect(
        test_run.get_by_text(
            "The answer does not fit the node's output (schema / required).", exact=True
        )
    ).to_have_count(1)

    test_run.get_by_role("button", name="Start test run", exact=True).click()
    expect(test_run.get_by_text(NOTE, exact=True)).to_have_count(0)
    expect(test_run.get_by_role("status")).to_have_text("Started test run run_1.")

    assert [segment for segment, _ in posts] == ["test", "test", "test"]
    third = posts[2][1]
    assert third["input"] == {"invoice_id": "inv-1"}
    expected_mocks: dict = {}
    for block in BLOCKS:
        expected_mocks[block] = [{"output": ANSWERS[block]}]
    expected_mocks["extract"] = [{"output": EXTRACTED}]
    expected_mocks["classify"] = SEED["classify"]
    assert third["mocks"] == expected_mocks
    assert csp == []


@pytest.mark.milestone("M9")
@pytest.mark.l4("C-18241dca")
def test_the_panel_with_llm_rows_fits_the_screen(page: Page) -> None:
    test_run, _dry_run, _posts, _refuse, csp = open_flow(page)
    test_run.get_by_role("button", name="Answers for extract", exact=True).click()
    test_run.get_by_role("button", name="Answers for classify", exact=True).click()

    def assert_boxes() -> None:
        region = box(test_run)
        for name in ["Output 1 for extract", "Output 1 for classify"]:
            answer = box(test_run.get_by_role("textbox", name=name, exact=True))
            assert answer["x"] >= region["x"] - 1
            assert answer["x"] + answer["width"] <= region["x"] + region["width"] + 1

    assert_boxes()
    assert_layout(page, max_banner_px=72)
    assert_accessible(page)

    page.set_viewport_size({"width": 390, "height": 844})
    assert_boxes()
    assert_layout(page, max_banner_px=72)
    assert csp == []


@pytest.mark.milestone("M9")
@pytest.mark.l4("C-4bbb1b4a")
def test_a_document_read_after_the_panel_opens_is_seeded_once(page: Page) -> None:
    test_run, _dry_run, _posts, _refuse, csp = open_flow(page, [None, RF1])
    expect(
        test_run.get_by_role("button", name="Answers for classify", exact=True)
    ).to_be_visible()
    mocks = test_run.get_by_role("textbox", name="Mocks (JSON)", exact=True)
    expect(mocks).to_have_value(json.dumps(SEED, indent=2))

    test_run.get_by_role("button", name="Answers for extract", exact=True).click()
    test_run.get_by_role("textbox", name="Output 1 for extract", exact=True).fill(
        json.dumps(EXTRACTED)
    )
    typed = json.dumps({**SEED, "extract": [{"output": EXTRACTED}]}, indent=2)
    expect(mocks).to_have_value(typed)

    page.get_by_role("button", name="Validate", exact=True).click()
    expect(
        test_run.get_by_role("button", name="Answers for classify", exact=True)
    ).to_be_visible()
    expect(mocks).to_have_value(typed)
    assert csp == []
