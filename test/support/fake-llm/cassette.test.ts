import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import { cassetteKey, replayCassette } from "./cassette.ts";
import type { Cassette, CassetteEntry } from "./cassette.ts";
import type { LlmShape } from "./index.ts";

const LAYOUT_DIGEST = "e713685545388bb77c1e508dc90a77f91b012bbe3ea7bb1aab838133722b4594";
const CHANGED_MODEL_DIGEST = "eb350d3ff06cf02dab82de204e1a4d017cdc3004c35176618a8e56a819e7c0c6";
const FIRST_VECTOR_DIGEST = "51705a2c9eb3e7e410a58f696a770c3ac3885a0cf43eb7fc88f5e47c11d4d30d";
const NULL_DIGEST = "74234e98afe7498fb5daf1f36ac2d78acc339464f950703b8c019892f982b90b";
const EMPTY_OBJECT_DIGEST = "44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a";
const MIXED_DIGEST = "435356d3217b6a7f4a9041276d6c127ad79f11942a588e8b585c2d7cb9da2954";
const PROTO_DIGEST = "23116145cb1a93a18c32d05bbb70c8eb66b5066cc44ffe8096f5034f4ac4d13e";

const B1 = '{"model":"m","messages":[{"role":"user","content":"hi"}],"max_tokens":16}';
const B1B = '{ "max_tokens" : 16,\n "messages":[ {"content":"hi","role":"user"} ], "model":"m" }';
const B2 = '{"model":"n","messages":[{"role":"user","content":"hi"}],"max_tokens":16}';

const encoder = new TextEncoder();

function enc(text: string): Uint8Array {
  return encoder.encode(text);
}

function sha(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

function nestedArrays(depth: number): string {
  return `${"[".repeat(depth)}0${"]".repeat(depth)}`;
}

function refusalOf(fn: () => unknown): RangeError {
  let caught: unknown;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof RangeError, "the refusal is a RangeError");
  return caught;
}

test("C-d7763ae2 K1 the key ignores layout and follows the model", () => {
  assert.equal(typeof cassetteKey, "function");
  assert.equal(cassetteKey("anthropic_messages", enc(B1)), LAYOUT_DIGEST);
  assert.equal(cassetteKey("anthropic_messages", enc(B1B)), LAYOUT_DIGEST);
  assert.equal(cassetteKey("anthropic_messages", enc(B2)), CHANGED_MODEL_DIGEST);
  assert.equal(cassetteKey("openai_chat", enc(B1)), LAYOUT_DIGEST);
});

test("C-d7763ae2 K2 the key follows every value in canonical JSON", () => {
  assert.equal(typeof cassetteKey, "function");
  assert.equal(cassetteKey("openai_chat", enc('{"b":1,"a":[true,null]}')), FIRST_VECTOR_DIGEST);
  assert.equal(cassetteKey("openai_chat", enc('{"a":[true,null],"b":1}')), FIRST_VECTOR_DIGEST);
  assert.equal(cassetteKey("openai_chat", enc("null")), NULL_DIGEST);
  assert.equal(cassetteKey("openai_chat", enc("{}")), EMPTY_OBJECT_DIGEST);
  assert.equal(cassetteKey("openai_chat", enc('{"b":1,"aa":2}')), sha('{"aa":2,"b":1}'));
  assert.equal(cassetteKey("openai_chat", enc("-0")), sha("0"));
  assert.equal(cassetteKey("openai_chat", enc("1e21")), sha("1e+21"));
  assert.equal(
    cassetteKey("openai_chat", enc('{"\uFF5E":1,"\u{1F600}":2}')),
    sha('{"\u{1F600}":2,"\uFF5E":1}'),
  );
  assert.equal(
    cassetteKey(
      "openai_chat",
      enc(
        '{"b":[3,1,2],"a":{"y":1.50,"x":-0},"c":"é\\u0001\\"","d":null,"e":true,"f":1e2}',
      ),
    ),
    MIXED_DIGEST,
  );
  assert.equal(
    cassetteKey("openai_chat", enc('{"__proto__":{"a":1},"a":1}')),
    PROTO_DIGEST,
  );
});

test("C-d7763ae2 K3 bodies that cannot be keyed are refused", () => {
  assert.equal(typeof cassetteKey, "function");
  const notJson: readonly Uint8Array[] = [
    enc("{"),
    enc(""),
    new Uint8Array([0xff, 0x7b, 0x7d]),
  ];
  for (const body of notJson) {
    assert.equal(
      refusalOf(() => cassetteKey("openai_chat", body)).message,
      "cassetteKey: body is not JSON",
    );
  }
  assert.equal(
    refusalOf(() => cassetteKey("openai_chat", enc('{"a":1e999}'))).message,
    "cassetteKey: a number is not finite",
  );
  assert.equal(
    refusalOf(() => cassetteKey("openai_chat", enc(nestedArrays(65)))).message,
    "cassetteKey: body is nested too deeply",
  );
  assert.equal(
    refusalOf(() => cassetteKey("nope" as unknown as LlmShape, enc("{}"))).message,
    "cassetteKey: unknown shape",
  );
  assert.match(cassetteKey("openai_chat", enc(nestedArrays(64))), /^[0-9a-f]{64}$/);
});

test("C-d7763ae2 K4 replay answers the entry by key and misses with null", () => {
  assert.equal(typeof replayCassette, "function");
  const entry: CassetteEntry = {
    key: LAYOUT_DIGEST,
    shape: "anthropic_messages",
    model: "m",
    reply: { text: "x" },
    provenance: "documented",
  };
  const cassette: Cassette = { version: 1, entries: [entry] };
  assert.equal(replayCassette(cassette, "anthropic_messages", enc(B1)), entry);
  assert.equal(replayCassette(cassette, "anthropic_messages", enc(B1B)), entry);
  assert.equal(replayCassette(cassette, "anthropic_messages", enc(B2)), null);
  assert.equal(replayCassette(cassette, "openai_chat", enc(B1)), null);
  assert.equal(replayCassette(cassette, "anthropic_messages", enc("{")), null);
  assert.equal(replayCassette(cassette, "anthropic_messages", enc("")), null);
  assert.equal(replayCassette(cassette, "anthropic_messages", enc('{"a":1e999}')), null);
});
