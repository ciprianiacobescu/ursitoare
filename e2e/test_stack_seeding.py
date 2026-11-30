"""The conftest hooks the stack profile needs: the reset, the seed users and the fake_only mark.

Every scenario runs against a loopback server of its own, so the file passes on both the fake and the stack profile.
The conftest names are read through importlib so a missing name fails the hasattr assertion, not an AttributeError.
"""

import ast
import importlib.util
import json
import os
import subprocess
import sys
import threading
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from types import SimpleNamespace

import pytest

REPO_ROOT = Path(__file__).resolve().parent.parent
CONFTEST_PATH = Path(__file__).resolve().parent / "conftest.py"
ALICE_JOURNEY = "test_c_4ef9cb9c_alice_test_runs_a_flow_and_follows_the_run"
BOB_JOURNEY = "test_c_bffa668a_bob_reads_the_run_but_cannot_start_one"


def _load_conftest():
    spec = importlib.util.spec_from_file_location("stack_seeding_conftest", CONFTEST_PATH)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _require(module, *names: str) -> None:
    for name in names:
        assert hasattr(module, name), f"conftest defines {name}"


def _record_timeouts(monkeypatch) -> list:
    timeouts: list = []
    real_open = urllib.request.OpenerDirector.open

    def open_with_timeout(self, fullurl, data=None, timeout=None, **kwargs):
        if timeout is None:
            return real_open(self, fullurl, data, **kwargs)
        timeouts.append(timeout)
        return real_open(self, fullurl, data, timeout, **kwargs)

    monkeypatch.setattr(urllib.request.OpenerDirector, "open", open_with_timeout)
    return timeouts


class _Server:
    def __init__(self, status: int = 204, payload=None) -> None:
        self.requests: list[dict] = []
        self._status = status
        self._payload = payload
        recorder = self.requests

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args) -> None:
                pass

            def _handle(self) -> None:
                length = int(self.headers.get("Content-Length", "0") or "0")
                body = self.rfile.read(length) if length else b""
                recorder.append(
                    {
                        "method": self.command,
                        "path": self.path,
                        "body": body,
                        "content_type": self.headers.get("Content-Type"),
                    }
                )
                data = b"" if self.server.payload is None else json.dumps(self.server.payload).encode()
                self.send_response(self.server.status)
                if data:
                    self.send_header("Content-Type", "application/json")
                    self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                if data:
                    self.wfile.write(data)

            do_GET = _handle
            do_POST = _handle
            do_PUT = _handle
            do_DELETE = _handle

        self._httpd = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self._httpd.status = status
        self._httpd.payload = payload
        self._thread = threading.Thread(target=self._httpd.serve_forever, daemon=True)
        self._thread.start()

    @property
    def url(self) -> str:
        host, port = self._httpd.server_address[:2]
        return f"http://{host}:{port}"

    def close(self) -> None:
        self._httpd.shutdown()
        self._httpd.server_close()
        self._thread.join(timeout=5)


def _test_function_names(path: Path) -> set[str]:
    tree = ast.parse(path.read_text(encoding="utf-8"))
    return {
        node.name
        for node in ast.walk(tree)
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name.startswith("test_")
    }


