import assert from "node:assert/strict";
import { test } from "node:test";

import { oidcContract, startFakeOidc } from "./index.ts";
import type { OidcContractCredentials } from "./index.ts";

const NOW = new Date("2026-10-25T12:00:00Z");
const REDIRECT = "http://127.0.0.1:9/cb";

test("C-33519c13 the form step reads any attribute order", async () => {
  const fake = await startFakeOidc({ now: () => NOW });
  fake.registerRedirect(REDIRECT);
  const credentials: OidcContractCredentials = {
    clientId: "ursitoare-engine",
    clientSecret: fake.clientSecret("ursitoare-engine"),
    redirectUri: REDIRECT,
    username: "alice",
    password: fake.passwordOf("alice"),
    organization: "org-a",
    groups: ["ursitoare-authors", "team-finance"],
  };

  const realFetch = globalThis.fetch;
  try {
    // Variant 1: reordered attributes -> all 10 resolve.
    globalThis.fetch = (async (...args: Parameters<typeof fetch>) => {
      const res = await realFetch(...args);
      const ct = res.headers.get("content-type") ?? "";
      if (!ct.includes("text/html")) return res;
      const text = await res.text();
      const tagMatch = /<form\b[^>]*>/.exec(text);
      const tag = tagMatch?.[0] ?? "";
      const aMatch = /\baction="([^"]*)"/.exec(tag);
      const action = aMatch?.[1] ?? "";
      const rewritten = text.replace(
        /<form\b[^>]*>/,
        `<form id="kc-form-login" onsubmit="login.disabled = true; return true;" action="${action}" method="post">`,
      );
      return new Response(rewritten, { status: res.status, statusText: res.statusText, headers: res.headers });
    }) as typeof fetch;

    const checks1 = oidcContract(fake.issuer, credentials);
    assert.equal(checks1.length, 10);
    for (const check of checks1) {
      await check.run();
    }

    // Variant 2: action removed -> six reject with "the login page has no form action".
    globalThis.fetch = (async (...args: Parameters<typeof fetch>) => {
      const res = await realFetch(...args);
      const ct = res.headers.get("content-type") ?? "";
      if (!ct.includes("text/html")) return res;
      const text = await res.text();
      const rewritten = text.replace(/<form\b[^>]*>/, (tag) =>
        tag.replace(/\s*\baction="[^"]*"/, ""),
      );
      return new Response(rewritten, { status: res.status, statusText: res.statusText, headers: res.headers });
    }) as typeof fetch;

    const checks2 = oidcContract(fake.issuer, credentials);
    let failed2 = 0;
    for (const check of checks2) {
      try {
        await check.run();
      } catch (error) {
        failed2 += 1;
        assert.equal((error as Error).message, "the login page has no form action");
      }
    }
    assert.equal(failed2, 6);

    // Variant 3: id is other-form -> six reject with the same message.
    globalThis.fetch = (async (...args: Parameters<typeof fetch>) => {
      const res = await realFetch(...args);
      const ct = res.headers.get("content-type") ?? "";
      if (!ct.includes("text/html")) return res;
      const text = await res.text();
      const rewritten = text.replace(/<form\b[^>]*>/, (tag) =>
        tag.replace(/\bid="kc-form-login"/, 'id="other-form"'),
      );
      return new Response(rewritten, { status: res.status, statusText: res.statusText, headers: res.headers });
    }) as typeof fetch;

    const checks3 = oidcContract(fake.issuer, credentials);
    let failed3 = 0;
    for (const check of checks3) {
      try {
        await check.run();
      } catch (error) {
        failed3 += 1;
        assert.equal((error as Error).message, "the login page has no form action");
      }
    }
    assert.equal(failed3, 6);
  } finally {
    globalThis.fetch = realFetch;
    await fake.close();
  }
});
