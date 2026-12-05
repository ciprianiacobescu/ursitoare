import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { cassetteKey, cassetteOf } from "./cassette.ts";
import { loadTranscripts, loadTranscriptsFrom } from "./transcripts.ts";
import type { Transcript } from "./transcripts.ts";

const encoder = new TextEncoder();

interface Row {
  name: string;
  model: string;
  reportedModel: string;
  text: string;
  chunks: number;
  usage: { input: number; output: number } | null;
}

const ROWS: readonly Row[] = [
  {
    name: "anthropic_messages-hello",
    model: "claude-sonnet-4-5",
    reportedModel: "claude-sonnet-4-5-20250929",
    text: "Hello there!",
    chunks: 3,
    usage: { input: 9, output: 3 },
  },
  {
    name: "ollama_chat-hello",
    model: "qwen3:0.6b",
    reportedModel: "qwen3:0.6b",
    text: "Hello there!",
    chunks: 3,
    usage: { input: 12, output: 6 },
  },
  {
    name: "openai_chat-hello",
    model: "gpt-4o-mini",
    reportedModel: "gpt-4o-mini-2024-07-18",
    text: "Hello there!",
    chunks: 3,
    usage: { input: 10, output: 4 },
  },
  {
    name: "openai_chat-no-usage",
    model: "gpt-4o-mini",
    reportedModel: "gpt-4o-mini-2024-07-18",
    text: "Hi!",
    chunks: 2,
    usage: null,
  },
  {
    name: "openai_responses-hello",
    model: "gpt-4o-mini",
    reportedModel: "gpt-4o-mini-2024-07-18",
    text: "Hello there!",
    chunks: 3,
    usage: { input: 11, output: 5 },
  },
];

function transcriptKey(transcript: Transcript): string {
  return cassetteKey(transcript.shape, encoder.encode(JSON.stringify(transcript.request.body)));
}

test("C-40178f58 O1 cassetteOf builds one entry per transcript with its key shape model and reply", () => {
  assert.doesNotThrow(() => {
    const transcripts = loadTranscripts();
    assert.equal(transcripts.length, ROWS.length);
    const cassette = cassetteOf(transcripts);
    assert.equal(cassette.version, 1);
    assert.equal(cassette.entries.length, ROWS.length);
    for (let index = 0; index < ROWS.length; index += 1) {
      const row = ROWS[index];
      const transcript = transcripts[index];
      const entry = cassette.entries[index];
      assert.ok(row !== undefined && transcript !== undefined && entry !== undefined);
      assert.equal(transcript.name, row.name);
      assert.equal(entry.key, transcriptKey(transcript));
      assert.equal(entry.shape, transcript.shape);
      assert.equal(entry.model, row.model);
      assert.equal(entry.provenance, "documented");
      const expectedReply: {
        text: string;
        model: string;
        chunks: number;
        usage?: { input: number; output: number };
      } =
        row.usage === null
          ? { text: row.text, model: row.reportedModel, chunks: row.chunks }
          : {
              text: row.text,
              model: row.reportedModel,
              chunks: row.chunks,
              usage: row.usage,
            };
      assert.deepEqual(entry.reply, expectedReply);
      if (row.usage === null) {
        assert.equal(Object.hasOwn(entry.reply, "usage"), false);
      }
    }
    assert.deepEqual(cassetteOf([]), { version: 1, entries: [] });
  });
});

test("C-40178f58 O2 a duplicate request is refused with both transcript names", () => {
  const [first] = loadTranscripts();
  assert.ok(first !== undefined);
  assert.equal(first.name, "anthropic_messages-hello");
  const copy: Transcript = { ...first, name: "anthropic_messages-copy" };
  assert.throws(
    () => cassetteOf([first, copy]),
    {
      name: "RangeError",
      message: "cassetteOf: anthropic_messages-hello and anthropic_messages-copy have the same request",
    },
  );
});

test("C-412aa765 L3 a recorded transcript gives a recorded cassette entry", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "cassette-of-recorded-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const [base] = loadTranscripts();
  assert.ok(base !== undefined);
  writeFileSync(
    join(dir, `${base.name}.json`),
    JSON.stringify({ ...base, provenance: "recorded" }),
  );
  const loaded = loadTranscriptsFrom(dir);
  assert.equal(loaded.length, 1);
  const transcript = loaded[0];
  assert.ok(transcript !== undefined);
  assert.equal(transcript.provenance, "recorded");
  assert.doesNotThrow(() => {
    const cassette = cassetteOf([transcript]);
    assert.equal(cassette.entries.length, 1);
    assert.equal(cassette.entries[0]?.provenance, "recorded");
  });
});
