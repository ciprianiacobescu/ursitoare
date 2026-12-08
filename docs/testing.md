# Testing strategy

Every unit is proven by tests that run inside the L4 gates, which have no Docker, no secrets and (for the e2e gate)
no network beyond loopback. Real Keycloak and Mintkey are exercised in a second tier, once per milestone.

## Tiers

| Tier | Runs where | Tool | What it proves |
|---|---|---|---|
| Unit | every L4 unit, `pnpm run test` | Node test runner, `*.test.ts` next to the code | Pure logic, with injected `Clock` and `IdSource` |
| Integration | every L4 unit, `pnpm run test` | Node test runner + embedded Postgres 18.4 (`test/support/pg.ts`) | SQL, RLS, migrations, DBOS checkpoints, repositories |
| Contract | every L4 unit, `pnpm run test`; again against the real services in the stack tier | Node test runner, suites written against a base URL | Each fake behaves like the real service on the shapes Ursitoare uses |
| Architecture | every L4 unit, `pnpm run test` | `test/arch/*.test.ts` | Module rules, the C2 call-site rule, no secrets in sources |
| Browser e2e, fake profile | every L4 unit's verification (L4 runs the e2e gate for every unit), and every push to `main` (`.github/workflows/e2e.yml`) | pytest-playwright, `e2e/`, served by `test/support/e2e-stack/main.ts` | The milestone journeys through the real engine and web app, with fakes |
| Browser e2e, stack profile | once per milestone from M8, outside L4 | the same tests, `E2E_PROFILE=stack`, `scripts/stack-e2e.sh` | The same journeys against the real six-container stack |
| Load and footprint | M15, on the 2 CPU / 4 GB Linux host, by a person | the U100 harness | Exit tests 9 and 10 |

The test gate writes JUnit through `tools/node-test-junit.mjs`, the shapes L4 reads (`docs/decisions/0002`): ids are
`<file path with dots>[.<describe>...]::<test name>`, and a red failure is an `AssertionError` or a not-implemented stub.

## The fakes

Each fake lives in `test/support/`, is owned by one change (see `test/support/README.md`), and has a contract test.

| Fake | Stands in for | Contract it keeps |
|---|---|---|
| `fake-oidc` | Keycloak | Discovery, JWKS, authorization code with PKCE, the claims Ursitoare reads (`iss`, `sub`, `aud`, `azp`, `organization`, `groups`, `email`, `name`) |
| `fake-egress` | Mintkey broker, proxy and vault | Token issue with service-token auth and TTL; `/<service_uuid>/<path>` with bearer check and credential injection; credential write; every forwarded request recorded |
| `fake-llm` | Anthropic, OpenAI, Ollama | Request and response shapes, streaming events, usage fields |
| `fake-mcp` | An MCP server | `tools/list` and `tools/call` for the 2026-07-28 protocol and the older handshake |
| `fake-n8n` (U84) | n8n webhooks | Webhook in, HMAC callback out |
| `fake-tools` | The tool servers behind the proxy | The 20 test-catalogue blocks as HTTP handlers; recorded calls, reset, delays and failures |
| `catalogue/` | Real tools | The 20 mock blocks of the spike catalogue, with effects and taint sources |

## Browser e2e conventions

- Python pytest-playwright (`e2e/pyproject.toml`, playwright 1.63.0). L4's verifier writes its own generated tests as
  `e2e/test_l4_c_<hex>.py`; ours are `e2e/test_m<N>_<topic>.py`, marked `@pytest.mark.milestone("M<N>")`.
- Locate by role, label and text (`page.get_by_role("button", name="Sign in")`). `data-testid` only when no
  accessible query works, and never for content a user reads.
- Every journey starts from a fresh seeded state: the `fresh_state` fixture calls the stack's loopback-only control
  listener (`POST /reset`); on the stack profile, journeys use unique names instead. Seed users: `alice` (author, team
  finance), `bob` (approver, team finance), `carol` (admin), `mallory` (tenant B, author); their groups come from the
  fake OIDC provider and map through `parts/30-rbac.ts`.
