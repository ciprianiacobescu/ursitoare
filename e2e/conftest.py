"""Shared fixtures for browser e2e tests (test-support file: only a task that names it may change it).

Two targets run the same tests (docs/testing.md):
- fake profile: the L4 e2e gate serves test/support/e2e-stack/main.ts offline (loopback only), and
  .github/workflows/e2e.yml runs the same on every push to main;
- stack profile: the real compose stack, once per milestone from M8 on (E2E_PROFILE=stack). Tests marked `stack` are
  deselected by default (e2e/pyproject.toml addopts); scripts/stack-e2e.sh selects them.
"""

import json
import os
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

import pytest
from playwright.sync_api import expect

# the generated test_l4_c_*.py files read L4_E2E_BASE_URL at import; the stack runner sets only E2E_BASE_URL
if "E2E_BASE_URL" in os.environ and "L4_E2E_BASE_URL" not in os.environ:
    os.environ["L4_E2E_BASE_URL"] = os.environ["E2E_BASE_URL"]

DEFAULT_BASE_URL = "http://127.0.0.1:39080"
DEFAULT_CONTROL_URL = "http://127.0.0.1:39081"
STACK_RESET_TIMEOUT_S = 300

# (file name, originalname or "*"): tests that need the fake stack's control listener
FAKE_ONLY_TESTS: tuple[tuple[str, str], ...] = (
    ("test_e2e_stack.py", "*"),
    ("test_m4_runs.py", "test_c_4ef9cb9c_alice_test_runs_a_flow_and_follows_the_run"),
)


def is_fake_only(file_name: str, test_name: str) -> bool:
    return any(
        file_name == listed_file and listed_name in ("*", test_name)
        for listed_file, listed_name in FAKE_ONLY_TESTS
    )


def pytest_configure(config) -> None:
    config.addinivalue_line(
        "markers",
        "fake_only: needs the fake stack's control listener; deselected on the stack profile",
    )


def pytest_collection_modifyitems(config, items) -> None:
    for item in items:
        name = getattr(item, "originalname", None) or item.name
        if is_fake_only(Path(str(item.path)).name, name):
            item.add_marker(pytest.mark.fake_only)


@pytest.fixture(scope="session")
def base_url() -> str:
    """L4 exports the served origin as L4_E2E_BASE_URL; a local run may set E2E_BASE_URL."""
    return os.environ.get("L4_E2E_BASE_URL") or os.environ.get("E2E_BASE_URL") or DEFAULT_BASE_URL


@pytest.fixture(scope="session")
def e2e_profile() -> str:
    return os.environ.get("E2E_PROFILE", "fake")


def _reset_failure(url: str, status: int, body: str) -> RuntimeError:
    message = f"reset failed at {url}: HTTP {status}"
    try:
        payload = json.loads(body)
    except json.JSONDecodeError:
        return RuntimeError(message)
    error = payload.get("error") if isinstance(payload, dict) else None
    if isinstance(error, dict):
        message = (
            f"reset failed at {url}: {error.get('code')} "
            f"{json.dumps(error.get('details'))}"
        )
    return RuntimeError(message)


def reset_state() -> None:
    """Post /reset to the fake's control listener, or to the stack control server on the stack profile."""
    profile = os.environ.get("E2E_PROFILE", "fake")
    if profile == "stack":
        url = os.environ.get("E2E_STACK_CONTROL_URL", "")
        if not url:
            return
        timeout = STACK_RESET_TIMEOUT_S
    else:
        url = os.environ.get("E2E_CONTROL_URL", DEFAULT_CONTROL_URL)
        timeout = 60
    request = urllib.request.Request(f"{url}/reset", method="POST")
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(request, timeout=timeout) as response:
            if not 200 <= response.status < 300:
                raise _reset_failure(
                    url, response.status, response.read().decode("utf-8")
                )
    except urllib.error.HTTPError as error:
        raise _reset_failure(url, error.code, error.read().decode("utf-8")) from error
    except urllib.error.URLError as error:
        raise RuntimeError(f"could not reach the stack control URL {url}: {error}") from error


@pytest.fixture
def fresh_state() -> None:
    """Reset the stack before a test; the stack profile resets only through the stack control server."""
    reset_state()


def first_reset(profile: str) -> None:
    """Reset (and so seed) the stack once on the stack profile when it has a control server."""
    if profile == "stack" and os.environ.get("E2E_STACK_CONTROL_URL", ""):
        reset_state()


@pytest.fixture(scope="session", autouse=True)
def stack_seeded(e2e_profile: str) -> None:
    """20-reset.sh leaves no tenant: seed once before the first test."""
    first_reset(e2e_profile)


