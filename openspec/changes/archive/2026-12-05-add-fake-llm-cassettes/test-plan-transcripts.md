# Test plan for add-fake-llm-cassettes (part 3: the five committed transcripts)

Each file below is the content of `test/support/fake-llm/transcripts/<name>.json`, which task 3.1 creates; tests compare parsed JSON, never the layout. The values are hand-built from the wire shapes of `add-fake-llm-provider` (§ Wire sources) and are illustrative. Every id is the placeholder `REDACTED`. Each request body is the one `recordMain` sends for its shape with the prompt `Say hello.` and the file's model (rows R4), except that `openai_chat-no-usage` has no `stream_options`.

## Derived facts (what tests 3.1 and 5.1 assert per file)

| Name | Events | Outline (U62c's reading, `design.md`) | Text pieces | Reported model | Usage | Cassette key |
|---|---|---|---|---|---|---|
| `anthropic_messages-hello` | 9 | `message_start content_block_start content_block_delta content_block_stop message_delta message_stop` | `Hello`, ` there`, `!` | `claude-sonnet-4-5-20250929` | 9 and 3 | `e8789a8ae61fa827dc05bd9af8efd1519ce7bbe4a12e4b0cd667be1ae2b76002` |
| `ollama_chat-hello` | 4 | `delta done` | `Hello`, ` there`, `!` | `qwen3:0.6b` | 12 and 6 | `1f27a69df51a28eb111a3d678a2bcd8baf887a9ef131330d13a4637772df4749` |
| `openai_chat-hello` | 7 | `role delta finish usage done` | `Hello`, ` there`, `!` | `gpt-4o-mini-2024-07-18` | 10 and 4 | `4255b7c49ac1c6d80f3ea5ecf5476235f7dd9350196b5a0290927ab50ec6e165` |
| `openai_chat-no-usage` | 5 | `role delta finish done` | `Hi`, `!` | `gpt-4o-mini-2024-07-18` | null | `96c24ce8c3d7d85593a394335e2f5ef05490036889f0124448d29f5e89b75580` |
| `openai_responses-hello` | 11 | `response.created response.in_progress response.output_item.added response.content_part.added response.output_text.delta response.output_text.done response.content_part.done response.output_item.done response.completed` | `Hello`, ` there`, `!` | `gpt-4o-mini-2024-07-18` | 11 and 5 | `9295ebc8434089f7659cbf7b7b7624d9f46ef7907428b37fd66d52d1818bb448` |

The list above is in the order `loadTranscripts()` returns (code-unit order of `name`). The Chat files' last event is the JSON string `"[DONE]"`.

## `anthropic_messages-hello.json`

```json
{
  "version": 1,
  "name": "anthropic_messages-hello",
  "shape": "anthropic_messages",
  "provenance": "documented",
  "request": {"model":"claude-sonnet-4-5","stream":true,"body":{"model":"claude-sonnet-4-5","max_tokens":16,"messages":[{"role":"user","content":"Say hello."}],"stream":true}},
  "response": {
    "status": 200,
    "events": [
      {"type":"message_start","message":{"id":"REDACTED","type":"message","role":"assistant","model":"claude-sonnet-4-5-20250929","content":[],"stop_reason":null,"stop_sequence":null,"usage":{"input_tokens":9,"output_tokens":1}}},
      {"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}},
      {"type":"ping"},
      {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Hello"}},
      {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":" there"}},
      {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"!"}},
      {"type":"content_block_stop","index":0},
      {"type":"message_delta","delta":{"stop_reason":"end_turn","stop_sequence":null},"usage":{"output_tokens":3}},
      {"type":"message_stop"}
    ],
    "usage": {"input":9,"output":3},
    "text": "Hello there!"
  }
}
```

## `openai_chat-hello.json`

```json
{
  "version": 1,
  "name": "openai_chat-hello",
  "shape": "openai_chat",
  "provenance": "documented",
  "request": {"model":"gpt-4o-mini","stream":true,"body":{"model":"gpt-4o-mini","messages":[{"role":"user","content":"Say hello."}],"max_tokens":16,"stream":true,"stream_options":{"include_usage":true}}},
  "response": {
    "status": 200,
    "events": [
      {"id":"REDACTED","object":"chat.completion.chunk","created":1700000000,"model":"gpt-4o-mini-2024-07-18","choices":[{"index":0,"delta":{"role":"assistant","content":""},"finish_reason":null}],"usage":null},
      {"id":"REDACTED","object":"chat.completion.chunk","created":1700000000,"model":"gpt-4o-mini-2024-07-18","choices":[{"index":0,"delta":{"content":"Hello"},"finish_reason":null}],"usage":null},
      {"id":"REDACTED","object":"chat.completion.chunk","created":1700000000,"model":"gpt-4o-mini-2024-07-18","choices":[{"index":0,"delta":{"content":" there"},"finish_reason":null}],"usage":null},
      {"id":"REDACTED","object":"chat.completion.chunk","created":1700000000,"model":"gpt-4o-mini-2024-07-18","choices":[{"index":0,"delta":{"content":"!"},"finish_reason":null}],"usage":null},
      {"id":"REDACTED","object":"chat.completion.chunk","created":1700000000,"model":"gpt-4o-mini-2024-07-18","choices":[{"index":0,"delta":{},"finish_reason":"stop"}],"usage":null},
      {"id":"REDACTED","object":"chat.completion.chunk","created":1700000000,"model":"gpt-4o-mini-2024-07-18","choices":[],"usage":{"prompt_tokens":10,"completion_tokens":4,"total_tokens":14}},
      "[DONE]"
    ],
    "usage": {"input":10,"output":4},
    "text": "Hello there!"
  }
}
```

## `openai_chat-no-usage.json`

```json
{
  "version": 1,
  "name": "openai_chat-no-usage",
  "shape": "openai_chat",
  "provenance": "documented",
  "request": {"model":"gpt-4o-mini","stream":true,"body":{"model":"gpt-4o-mini","messages":[{"role":"user","content":"Say hello."}],"max_tokens":16,"stream":true}},
  "response": {
    "status": 200,
    "events": [
      {"id":"REDACTED","object":"chat.completion.chunk","created":1700000000,"model":"gpt-4o-mini-2024-07-18","choices":[{"index":0,"delta":{"role":"assistant","content":""},"finish_reason":null}]},
      {"id":"REDACTED","object":"chat.completion.chunk","created":1700000000,"model":"gpt-4o-mini-2024-07-18","choices":[{"index":0,"delta":{"content":"Hi"},"finish_reason":null}]},
      {"id":"REDACTED","object":"chat.completion.chunk","created":1700000000,"model":"gpt-4o-mini-2024-07-18","choices":[{"index":0,"delta":{"content":"!"},"finish_reason":null}]},
      {"id":"REDACTED","object":"chat.completion.chunk","created":1700000000,"model":"gpt-4o-mini-2024-07-18","choices":[{"index":0,"delta":{},"finish_reason":"stop"}]},
      "[DONE]"
    ],
    "usage": null,
    "text": "Hi!"
  }
}
```

## `openai_responses-hello.json`

```json
{
  "version": 1,
  "name": "openai_responses-hello",
  "shape": "openai_responses",
  "provenance": "documented",
  "request": {"model":"gpt-4o-mini","stream":true,"body":{"model":"gpt-4o-mini","input":[{"role":"user","content":"Say hello."}],"max_output_tokens":16,"stream":true}},
  "response": {
    "status": 200,
    "events": [
      {"type":"response.created","sequence_number":1,"response":{"id":"REDACTED","object":"response","created_at":1700000000,"status":"in_progress","model":"gpt-4o-mini-2024-07-18","output":[],"usage":null}},
      {"type":"response.in_progress","sequence_number":2,"response":{"id":"REDACTED","object":"response","created_at":1700000000,"status":"in_progress","model":"gpt-4o-mini-2024-07-18","output":[],"usage":null}},
      {"type":"response.output_item.added","sequence_number":3,"output_index":0,"item":{"type":"message","id":"REDACTED","status":"in_progress","role":"assistant","content":[]}},
      {"type":"response.content_part.added","sequence_number":4,"item_id":"REDACTED","output_index":0,"content_index":0,"part":{"type":"output_text","text":"","annotations":[]}},
      {"type":"response.output_text.delta","sequence_number":5,"item_id":"REDACTED","output_index":0,"content_index":0,"delta":"Hello","logprobs":[]},
      {"type":"response.output_text.delta","sequence_number":6,"item_id":"REDACTED","output_index":0,"content_index":0,"delta":" there","logprobs":[]},
      {"type":"response.output_text.delta","sequence_number":7,"item_id":"REDACTED","output_index":0,"content_index":0,"delta":"!","logprobs":[]},
      {"type":"response.output_text.done","sequence_number":8,"item_id":"REDACTED","output_index":0,"content_index":0,"text":"Hello there!","logprobs":[]},
      {"type":"response.content_part.done","sequence_number":9,"item_id":"REDACTED","output_index":0,"content_index":0,"part":{"type":"output_text","text":"Hello there!","annotations":[]}},
      {"type":"response.output_item.done","sequence_number":10,"output_index":0,"item":{"type":"message","id":"REDACTED","status":"completed","role":"assistant","content":[{"type":"output_text","text":"Hello there!","annotations":[]}]}},
      {"type":"response.completed","sequence_number":11,"response":{"id":"REDACTED","object":"response","created_at":1700000000,"status":"completed","model":"gpt-4o-mini-2024-07-18","output":[{"type":"message","id":"REDACTED","status":"completed","role":"assistant","content":[{"type":"output_text","text":"Hello there!","annotations":[]}]}],"usage":{"input_tokens":11,"output_tokens":5,"total_tokens":16}}}
    ],
    "usage": {"input":11,"output":5},
    "text": "Hello there!"
  }
}
```

## `ollama_chat-hello.json`

```json
{
  "version": 1,
  "name": "ollama_chat-hello",
  "shape": "ollama_chat",
  "provenance": "documented",
  "request": {"model":"qwen3:0.6b","stream":true,"body":{"model":"qwen3:0.6b","messages":[{"role":"user","content":"Say hello."}],"stream":true,"options":{"num_predict":16}}},
  "response": {
    "status": 200,
    "events": [
      {"model":"qwen3:0.6b","created_at":"2026-01-01T00:00:00Z","message":{"role":"assistant","content":"Hello"},"done":false},
      {"model":"qwen3:0.6b","created_at":"2026-01-01T00:00:00Z","message":{"role":"assistant","content":" there"},"done":false},
      {"model":"qwen3:0.6b","created_at":"2026-01-01T00:00:00Z","message":{"role":"assistant","content":"!"},"done":false},
      {"model":"qwen3:0.6b","created_at":"2026-01-01T00:00:00Z","message":{"role":"assistant","content":""},"done":true,"done_reason":"stop","total_duration":1,"load_duration":1,"prompt_eval_count":12,"prompt_eval_duration":1,"eval_count":6,"eval_duration":1}
    ],
    "usage": {"input":12,"output":6},
    "text": "Hello there!"
  }
}
```