- A reset discards every durable workflow: a journey never relies on a workflow enqueued before its `fresh_state`.
- Journeys seed only through the fixtures of `e2e/conftest.py` (`fresh_state` and the seed fixtures).
- `assert_accessible(page)` (axe-core, served offline) runs in every journey; the stack's `POST /faults` delays or
  fails a route so loading and error states can be shown.
- Budget: the whole fake-profile suite stays under 8 minutes, because L4 runs it in every unit's verification and
  repeats new tests; a journey covers its milestone's outcome, not every edge case (those are unit tests).
- No sleeps: wait on the page (`expect(locator).to_be_visible()`), never on time.
- Tests marked `stack` run only with `E2E_PROFILE=stack`.

## Stack profile

`scripts/stack-e2e.sh` acts only on compose project `ursitoare-e2e` and publishes no host port; pytest and the browser run in the network from the runner.
The Node journeys stay fake-only; the stack profile runs the pytest journeys.
Each `scripts/stack-e2e.d/NN-*.sh` is one step: steps below 90 run in file-name order and the first failure stops the run; steps from 90 run from the exit trap, then `docker compose stop`.
If `.stack-e2e/` is lost while the project's volumes remain, the run stops with exit code 2 and changes nothing; `--wipe` moves `.stack-e2e/` to `.stack-e2e.<UTC timestamp>.bak` and runs `docker compose -p ursitoare-e2e down -v`.
The proxy trusts the test CA through `SSL_CERT_DIR=/etc/ursitoare-test-ca`; to use a bundle instead, set `SSL_CERT_FILE` to `/etc/ursitoare-test-ca/ca.pem` in `deploy/compose.e2e.yaml`.
Run files that `scripts/stack-e2e.sh` writes under `.stack-out/` are mode 0600 and hold no secret value; `.stack-out/` is mode 0700.
The fakes container also serves `llm.fake.test`, the fake LLM provider, behind the proxy; the leaf certificate in `.stack-e2e/tls` is issued when the state directory is first prepared, so a state directory prepared before that name joined the fake hosts needs one `--wipe` before the first run that calls it.
Step `45-exit11.sh` runs the exit-11 ladder: 1, 2, 4, 8 and 16 concurrent streaming calls through the real broker, vault and proxy to the fake LLM `llm.fake.test`, and records the highest rung that ends with no restart, no OOM kill and no 5xx answer; the run needs rung 4 or higher.

## Real-provider legs

A real-provider leg is optional: `.stack-e2e/real-llm.json` names the legs (`openai_chat`, `ollama`, `anthropic`), each with an `origin`, a `model` and, for a local server, `local: true`.
The required leg is an OpenAI-compatible free model through the Chat Completions adapter; a local Ollama with `qwen3:0.6b` and Anthropic with an owner-supplied, spend-capped key are optional.
A leg's key is read from `.stack-e2e/secrets/real_llm_<leg>_key` at run time and put into the stack vault for that run; it is never committed, printed or written to a run file or an `.env`, and a local Ollama leg needs none because it uses the placeholder credential.
Step `46-real-provider.sh` sends one request of at most 16 output tokens (`max_tokens` 16) per configured leg, so a run makes at most three provider calls, and with no leg configured it prints `real-provider: skipped (no leg configured)` and calls no provider.
An origin is a host with no path and each adapter uses its provider's standard path (`/v1/chat/completions`, `/v1/responses`, `/v1/messages`, `/api/chat`); providers under a path (OpenRouter, Groq, OpenCode Zen) arrive with `add-llm-base-path`, and the required leg may use one once it lands.

## Run the gates locally

```sh
pnpm install && pnpm run e2e:setup && e2e/.venv/bin/playwright install chromium
pnpm run lint && pnpm run typecheck && pnpm run test && pnpm run build
pnpm run e2e:serve &                       # 127.0.0.1:39080, offline
pnpm run e2e
```

The per-merge run is `.github/workflows/e2e.yml`. The milestone stack run (from M8): `scripts/stack-e2e.sh` (U61) starts the compose project, runs
`E2E_PROFILE=stack pnpm run e2e`, and stops the project (see the `## Stack profile` section).
