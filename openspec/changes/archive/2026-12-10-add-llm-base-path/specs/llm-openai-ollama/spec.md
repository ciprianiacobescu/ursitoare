## Purpose

A real-provider leg that can name a base path, so the required leg can use an OpenAI-compatible provider that serves under a path (OpenCode Zen `/zen`, OpenRouter `/api`, Groq `/openai`).

## ADDED Requirements

### Requirement: A real-provider leg may name a base path
`LegConfig` SHALL take an optional `basePath`. `legProblems` SHALL answer `<leg>: basePath refused` for a `basePath` that `isValidBasePath` refuses (a non-string included), one text per leg, and `[]` for a valid one. A leg with a `basePath` SHALL send its request with `basePath` followed by the adapter's own path as the permit's path and the request's path; its vault `targetUrl` SHALL stay the leg's origin. A leg without one SHALL behave as `add-llm-openai-ollama` specifies.

#### Scenario: A leg under a base path is checked and sent to the composed path
- **WHEN** rows Y1 to Y4 of `test-plan-call.md` § Leg rows run over the fake egress and the fake LLM
- **THEN** Y1 answers `[]` for `/zen` and Y2 `["openai_chat: basePath refused"]` for each of five bad values; Y3 prints `real-provider openai_chat: ok; tokens 11/6`, the fake records `/zen/v1/chat/completions` and the stored credential's `targetUrl` is `https://llm.fake.test`; Y4 prints `real-provider openai_chat: status 404` against a fake with no base path
