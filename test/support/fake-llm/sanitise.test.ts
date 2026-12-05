import assert from "node:assert/strict";
import { test } from "node:test";

import { sanitise } from "./transcripts.ts";

const KEY = "k-" + "rec-" + "6d2f41a7";

const S1 =
  '{"id":"msg_01XFDUDYJgAACzvnptvVoYEL","type":"message","note":"echo ' +
  KEY +
  '","request_id":"req_011CSHoEeqs5C35K2UUqR7Fy","organization":"org-4f9c","account":"acct_77","item_id":"msg_01ABCDEFGH","chunk":"chatcmpl-9Zx3Kd","ref":"resp_67ccd2bed1ec8190b14f","type2":"message_start","max_tokens":16,"response_format":"x","text":"say req_ok and my_msg_count and msg_count"}';

const S1_SANITISED =
  '{"id":"REDACTED","type":"message","note":"echo REDACTED","request_id":"REDACTED","organization":"REDACTED","account":"REDACTED","item_id":"REDACTED","chunk":"REDACTED","ref":"REDACTED","type2":"message_start","max_tokens":16,"response_format":"x","text":"say REDACTED and my_msg_count and REDACTED"}';

const SHORT_SECRET = "sk-" + "abcdefgh";
const LONG_SECRET = SHORT_SECRET + "-" + "extra";

function sanitised(text: string, secrets: readonly string[]): string {
  let result = "";
  assert.doesNotThrow(() => {
    result = sanitise(text, secrets);
  });
  return result;
}

test("C-46b88a40 Z1 secrets ids and tokens are replaced and the result is stable", () => {
  const result = sanitised(S1, [KEY]);
  assert.equal(result, S1_SANITISED);
  assert.doesNotThrow(() => {
    JSON.parse(result);
  });
  assert.equal(sanitised(result, [KEY]), result);
});

test("C-46b88a40 Z2 only string values of the named keys are replaced", () => {
  const text = '{"id" : 5, "id":null, "id": "x\\"y", "account":{"id":"z"}}';
  assert.equal(
    sanitised(text, []),
    '{"id" : 5, "id":null, "id": "REDACTED", "account":{"id":"REDACTED"}}',
  );
});

test("C-46b88a40 Z3 short or unsafe secrets and empty input are left alone", () => {
  assert.equal(sanitised('{"a":"short-k and short-k"}', ["short-k"]), '{"a":"short-k and short-k"}');
  assert.equal(sanitised('{"a":"ab\\"cdefgh"}', ['ab"cdefgh']), '{"a":"ab\\"cdefgh"}');
  assert.equal(sanitised('{"a":"b"}', []), '{"a":"b"}');
  assert.equal(sanitised("", [KEY]), "");
});

test("C-46b88a40 Z4 the longest secret is replaced first in both orders", () => {
  const text = `${LONG_SECRET} and ${SHORT_SECRET}`;
  assert.equal(sanitised(text, [SHORT_SECRET, LONG_SECRET]), "REDACTED and REDACTED");
  assert.equal(sanitised(text, [LONG_SECRET, SHORT_SECRET]), "REDACTED and REDACTED");
});
