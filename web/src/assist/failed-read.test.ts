/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { ApiRequestError } from "../api/client.ts";
import { assistErrorMessage } from "./messages.ts";

const PANEL_URL = new URL("./DescribePanel.tsx", import.meta.url);
const BROWSER_URL = new URL("../../../e2e/test_m10_assist_failed_read.py", import.meta.url);

const FIXED_ALERT = "Calls to models are not set up on this server. Ask an administrator.";

test("C-68df1786 A failed read of the draft never says it is in the editor", () => {
  const alert = assistErrorMessage(new ApiRequestError(503, "EGRESS_UNAVAILABLE", "sk-secret"));
  assert.equal(alert, FIXED_ALERT);
  assert.equal(alert.includes("sk-secret"), false);

  const panel = readFileSync(PANEL_URL, "utf8");
  const placeStart = panel.indexOf("const placeDraft =");
  const finishStart = panel.indexOf("const finish =", placeStart);
  const submitStart = panel.indexOf("const submit =", finishStart);
  assert.ok(placeStart >= 0 && finishStart > placeStart && submitStart > finishStart);

  const placeBody = panel.slice(placeStart, finishStart);
  const finishBody = panel.slice(finishStart, submitStart);
  const placeCall = finishBody.indexOf("placeDraft(");
  assert.ok(placeCall >= 0, "DescribePanel places the saved draft");

  const early = finishBody.slice(0, placeCall);
  const closingAt = early.indexOf("setClosing(");
  const noDraftAt = early.indexOf("withDraft === null || withDraft.draft === null");
  assert.ok(
    closingAt < 0 || (noDraftAt >= 0 && closingAt > noDraftAt),
    "DescribePanel does not say the draft is in the editor before the version read answers",
  );

  const catchAt = placeBody.indexOf("catch (error)");
  assert.ok(catchAt >= 0, "DescribePanel catches a failed version read");
  const catchBody = placeBody.slice(catchAt);
  const afterRead = finishBody.slice(placeCall);
  assert.ok(
    /setHeld\(/.test(catchBody) ||
      /await placeDraft\(withDraft\)[\s\S]{0,160}setHeld\(/.test(afterRead),
    "DescribePanel holds the draft so Load the draft shows when the read fails",
  );

  const browser = readFileSync(BROWSER_URL, "utf8");
  assert.ok(
    browser.includes('@pytest.mark.l4("C-68df1786")'),
    "the browser test carries the criterion",
  );
  for (const token of [FIXED_ALERT, "It is in the editor.", "Load the draft", "503"]) {
    assert.ok(browser.includes(token), `the browser test checks ${token}`);
  }
});
