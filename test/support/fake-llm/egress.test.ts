import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";

import { startFakeEgress } from "../fake-egress/index.ts";
import type { FakeEgress } from "../fake-egress/index.ts";
import { putCredential } from "../fake-egress/vault-client.ts";
import type { VaultPutInput } from "../fake-egress/wire.ts";
import type { FakeLlm, FakeLlmCall, FakeLlmOptions } from "./index.ts";
import { startFakeLlm } from "./index.ts";

const T_A = "4b8a2c1e-0000-8000-8000-000000000001";
const S1 = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e11";
const S2 = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e12";
const S3 = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e13";
const S4 = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e14";

const SECRET_ANTHROPIC = "kv-" + "anthropic-7c1d";
const SECRET_CHAT = "kv-" + "chat-9e2f";
const SECRET_PLACEHOLDER = "kv-" + "placeholder-3b8a";

const RQ_A =
  '{"model":"claude-x","max_tokens":64,"system":"S-A","messages":[{"role":"user","content":"U-A"}],"stream":true}';
const RQ_C =
  '{"model":"gpt-x","messages":[{"role":"system","content":"S-C"},{"role":"user","content":"U-C"}],"max_tokens":64,"stream":true,"stream_options":{"include_usage":true}}';
const RQ_O =
  '{"model":"qwen3:0.6b","messages":[{"role":"system","content":"S-O"},{"role":"user","content":"U-O"}]}';

interface Reply {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
}

function request(
  base: string,
  method: string,
  path: string,
  headers: http.OutgoingHttpHeaders,
  body?: string,
): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const url = new URL(base);
    const req = http.request(
      { host: url.hostname, port: url.port, method, path, headers, agent: false },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString("utf8"),
          });
        });
      },
    );
    req.on("error", reject);
    req.end(body);
  });
}

interface SseEvent {
  event: string | null;
  data: unknown;
}

function parseSse(text: string): SseEvent[] {
  const events: SseEvent[] = [];
  for (const block of text.split(/\r?\n\r?\n/)) {
    const lines = block.split(/\r?\n/);
    let event: string | null = null;
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith("event:")) {
        event = line.slice("event:".length).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice("data:".length).trim());
      }
    }
    if (dataLines.length === 0) {
      continue;
    }
    const raw = dataLines.join("\n");
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      data = raw;
    }
    events.push({ event, data });
  }
  return events;
}

async function startLlm(opts?: FakeLlmOptions): Promise<FakeLlm> {
  let fake: FakeLlm | undefined;
  await assert.doesNotReject(async () => {
    fake = await startFakeLlm(opts);
  });
  assert.ok(fake !== undefined, "fake llm started");
  return fake;
}

async function startEgress(): Promise<FakeEgress> {
  let egress: FakeEgress | undefined;
  await assert.doesNotReject(async () => {
    egress = await startFakeEgress();
  });
  assert.ok(egress !== undefined, "fake egress started");
  return egress;
}

function credential(
  serviceId: string,
  authScheme: number,
  headerName: string,
  value: string,
): VaultPutInput {
  return {
    tenantId: T_A,
    serviceId,
    authScheme,
    value: Buffer.from(value, "utf8"),
    headerName,
    callerActorId: "carol",
    targetUrl: "https://llm.fake.test",
  };
}

async function put(egress: FakeEgress, input: VaultPutInput): Promise<void> {
  let status = -1;
  await assert.doesNotReject(async () => {
    status = (await putCredential(egress.vaultUrl, egress.vaultAdmin, input)).grpcStatus;
  });
  assert.equal(status, 0, "credential stored");
}

async function issue(egress: FakeEgress, serviceId: string): Promise<string> {
  const res = await fetch(`${egress.brokerUrl}/v1/issue`, {
    method: "POST",
    headers: {
      "x-mintkey-service-token": egress.brokerServiceToken,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      agent_id: "alice",
      service_id: serviceId,
      tenant_id: T_A,
      scope: "call",
      ttl_seconds: 60,
    }),
  });
  assert.equal(res.status, 200);
  const body = (await res.json()) as { token: string };
  return body.token;
}

async function viaProxy(
  egress: FakeEgress,
  serviceId: string,
  path: string,
  headers: http.OutgoingHttpHeaders,
  body: string,
): Promise<Reply> {
  const token = await issue(egress, serviceId);
  return request(
    egress.proxyUrl,
    "POST",
    `/${serviceId}${path}`,
    { authorization: `Bearer ${token}`, "content-type": "application/json", ...headers },
    body,
  );
}

function callsOf(fake: FakeLlm): FakeLlmCall[] {
  let captured: FakeLlmCall[] | undefined;
  assert.doesNotThrow(() => {
    captured = fake.calls();
  });
  assert.ok(captured !== undefined, "calls() returned records");
  return captured;
}

