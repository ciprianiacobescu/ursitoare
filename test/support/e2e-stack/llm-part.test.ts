import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { mintkeyTenantId } from "../../../src/gateway/tenant.ts";
import type { FakeEgress } from "../fake-egress/index.ts";
import { putCredential } from "../fake-egress/vault-client.ts";
import type { FakeLlm } from "../fake-llm/index.ts";

import { PARTS_DIR, discoverParts } from "./discover.ts";
import { egressPart } from "./egress-part.ts";
import { llmApi, llmPart } from "./llm-part.ts";
import { E2eStackError } from "./part.ts";
import type { PartContext, PartHandle } from "./part.ts";

const SERVICE = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e01";
const KEY_VALUE = "p3-" + "key";
const L1_USER = "INVOICE INV-1001\nVendor: x";
const L1_TEXT = '{"vendor_name":"Acme GmbH","amount":2450,"currency":"EUR","due_date":"2026-11-30"}';

const tempRoots: string[] = [];

after(() => {
  for (const dir of tempRoots) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function tempRoot(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "e2e-llm-part-"));
  tempRoots.push(dir);
  return dir;
}

function contextFor(
  name: string,
  dataDir: string,
  handles: ReadonlyMap<string, PartHandle>,
): PartContext {
  return {
    name,
    dataDir,
    engineOrigin: "http://127.0.0.1:39080",
    controlOrigin: "http://127.0.0.1:39081",
    env: {},
    handles: new Map(handles),
  };
}

function refused(port: number): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const socket = net.connect(port, "127.0.0.1");
    socket.once("connect", () => {
      socket.destroy();
      resolve(false);
    });
    socket.once("error", (error: NodeJS.ErrnoException) => {
      socket.destroy();
      resolve(error.code === "ECONNREFUSED");
    });
  });
}

test("C-8cc5d7ff P1 P2 the llm part needs the egress part and llmApi needs the llm part", async () => {
  assert.equal(llmPart.name, "llm");

  let error: unknown;
  try {
    await llmPart.start(contextFor("llm", tempRoot(), new Map<string, PartHandle>()));
  } catch (caught) {
    error = caught;
  }
  assert.ok(error instanceof E2eStackError, `expected an E2eStackError, got ${String(error)}`);
  assert.equal(error.code, "STACK_PART_MISSING");
  assert.deepEqual(error.details, { part: "egress" });

  let missing: unknown;
  try {
    llmApi(new Map<string, PartHandle>());
  } catch (caught) {
    missing = caught;
  }
  assert.ok(missing instanceof E2eStackError, `expected an E2eStackError, got ${String(missing)}`);
  assert.equal(missing.code, "STACK_PART_MISSING");
  assert.deepEqual(missing.details, { part: "llm" });
});

test("C-8cc5d7ff P3 P4 P5 the llm part serves an extraction through the egress, resets and closes", async () => {
  const root = tempRoot();
  const handles = new Map<string, PartHandle>();
  let egressHandle: PartHandle | undefined;
  let llmHandle: PartHandle | undefined;
  try {
    egressHandle = await egressPart.start(contextFor("egress", path.join(root, "egress"), handles));
    handles.set("egress", egressHandle);
    const egress = (egressHandle.api as { fake: FakeEgress }).fake;

    try {
      llmHandle = await llmPart.start(contextFor("llm", path.join(root, "llm"), handles));
    } catch (error) {
      assert.fail(`expected the llm part to start: ${String(error)}`);
    }
    assert.deepEqual(llmHandle.env, {});
    handles.set("llm", llmHandle);
    const llm: FakeLlm = llmApi(handles).llm;
    assert.equal((llmHandle.api as { llm?: FakeLlm }).llm, llm);
    assert.deepEqual(llm.calls(), []);

    const tenant = mintkeyTenantId("p3");
    const put = await putCredential(egress.vaultUrl, egress.vaultAdmin, {
      tenantId: tenant,
      serviceId: SERVICE,
      authScheme: 1,
      value: Buffer.from(KEY_VALUE),
      headerName: "x-api-key",
      callerActorId: "p3",
      targetUrl: "http://llm.fake.test",
    });
    assert.equal(put.grpcStatus, 0, put.grpcMessage);

    const issued = await fetch(`${egress.brokerUrl}/v1/issue`, {
      method: "POST",
      headers: {
        "x-mintkey-service-token": egress.brokerServiceToken,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        agent_id: "p3",
        service_id: SERVICE,
        tenant_id: tenant,
        scope: "call",
        ttl_seconds: 60,
      }),
    });
    assert.equal(issued.status, 200);
    const token = ((await issued.json()) as { token: string }).token;

    const answer = await fetch(`${egress.proxyUrl}/${SERVICE}/v1/messages`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "m",
        max_tokens: 64,
        stream: false,
        messages: [{ role: "user", content: L1_USER }],
      }),
    });
    assert.equal(answer.status, 200);
    const parsed = (await answer.json()) as { content: { text: string }[] };
    assert.equal(parsed.content[0]?.text, L1_TEXT);

    const recorded = llm.calls();
    assert.equal(recorded.length, 1);
    assert.equal(recorded[0]?.shape, "anthropic_messages");
    assert.equal(recorded[0]?.host, "llm.fake.test");
    assert.equal(recorded[0]?.authSeen, "x-api-key");
    assert.equal(recorded[0]?.ruleId, "extract-inv-1001");
    assert.equal(recorded[0]?.status, 200);
    assert.ok(!JSON.stringify(recorded).includes(KEY_VALUE), "no credential value in the records");

    const forwarded = egress.requests();
    assert.equal(forwarded.length, 1);
    assert.equal(forwarded[0]?.host, "llm.fake.test");
    assert.equal(forwarded[0]?.path, "/v1/messages");
    assert.equal(forwarded[0]?.status, 200);
    assert.equal(forwarded[0]?.outcome, "allowed");

    await llmPart.beforeReset?.(contextFor("llm", path.join(root, "llm"), handles));
    assert.deepEqual(llm.calls(), []);

    const port = Number(new URL(llm.origin).port);
    await llmHandle.close();
    await llmHandle.close();
    assert.equal(await refused(port), true, "the origin refuses after close");
    await assert.rejects(fetch(llm.origin));
  } finally {
    await llmHandle?.close().catch(() => undefined);
    await egressHandle?.close().catch(() => undefined);
  }
});

test("C-8cc5d7ff P6 the llm part is discovered after egress and mcp with its one-line file", async () => {
  const names = (await discoverParts()).map((part) => part.name);
  assert.ok(names.includes("llm"), "the llm part is discovered");
  assert.ok(names.indexOf("llm") > names.indexOf("egress"));
  assert.ok(names.indexOf("llm") > names.indexOf("mcp"));
  assert.equal(
    readFileSync(path.join(PARTS_DIR, "65-llm.ts"), "utf8").trim(),
    'export { llmPart as part } from "../llm-part.ts";',
  );
});