@pytest.mark.milestone("M8")
@pytest.mark.l4("C-9f2ca313")
def test_fresh_state_on_the_stack_profile(monkeypatch, request) -> None:
    conftest = _load_conftest()
    _require(conftest, "reset_state", "first_reset", "fresh_state")
    reset_state = conftest.reset_state
    first_reset = conftest.first_reset

    timeouts = _record_timeouts(monkeypatch)
    ok = _Server(204)
    failing = _Server(
        500,
        {
            "error": {
                "code": "STACK_RESET_FAILED",
                "message": "m",
                "details": {"step": "health"},
            }
        },
    )
    try:
        monkeypatch.setenv("E2E_PROFILE", "stack")
        monkeypatch.setenv("E2E_CONTROL_URL", "http://127.0.0.1:1")
        monkeypatch.setenv("E2E_STACK_CONTROL_URL", ok.url)
        assert request.getfixturevalue("fresh_state") is None
        assert len(ok.requests) == 1
        assert ok.requests[0]["method"] == "POST"
        assert ok.requests[0]["path"] == "/reset"
        assert ok.requests[0]["body"] == b""
        assert ok.requests[0]["content_type"] is None
        assert timeouts[-1] == 300

        monkeypatch.setenv("E2E_PROFILE", "fake")
        monkeypatch.setenv("E2E_CONTROL_URL", failing.url)
        with pytest.raises(RuntimeError) as caught:
            reset_state()
        assert str(caught.value) == (
            f'reset failed at {failing.url}: STACK_RESET_FAILED {{"step": "health"}}'
        )
        assert failing.requests[-1]["method"] == "POST"
        assert failing.requests[-1]["path"] == "/reset"
        assert timeouts[-1] == 60

        dead = "http://127.0.0.1:1"
        monkeypatch.setenv("E2E_CONTROL_URL", dead)
        with pytest.raises(RuntimeError) as caught:
            reset_state()
        assert dead in str(caught.value)

        before = len(ok.requests) + len(failing.requests)
        monkeypatch.setenv("E2E_PROFILE", "stack")
        monkeypatch.delenv("E2E_STACK_CONTROL_URL", raising=False)
        reset_state()
        assert len(ok.requests) + len(failing.requests) == before

        monkeypatch.setenv("E2E_PROFILE", "fake")
        monkeypatch.setenv("E2E_CONTROL_URL", ok.url)
        ok_count = len(ok.requests)
        reset_state()
        assert len(ok.requests) == ok_count + 1
        assert timeouts[-1] == 60

        monkeypatch.setenv("E2E_PROFILE", "stack")
        monkeypatch.setenv("E2E_STACK_CONTROL_URL", ok.url)
        ok_count = len(ok.requests)
        first_reset("stack")
        assert len(ok.requests) == ok_count + 1
        assert timeouts[-1] == 300

        monkeypatch.delenv("E2E_STACK_CONTROL_URL", raising=False)
        ok_count = len(ok.requests)
        first_reset("stack")
        assert len(ok.requests) == ok_count

        monkeypatch.setenv("E2E_CONTROL_URL", ok.url)
        ok_count = len(ok.requests)
        first_reset("fake")
        assert len(ok.requests) == ok_count
    finally:
        ok.close()
        failing.close()


@pytest.mark.milestone("M8")
@pytest.mark.l4("C-96935fd5")
def test_users_on_the_stack_profile(monkeypatch) -> None:
    conftest = _load_conftest()
    _require(conftest, "seed_users")
    users = {
        "carol": {
            "username": "carol",
            "password": "pw-c",
            "displayName": "Carol Example",
            "tenantName": "E2E tenant",
            "capabilities": ["manage_users_roles"],
        }
    }
    server = _Server(200, {"users": users})
    try:
        monkeypatch.setenv("E2E_STACK_CONTROL_URL", server.url)
        assert conftest.seed_users("stack") == users
        assert len(server.requests) == 1
        assert server.requests[0]["method"] == "GET"
        assert server.requests[0]["path"] == "/seed"

        monkeypatch.delenv("E2E_STACK_CONTROL_URL", raising=False)
        with pytest.raises(RuntimeError) as caught:
            conftest.seed_users("stack")
        assert str(caught.value) == "the users fixture needs the fake profile, not 'stack'"

        monkeypatch.setenv("E2E_CONTROL_URL", server.url)
        assert conftest.seed_users("fake") == users
        assert len(server.requests) == 2
    finally:
        server.close()


@pytest.mark.milestone("M8")
@pytest.mark.l4("C-96935fd5")
def test_the_login_capability_check() -> None:
    conftest = _load_conftest()
    _require(conftest, "check_capabilities", "is_me_response")

    alice = {"username": "alice", "capabilities": ["test_flow", "read_registry"]}
    assert conftest.check_capabilities(alice, ["read_registry", "test_flow", "other"]) is None
    assert conftest.check_capabilities({"username": "bob"}, []) is None
    with pytest.raises(AssertionError) as caught:
        conftest.check_capabilities(alice, ["other"])
    assert str(caught.value) == "login: alice lacks capabilities: test_flow, read_registry"

    def response(method: str, url: str, status: int):
        return SimpleNamespace(url=url, status=status, request=SimpleNamespace(method=method))

    assert conftest.is_me_response(response("GET", "http://x/api/v1/me", 200)) is True
    assert conftest.is_me_response(response("GET", "http://x/api/v1/me?x=1", 200)) is True
    assert conftest.is_me_response(response("POST", "http://x/api/v1/me", 200)) is False
    assert conftest.is_me_response(response("GET", "http://x/api/v1/me", 401)) is False
    assert conftest.is_me_response(response("GET", "http://x/api/v1/me/teams", 200)) is False