test("C-09d4ee3a X1 to X4 three credentialed services reach the fake through the egress", async () => {
  assert.equal(typeof startFakeEgress, "function");
  const egress = await startEgress();
  const fake = await startLlm({
    fallback: { text: "hello world", usage: { input: 11, output: 2 } },
  });
  try {
    egress.addUpstream("llm.fake.test", fake.origin);
    await put(egress, credential(S1, 1, "x-api-key", SECRET_ANTHROPIC));
    await put(egress, credential(S2, 3, "", SECRET_CHAT));
    await put(egress, credential(S3, 1, "x-fake-llm-key", SECRET_PLACEHOLDER));

    const x1 = await viaProxy(egress, S1, "/v1/messages", {
      "anthropic-version": "2023-06-01",
      "x-ursitoare-call": "run1:n1:1:1",
    }, RQ_A);
    assert.equal(x1.status, 200, "X1 status");
    assert.match(String(x1.headers["content-type"]), /text\/event-stream/, "X1 content type");
    assert.equal(x1.headers["x-fake-llm-auth"], "x-api-key", "X1 auth header");
    assert.equal(x1.headers["x-fake-llm-call"], "run1:n1:1:1", "X1 call header");
    const aEvents = parseSse(x1.body);
    assert.equal(aEvents.length, 9, "X1 nine events");
    assert.equal(aEvents[aEvents.length - 1]?.event, "message_stop", "X1 last event");

    const x2 = await viaProxy(egress, S2, "/v1/chat/completions", {
      "x-ursitoare-call": "run1:n1:1:2",
    }, RQ_C);
    assert.equal(x2.status, 200, "X2 status");
    assert.equal(x2.headers["x-fake-llm-auth"], "authorization", "X2 auth header");
    assert.equal(x2.headers["x-fake-llm-call"], "run1:n1:1:2", "X2 call header");
    const cEvents = parseSse(x2.body);
    assert.equal(cEvents.length, 7, "X2 seven records");
    assert.equal(cEvents[cEvents.length - 1]?.data, "[DONE]", "X2 last record");
    assert.deepEqual(
      (cEvents[5]?.data as { choices?: unknown; usage?: unknown }).usage,
      { prompt_tokens: 11, completion_tokens: 2, total_tokens: 13 },
      "X2 usage chunk",
    );

    const x3 = await viaProxy(egress, S3, "/api/chat", {
      "x-ursitoare-call": "run1:n1:1:3",
    }, RQ_O);
    assert.equal(x3.status, 200, "X3 status");
    assert.match(String(x3.headers["content-type"]), /application\/x-ndjson/, "X3 content type");
    assert.equal(x3.headers["x-fake-llm-auth"], "none", "X3 auth header");
    assert.equal(x3.headers["x-fake-llm-call"], "run1:n1:1:3", "X3 call header");
    const oLines = x3.body.split("\n").filter((line) => line !== "");
    assert.equal(oLines.length, 4, "X3 four lines");
    const oLast = JSON.parse(oLines[oLines.length - 1] ?? "{}") as {
      done?: boolean;
      done_reason?: string;
    };
    assert.equal(oLast.done, true, "X3 final line done");
    assert.equal(oLast.done_reason, "stop", "X3 done reason");

    const x4 = await viaProxy(egress, S4, "/v1/messages", {}, RQ_A);
    assert.equal(x4.status, 502, "X4 status");
    assert.equal(x4.body, "bad gateway: vault error\n", "X4 body");

    const records = callsOf(fake);
    assert.deepEqual(
      records.map((call) => [
        call.seq,
        call.shape,
        call.host,
        call.stream,
        call.status,
        call.authSeen,
        call.callHeader,
      ]),
      [
        [1, "anthropic_messages", "llm.fake.test", true, 200, "x-api-key", "run1:n1:1:1"],
        [2, "openai_chat", "llm.fake.test", true, 200, "authorization", "run1:n1:1:2"],
        [3, "ollama_chat", "llm.fake.test", true, 200, "none", "run1:n1:1:3"],
      ],
      "three fake records",
    );

    const forwarded = egress.requests();
    assert.equal(forwarded.length, 4, "four egress records");
    const f1 = forwarded[0];
    const f2 = forwarded[1];
    const f3 = forwarded[2];
    const f4 = forwarded[3];
    assert.ok(f1 !== undefined && f2 !== undefined && f3 !== undefined && f4 !== undefined);
    assert.deepEqual(
      [f1.serviceId, f1.outcome, f1.status, f1.headers["x-api-key"]],
      [S1, "allowed", 200, "[credential]"],
      "X1 egress record",
    );
    assert.deepEqual(
      [f2.serviceId, f2.outcome, f2.status, f2.headers["authorization"]],
      [S2, "allowed", 200, "[credential]"],
      "X2 egress record",
    );
    assert.deepEqual(
      [f3.serviceId, f3.outcome, f3.status, f3.headers["x-fake-llm-key"]],
      [S3, "allowed", 200, "[credential]"],
      "X3 egress record",
    );
    assert.deepEqual([f4.serviceId, f4.outcome, f4.status], [S4, "rejected", 502], "X4 egress record");

    const everything = `${x1.body}\n${x2.body}\n${x3.body}\n${x4.body}\n${JSON.stringify(records)}`;
    for (const secret of [SECRET_ANTHROPIC, SECRET_CHAT, SECRET_PLACEHOLDER]) {
      assert.ok(!everything.includes(secret), `no ${secret} in answers or records`);
    }
  } finally {
    await fake.close();
    await egress.close();
  }
});