def seed_users(e2e_profile: str) -> dict[str, dict[str, str]]:
    """The seed users of the fake stack, or of the stack control server on the stack profile."""
    if e2e_profile == "stack" and os.environ.get("E2E_STACK_CONTROL_URL", ""):
        url = os.environ["E2E_STACK_CONTROL_URL"]
    elif e2e_profile == "fake":
        url = os.environ.get("E2E_CONTROL_URL", DEFAULT_CONTROL_URL)
    else:
        raise RuntimeError(
            f"the users fixture needs the fake profile, not {e2e_profile!r}"
        )
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(f"{url}/seed", timeout=30) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except (urllib.error.URLError, json.JSONDecodeError) as error:
        raise RuntimeError(f"could not read the seed users at {url}/seed: {error}") from error
    found = payload.get("users") if isinstance(payload, dict) else None
    if not isinstance(found, dict):
        raise RuntimeError(f"the seed answer at {url}/seed has no users object")
    return found


@pytest.fixture
def users(e2e_profile: str) -> dict[str, dict[str, str]]:
    """The seed users (passwords are per-start values of the fake or the stack's overlay)."""
    return seed_users(e2e_profile)


def is_me_response(response) -> bool:
    """True for the successful GET /api/v1/me the page itself makes."""
    return (
        response.request.method == "GET"
        and response.status == 200
        and urllib.parse.urlsplit(response.url).path == "/api/v1/me"
    )


def check_capabilities(user: dict, granted: list[str]) -> None:
    """Fail naming each capability the user's seed row lists and the sign-in did not grant."""
    missing = [name for name in user.get("capabilities", []) if name not in granted]
    if missing:
        raise AssertionError(f"login: {user['username']} lacks capabilities: {', '.join(missing)}")


def login(page, user: dict, path: str = "/sign-in") -> None:
    """Sign in through the engine's Sign in button and the provider's form."""
    page.goto(path)
    page.get_by_role("button", name="Sign in", exact=True).click()
    page.get_by_label("Username or email").fill(user["username"])
    page.get_by_label("Password", exact=True).fill(user["password"])
    submit = page.get_by_role("button", name="Sign In", exact=True)
    if "capabilities" in user:
        with page.expect_response(is_me_response) as me:
            submit.click()
        granted = me.value.json().get("capabilities", [])
        check_capabilities(user, granted)
    else:
        submit.click()
    expect(page.get_by_role("banner")).to_contain_text(user["displayName"])


def _axe_source() -> str:
    """Read the installed axe-core bundle; never fetch it from the network."""
    bundle = (
        Path(__file__).resolve().parent.parent
        / "node_modules"
        / "axe-core"
        / "axe.min.js"
    )
    try:
        return bundle.read_text(encoding="utf-8")
    except OSError:
        pytest.fail("axe-core is not installed: run pnpm install")


AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]
AXE_BLOCKING_IMPACTS = ("serious", "critical")


def assert_accessible(page) -> None:
    """Run axe-core against the page, offline and without weakening its CSP."""
    if page.evaluate("typeof window.axe") == "undefined":
        page.evaluate(_axe_source())
    found = page.evaluate(
        """async (tags) => { const r = await window.axe.run(document, { runOnly: { type: "tag", values: tags } });
        return r.violations.map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(" ")) })); }""",
        AXE_TAGS,
    )
    blocking = sorted(
        (v for v in found if v["impact"] in AXE_BLOCKING_IMPACTS),
        key=lambda v: v["id"],
    )
    if blocking:
        pytest.fail(
            "accessibility violations: "
            + "; ".join(
                f'{v["id"]} ({v["impact"]}): {", ".join(v["targets"][:3])}'
                for v in blocking
            ),
            pytrace=False,
        )


_CSP_PROBE = """() => {
  document.addEventListener("securitypolicyviolation", (e) => {
    console.log("Content Security Policy violation: " + e.effectiveDirective + " " + e.blockedURI);
  });
}"""


def watch_csp(page) -> list[str]:
    """Collect CSP violations of the page; call before the first goto. Returns the live list."""
    found: list[str] = []
    page.add_init_script(f"({_CSP_PROBE})()")
    page.on(
        "console",
        lambda message: found.append(message.text)
        if "Content Security Policy" in message.text
        else None,
    )
    return found


def assert_layout(page, max_banner_px: int = 72) -> None:
    """Fail with the numbers unless the banner is short enough and the page does not scroll sideways."""
    height = page.get_by_role("banner").first.evaluate(
        "el => Math.round(el.getBoundingClientRect().height)"
    )
    widths = page.evaluate(
        "() => ({ scroll: document.documentElement.scrollWidth, inner: window.innerWidth })"
    )
    problems = []
    if height > max_banner_px:
        problems.append(f"banner {height}px is taller than {max_banner_px}px")
    if widths["scroll"] > widths["inner"]:
        problems.append(
            f"scrollWidth {widths['scroll']} exceeds innerWidth {widths['inner']}"
        )
    if problems:
        raise AssertionError("layout: " + "; ".join(problems))