class _Item:
    def __init__(self, path: Path, name: str, originalname: str) -> None:
        self.path = path
        self.name = name
        self.originalname = originalname
        self.markers: list = []

    def add_marker(self, marker) -> None:
        self.markers.append(marker)


class _Config:
    def __init__(self) -> None:
        self.lines: list = []

    def addinivalue_line(self, name: str, line: str) -> None:
        self.lines.append((name, line))


@pytest.mark.milestone("M8")
@pytest.mark.l4("C-78c649be")
def test_fake_only_list_and_hook() -> None:
    conftest = _load_conftest()
    _require(conftest, "FAKE_ONLY_TESTS", "is_fake_only", "pytest_configure", "pytest_collection_modifyitems")

    assert tuple(conftest.FAKE_ONLY_TESTS) == (
        ("test_e2e_stack.py", "*"),
        ("test_m4_runs.py", ALICE_JOURNEY),
    )

    for file_name, test_name in conftest.FAKE_ONLY_TESTS:
        path = Path(__file__).resolve().parent / file_name
        assert path.exists(), f"{file_name} exists"
        names = _test_function_names(path)
        if test_name == "*":
            assert names, f"{file_name} holds its tests"
        else:
            assert test_name in names, f"{file_name} holds {test_name}"

    assert conftest.is_fake_only("test_e2e_stack.py", "test_health_reports_database_ok") is True
    assert conftest.is_fake_only("test_m4_runs.py", ALICE_JOURNEY) is True
    assert conftest.is_fake_only("test_m4_runs.py", BOB_JOURNEY) is False
    assert conftest.is_fake_only("test_m7_tools.py", ALICE_JOURNEY) is False
    assert conftest.is_fake_only("test_e2e_stack.py.bak", "test_health_reports_database_ok") is False

    alice = _Item(Path("test_m4_runs.py"), f"{ALICE_JOURNEY}[chromium]", ALICE_JOURNEY)
    other = _Item(Path("test_m7_tools.py"), "test_x", "test_x")
    conftest.pytest_collection_modifyitems(SimpleNamespace(), [alice, other])
    assert [marker.name for marker in alice.markers] == ["fake_only"]
    assert other.markers == []

    config = _Config()
    conftest.pytest_configure(config)
    assert ("markers", (
        "fake_only: needs the fake stack's control listener; deselected on the stack profile"
    )) in config.lines


@pytest.mark.milestone("M8")
@pytest.mark.l4("C-78c649be")
def test_pytest_collects_the_fake_only_tests_and_deselects_them() -> None:
    conftest = _load_conftest()
    _require(conftest, "FAKE_ONLY_TESTS")

    environment = dict(os.environ)
    environment.pop("L4_E2E_BASE_URL", None)
    environment["E2E_BASE_URL"] = "http://127.0.0.1:1"

    def collect(expression: str) -> set[tuple[str, str]]:
        completed = subprocess.run(
            [sys.executable, "-m", "pytest", "e2e", "--collect-only", "-q", "-m", expression],
            cwd=REPO_ROOT,
            env=environment,
            capture_output=True,
            text=True,
            timeout=180,
        )
        assert completed.returncode == 0, completed.stderr
        names: set[tuple[str, str]] = set()
        for line in completed.stdout.splitlines():
            if "::" not in line:
                continue
            entry = line.strip().split(" ", 1)[0]
            file_part, _, test_part = entry.partition("::")
            names.add((Path(file_part).name, test_part.split("[", 1)[0]))
        return names

    fake_only = collect("fake_only")
    expected = {
        ("test_e2e_stack.py", name)
        for name in _test_function_names(Path(__file__).resolve().parent / "test_e2e_stack.py")
    }
    expected.add(("test_m4_runs.py", ALICE_JOURNEY))
    assert fake_only == expected

    rest = collect("not fake_only and not stack")
    assert fake_only.isdisjoint(rest)
    assert ("test_m4_runs.py", BOB_JOURNEY) in rest
