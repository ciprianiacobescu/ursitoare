# The stack halves of the M8 conformance criteria: each test runs one Node entry inside the runner and asserts its
# exit code. They need the real compose stack, so they carry the `stack` marker and are deselected by default.
import subprocess
from pathlib import Path

import pytest


def node(*args, check=True):
    result = subprocess.run(["node", *args], cwd=Path(__file__).resolve().parent.parent, capture_output=True, text=True, timeout=300)
    if check:
        assert result.returncode == 0, f"node {' '.join(args)} exited {result.returncode}\nstdout:\n{result.stdout}\nstderr:\n{result.stderr}"
    return result


def ok(result, name):
    # A file that loads without running its main also exits 0, so each test also needs the entry's own "ok" line.
    assert f"{name}: ok" in result.stdout, f"no '{name}: ok' line\nstdout:\n{result.stdout}\nstderr:\n{result.stderr}"


@pytest.mark.stack
@pytest.mark.milestone("M8")
@pytest.mark.l4("C-573d23d6")
def test_exit_10_six_containers_within_their_limits() -> None:
    ok(node("test/support/stack/conformance.ts", "exit10"), "exit10")


@pytest.mark.stack
@pytest.mark.milestone("M8")
@pytest.mark.l4("C-61cbee8d")
def test_exit_12_path_b_in_production_mode() -> None:
    ok(node("test/support/stack/conformance.ts", "exit12"), "exit12")
    ok(node("test/support/stack/contracts.ts", "verdict", "exit12"), "exit12")


@pytest.mark.stack
@pytest.mark.milestone("M8")
@pytest.mark.l4("C-55fe75c6")
def test_exit_19_keycloak_side() -> None:
    ok(node("test/support/stack/contracts.ts", "verdict", "exit19"), "exit19")


@pytest.mark.stack
@pytest.mark.milestone("M8")
@pytest.mark.l4("C-cbde6ea3")
def test_oidc_contract_against_keycloak() -> None:
    ok(node("test/support/stack/contracts.ts", "verdict", "oidc"), "oidc")


@pytest.mark.stack
@pytest.mark.milestone("M8")
@pytest.mark.l4("C-cbde6ea3")
def test_egress_contract_against_mintkey() -> None:
    ok(node("test/support/stack/contracts.ts", "verdict", "egress"), "egress")


@pytest.mark.stack
@pytest.mark.milestone("M8")
@pytest.mark.l4("C-b5b4cac0")
def test_d16_engine_writes_through_the_real_vault(fresh_state: None) -> None:
    ok(node("test/support/stack/credential-probe.ts"), "d16")


@pytest.mark.stack
@pytest.mark.milestone("M8")
@pytest.mark.l4("C-919bd381")
def test_c4_egress_refuses_loopback(record_property) -> None:
    result = node("test/support/stack/contracts.ts", "verdict", "c4", check=False)
    record_property("c4", result.stdout.strip())
    assert result.returncode == 0, f"verdict c4 exited {result.returncode}\nstdout:\n{result.stdout}\nstderr:\n{result.stderr}"
    ok(result, "c4")


@pytest.mark.stack
@pytest.mark.milestone("M8")
@pytest.mark.l4("C-640a7f33")
def test_mintkey_events_reach_the_sink(fresh_state: None) -> None:
    ok(node("test/support/stack/sink-probe.ts"), "sink")


@pytest.mark.stack
@pytest.mark.milestone("M9")
@pytest.mark.l4("C-7df7325c")
def test_exit_11_streaming_ladder() -> None:
    ok(node("test/support/stack/exit11.ts", "verdict"), "exit11")


@pytest.mark.stack
@pytest.mark.milestone("M9")
@pytest.mark.l4("C-51b29798")
def test_real_provider_legs() -> None:
    result = node("test/support/stack/real-provider.ts", "verdict")
    if "real-provider: skipped (no leg configured)" in result.stdout:
        return
    ok(result, "real-provider")
