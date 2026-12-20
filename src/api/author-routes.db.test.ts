import assert from "node:assert/strict";
import { test } from "node:test";

import { sequentialIds, systemClock } from "../core/index.ts";
import { createPolicyRuntime } from "../grants/policy-runtime.ts";
import { aliasGrantSources, revokeAliasGrantTx } from "../llm/alias-grants.ts";
import { invokeLlmRequest } from "../llm/request.ts";
import { createLogger } from "../observability/index.ts";
import { defaultSrcDir } from "../pdp/index.ts";
import { finishRoundTx, getAuthorRound } from "../registry/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import { startAuthorRig } from "../../test/support/author/rig.ts";
import type { AuthorRig } from "../../test/support/author/rig.ts";
import type { AuthorRoundView } from "./author-routes.ts";

const URL_REQUESTS = "/api/v1/author-requests";
const FLOW = "ap-limit-check";
const D1 = "M10-JOURNEY-ASSIST: check an amount against the approved limit";
const LEASE_PLUS_MS = 180_001;

const HUMAN = [
  'ursitoare: "0.1"',
  `flow: ${FLOW}`,
  "version: 1.0.0",
  "inputs: { type: object }",
  "start: done",
  "nodes:",
  "  done: { kind: end, status: completed }",
  "",
].join("\n");

function bad(version: string): string {
  return [
    'ursitoare: "0.1"',
    `flow: ${FLOW}`,
    `version: ${version}`,
    "inputs: { type: object, properties: { note: { type: string } }, required: [note] }",
    "start: lookup",
    "nodes:",
    '  lookup: { kind: block, uses: "crm.lookup_account@1", with: { query: "${{ inputs.note }}" }, next: check }',
    '  check: { kind: llm.extract, input: { text: "${{ inputs.note }}" }, instructions: State the approved limit that applies to this request., context: [{ source: "resource://policies/ap-limits", tier: approved }], output_schema: { type: object, properties: { limit: { type: number } }, required: [limit] }, next: done }',
    "  done: { kind: end, status: completed }",
    "",
  ].join("\n");
}

const CLEAN = bad("1.0.0")
  .replace("start: lookup", "start: check")
  .split("\n")
  .filter((line) => !line.startsWith("  lookup:"))
  .join("\n");
const OTHER = CLEAN.replace(`flow: ${FLOW}`, "flow: other");
const PAY = [
  'ursitoare: "0.1"',
  `flow: ${FLOW}`,
  "version: 1.0.0",
  "inputs: { type: object, properties: { invoice_id: { type: string } }, required: [invoice_id] }",
  "start: fetch",
  "nodes:",
  '  fetch: { kind: block, uses: "invoices.get@1", with: { invoice_id: "${{ inputs.invoice_id }}" }, next: extract }',
  '  extract: { kind: llm.extract, input: { text: "${{ nodes.fetch.output.raw_text }}" }, instructions: Read the invoice., output_schema: { type: object, properties: { vendor_id: { type: string }, amount: { type: number } }, required: [vendor_id, amount] }, next: pay }',
  '  pay: { kind: block, uses: "erp.create_payment@1", with: { vendor_id: "${{ nodes.extract.output.vendor_id }}", amount: "${{ nodes.extract.output.amount }}", currency: EUR, reference: "${{ inputs.invoice_id }}" }, next: done }',
  "  done: { kind: end, status: completed }",
  "",
].join("\n");

function fenced(text: string): string {
  return "```yaml\n" + text + "```";
}

let ruleSeq = 0;
function reply(rig: AuthorRig, text: string, extra: { status?: number; headerDelayMs?: number } = {}): void {
  ruleSeq += 1;
  rig.fake.addRule({ id: `r-${ruleSeq}`, when: {}, reply: { text, ...extra }, times: 1 });
}

async function withRig(
  opts: Parameters<typeof startAuthorRig>[0],
  body: (rig: AuthorRig) => Promise<void>,
): Promise<void> {
  let rig: AuthorRig | undefined;
  await assert.doesNotReject(async () => {
    rig = await startAuthorRig(opts);
  });
  assert.ok(rig !== undefined);
  try {
    await body(rig);
  } finally {
    await rig.close();
  }
}

interface Res {
  status: number;
  headers: Record<string, string>;
  body: unknown;
}

function view(res: Res): AuthorRoundView {
  assert.equal(res.status, 201);
  return res.body as AuthorRoundView;
}

function errorOf(res: Res): { code: string; details?: Record<string, unknown> } {
  return (res.body as { error: { code: string; details?: Record<string, unknown> } }).error;
}

async function rows<T extends object>(rig: AuthorRig, sql: string, params: unknown[] = []): Promise<T[]> {
  return withTenantTx(rig.db.ownerPool, rig.a, async (tx) => (await tx.query(sql, params)).rows as T[]);
}

async function count(rig: AuthorRig, table: string): Promise<number> {
  const r = await rows<{ n: string }>(rig, `SELECT count(*)::text AS n FROM ursitoare.${table}`);
  return Number(r[0]?.n ?? "-1");
}

async function decisions(rig: AuthorRig, userId: string): Promise<string[]> {
  const r = await rows<{ action: string }>(
    rig,
    "SELECT action FROM ursitoare.policy_decision WHERE principal LIKE '%' || $1 || '%' ORDER BY decided_at, decision_id",
    [userId],
  );
  return r.map((x) => x.action);
}

async function eventCount(rig: AuthorRig, type: string): Promise<number> {
  const r = await rows<{ n: string }>(
    rig,
    "SELECT count(*)::text AS n FROM ursitoare.audit_event WHERE event_type = $1",
    [type],
  );
  return Number(r[0]?.n ?? "-1");
}

function first(rig: AuthorRig, who: string, description: string, key: string): Promise<Res> {
  return rig.post(who, URL_REQUESTS, { flowId: FLOW, description }, { "idempotency-key": key });
}

function next(rig: AuthorRig, who: string, requestId: string, key: string): Promise<Res> {
  return rig.post(who, `${URL_REQUESTS}/${requestId}/rounds`, {}, { "idempotency-key": key });
}

test("C-8d162b12: a human without the permit is refused with one denial each and nothing written", async () => {
  await withRig(undefined, async (rig) => {
    const one = await first(rig, "bob", D1, "k-bob");
    const again = await first(rig, "bob", D1, "k-bob");
    assert.equal(one.status, 403);
    assert.equal(errorOf(one).code, "FORBIDDEN");
    assert.equal(again.status, 403);
    assert.equal(errorOf(again).code, "FORBIDDEN");
    assert.equal(await eventCount(rig, "authz.denied"), 2);
    assert.equal(await count(rig, "author_request"), 0);
    assert.equal(await count(rig, "author_round"), 0);
    assert.equal(rig.fake.calls().length, 0);
  });
});

test("C-c52127b7: author_flow is decided first on every request", async () => {
  await withRig(undefined, async (rig) => {
    reply(rig, fenced(CLEAN));
    const before = await first(rig, "alice", D1, "k-before");
    const created = view(before);
    const forbid = `forbid (principal == User::"${rig.a.tenantId}/${rig.users.alice}", action == Action::"author_flow", resource);`;
    await rig.deploy(forbid);
    const callsBefore = rig.fake.calls().length;
    const denied = await first(rig, "alice", D1, "k-new");
    const rounds = await next(rig, "alice", created.requestId, "k-rounds");
    const replay = await first(rig, "alice", D1, "k-before");
    for (const r of [denied, rounds, replay]) {
      assert.equal(r.status, 403);
      assert.equal(errorOf(r).code, "FORBIDDEN");
    }
    assert.equal(rig.fake.calls().length, callsBefore);
    assert.equal(await eventCount(rig, "authz.denied"), 3);
    assert.equal(await count(rig, "author_request"), 1);
    await rig.deploy();
    reply(rig, fenced(CLEAN));
    assert.equal((await first(rig, "alice", D1, "k-after")).status, 201);

    const dave = await first(rig, "dave", D1, "k-dave");
    assert.equal(dave.status, 403);
    assert.deepEqual(await decisions(rig, rig.users.dave), ["author_flow", "edit_flow"]);

    await rig.deploy(`permit (principal in Role::"approver", action == Action::"edit_flow", resource);`);
    const bob = await first(rig, "bob", D1, "k-bob");
    assert.equal(bob.status, 403);
    assert.deepEqual(await decisions(rig, rig.users.bob), ["author_flow"]);
  });
});

test("C-f0136dc5: round 1 drafts one flow and saves it as the human's", async () => {
  await withRig(undefined, async (rig) => {
    reply(rig, fenced(CLEAN));
    const res = await first(rig, "alice", D1, "k1");
    const v = view(res);
    assert.equal(v.requestId, "author_00000000-0000-7000-8000-000000000000");
    assert.equal(v.round, 1);
    assert.equal(v.maxRounds, 5);
    assert.equal(v.state, "converged");
    assert.equal(v.endReason, "clean");
    assert.deepEqual(v.draft && { ...v.draft, hash: undefined }, {
      hash: undefined,
      number: 2,
      state: "validated",
      created: true,
      requestedBy: rig.users.alice,
    });
    assert.deepEqual([v.errors, v.warnings, v.lint], [[], [], []]);
    assert.deepEqual(v.model, { alias: "haiku-fast", snapshot: "haiku-2026-12-01" });
    assert.deepEqual(v.usage, { inputTokens: 1200, outputTokens: 150, costMicros: 1950, currency: "USD" });
    const ver = await rows<{ author: string; requested_by: string }>(
      rig,
      "SELECT author, requested_by FROM ursitoare.flow_version WHERE flow_id = $1 AND version_no = 2",
      [FLOW],
    );
    assert.deepEqual(ver, [{ author: rig.users.alice, requested_by: rig.users.alice }]);
    const req = await rows<{ actor_chain: string[] }>(rig, "SELECT actor_chain FROM ursitoare.author_request");
    assert.deepEqual(req[0]?.actor_chain, [rig.users.alice, "llm-author"]);
    const callId = "author_00000000-0000-7000-8000-000000000000:llm-author:0:0:1:0";
    const round = await rows<{ call_id: string }>(rig, "SELECT call_id FROM ursitoare.author_round");
    assert.equal(round[0]?.call_id, callId);
    assert.equal(rig.fake.calls({ callHeader: callId }).length, 1);
    assert.equal(await count(rig, "llm_call"), 0);
    assert.equal(await eventCount(rig, "author.request_created"), 1);
    assert.equal(await eventCount(rig, "author.round_completed"), 1);
  });
});

test("C-190ea3f4: a failing round is repaired from its findings", async () => {
  await withRig(undefined, async (rig) => {
    reply(rig, fenced(bad("1.0.0")));
    const r1 = view(await first(rig, "alice", D1, "k1"));
    assert.equal(r1.outcome, "errors");
    assert.equal(r1.state, "open");
    assert.equal(r1.draft?.state, "draft");
    assert.deepEqual(r1.errors, [
      {
        layer: "L2",
        code: "L2_UNKNOWN_BLOCK",
        node: "lookup",
        path: "/nodes/lookup/uses",
        message: 'block "crm.lookup_account@1" is not in the catalogue',
      },
    ]);
    assert.equal(r1.lint.length, 1);
    assert.equal(r1.lint[0]?.code, "LINT_NO_GRANT");
    assert.equal(r1.lint[0]?.path, "/nodes/lookup/uses");
    assert.equal(
      r1.lint[0]?.message,
      'block "crm.lookup_account@1" has no grant for your roles or your user; ask an administrator for a grant',
    );
    assert.deepEqual(
      [r1.capabilities?.reads_untrusted, r1.capabilities?.reads_private, r1.capabilities?.has_send_or_pay],
      [true, true, true],
    );
    reply(rig, fenced(CLEAN));
    const r2 = view(await next(rig, "alice", r1.requestId, "k2"));
    assert.equal(rig.fake.calls().length, 2);
    assert.equal(r2.round, 2);
    assert.equal(r2.state, "converged");
    assert.equal(r2.draft?.number, 3);
    assert.equal(r2.draft?.state, "validated");
  });
});

test("C-f15cac3b: capabilities show the private fact", async () => {
  await withRig(undefined, async (rig) => {
    reply(rig, fenced(bad("1.0.0")));
    const r1 = view(await first(rig, "alice", D1, "k1"));
    reply(rig, fenced(CLEAN));
    const r2 = view(await next(rig, "alice", r1.requestId, "k2"));
    assert.deepEqual(r2.capabilities, {
      reads_untrusted: false,
      reads_private: true,
      has_send_or_pay: false,
      evidence: {
        reads_untrusted: [],
        reads_private: [{ at: "/nodes/check/context/0", tool: "resource://policies/ap-limits" }],
        has_send_or_pay: [],
      },
    });
    assert.deepEqual(r2.warnings, []);
  });
});

test("C-3756c0ba: the cap holds and one request makes one call", async () => {
  await withRig(undefined, async (rig) => {
    reply(rig, fenced(bad("1.0.1")));
    const r1 = view(await first(rig, "alice", D1, "k1"));
    assert.equal(rig.fake.calls().length, 1);
    let last = r1;
    for (let n = 2; n <= 5; n += 1) {
      reply(rig, fenced(bad(`1.0.${n}`)));
      last = view(await next(rig, "alice", r1.requestId, `k${n}`));
      assert.equal(rig.fake.calls().length, n);
    }
    assert.equal(last.state, "exhausted");
    assert.equal(last.endReason, "cap");
    assert.equal(last.draft?.number, 6);
    assert.equal(last.draft?.state, "draft");
    assert.equal(last.draft?.created, true);
    const versions = await rows<{ state: string; requested_by: string | null }>(
      rig,
      "SELECT state, requested_by FROM ursitoare.flow_version WHERE flow_id = $1 AND requested_by IS NOT NULL",
      [FLOW],
    );
    assert.equal(versions.length, 5);
    assert.ok(versions.every((x) => x.requested_by === rig.users.alice && x.state !== "published"));
    const sixth = await next(rig, "alice", r1.requestId, "k6");
    assert.equal(sixth.status, 422);
    assert.equal(errorOf(sixth).code, "OPERATION_REFUSED");
    assert.equal(errorOf(sixth).details?.["reason"], "rounds_exhausted");
    assert.equal(rig.fake.calls().length, 5);
  });
});

test("C-37050fe0: an ended request takes no round", async () => {
  await withRig(undefined, async (rig) => {
    reply(rig, fenced(CLEAN));
    const r1 = view(await first(rig, "alice", D1, "k1"));
    const ended = await next(rig, "alice", r1.requestId, "k2");
    assert.equal(ended.status, 422);
    assert.equal(errorOf(ended).details?.["reason"], "request_ended");
    const other = await next(rig, "dave", r1.requestId, "k3");
    assert.equal(other.status, 404);
    assert.equal(errorOf(other).code, "NOT_FOUND");
    assert.equal(rig.fake.calls().length, 1);

    reply(rig, fenced(bad("1.0.1")), { headerDelayMs: 400 });
    const pending = first(rig, "alice", D1, "k4");
    await new Promise((resolve) => setTimeout(resolve, 100));
    reply(rig, fenced(CLEAN));
    const open = await rig.post("alice", `${URL_REQUESTS}/author_00000000-0000-7000-8000-000000000001/rounds`, {}, { "idempotency-key": "k5" });
    assert.equal(open.status, 422);
    assert.equal(errorOf(open).details?.["reason"], "round_running");
    await pending;
  });
});

test("C-eb829127: unusable replies save nothing and still count as a round", async () => {
  await withRig(undefined, async (rig) => {
    reply(rig, "not a flow: [");
    const r1 = view(await first(rig, "alice", D1, "k1"));
    assert.equal(r1.draft, null);
    assert.equal(r1.outcome, "errors");
    assert.deepEqual(r1.errors, [
      {
        layer: "L1",
        code: "L1_PARSE",
        node: null,
        path: "",
        message:
          "FORMAT_YAML_SYNTAX: Flow sequence in block collection must be sufficiently indented and end with a ] at line 1, column 14: (line 1, column 14)",
      },
    ]);
    reply(rig, fenced(OTHER));
    const r2 = view(await next(rig, "alice", r1.requestId, "k2"));
    assert.equal(r2.draft, null);
    assert.equal(r2.outcome, "errors");
    assert.deepEqual(
      r2.errors.map((e) => e.code),
      ["L1_CONST"],
    );
    reply(rig, "");
    const r3 = view(await next(rig, "alice", r1.requestId, "k3"));
    assert.equal(r3.draft, null);
    assert.deepEqual(r3.errors, [{ layer: "L1", code: "L1_TYPE", node: null, path: "", message: "must be object" }]);
    const stored = await rows<{ version_hash: string | null }>(rig, "SELECT version_hash FROM ursitoare.author_round");
    assert.equal(stored.length, 3);
    assert.ok(stored.every((x) => x.version_hash === null));
  });
});

test("C-14c35e57: a reply equal to an existing version is not marked as the author's", async () => {
  await withRig(undefined, async (rig) => {
    reply(rig, fenced(HUMAN));
    const r1 = view(await first(rig, "alice", D1, "k1"));
    assert.equal(r1.draft?.created, false);
    assert.equal(r1.draft?.requestedBy, null);
    assert.equal(r1.draft?.state, "validated");
    assert.equal((await rows(rig, "SELECT 1 FROM ursitoare.flow_version WHERE flow_id = $1", [FLOW])).length, 1);

    await withTenantTx(rig.db.ownerPool, rig.a, (tx) =>
      tx.query("UPDATE ursitoare.flow_version SET state = 'published' WHERE flow_id = $1", [FLOW]),
    );
    const snap = (): Promise<object[]> =>
      rows(
        rig,
        "SELECT state, validation::text AS validation, validated_at::text AS validated_at FROM ursitoare.flow_version WHERE flow_id = $1",
        [FLOW],
      );
    const before = await snap();
    reply(rig, fenced(HUMAN));
    const r2 = view(await first(rig, "alice", D1, "k2"));
    assert.equal(r2.draft?.created, false);
    assert.equal(r2.draft?.state, "published");
    assert.deepEqual(await snap(), before);
  });
});

test("C-749de17a: a denial and a provider error end the loop without provider text", async () => {
  await withRig(undefined, async (rig) => {
    await rig.deploy(`forbid (principal, action == Action::"invoke_llm", resource);`);
    const denied = view(await first(rig, "alice", D1, "k1"));
    assert.equal(denied.outcome, "denied");
    assert.equal(denied.state, "ended");
    assert.equal(denied.errorCode, "LLM_DENIED");
    assert.notEqual(denied.decisionId, null);
    assert.equal(denied.draft, null);
    assert.equal(rig.fake.calls().length, 0);
    assert.equal(errorOf(await next(rig, "alice", denied.requestId, "k2")).details?.["reason"], "request_ended");

    await rig.deploy();
    reply(rig, "SECRET-7f3a", { status: 500 });
    const failed = view(await first(rig, "alice", D1, "k3"));
    assert.equal(failed.outcome, "provider_error");
    assert.equal(failed.state, "ended");
    assert.equal(failed.errorCode, "LLM_PROVIDER_ERROR");
    assert.equal(errorOf(await next(rig, "alice", failed.requestId, "k4")).details?.["reason"], "request_ended");
    const text = JSON.stringify([
      denied,
      failed,
      await rows(rig, "SELECT * FROM ursitoare.author_round"),
      await rows(rig, "SELECT payload FROM ursitoare.audit_event"),
    ]);
    assert.equal(text.includes("SECRET-7f3a"), false);
  });
});

test("C-feb24a8f: the same alias grant governs the author call and an llm node", async () => {
  await withRig(undefined, async (rig) => {
    const rt = await createPolicyRuntime({
      pool: rig.db.appPool,
      srcDir: defaultSrcDir(),
      clock: { now: () => new Date("2026-12-04T10:00:00.000Z") },
      ids: sequentialIds(5000),
      logger: createLogger({ level: "silent", destination: { write(): void {} } }),
      extraSources: aliasGrantSources(),
    });
    const principal = {
      tenantId: rig.a.tenantId,
      userId: rig.users.alice,
      kind: "human" as const,
      roles: ["author"],
      teams: ["finance"],
    };
    const nodeCheck = async (): Promise<unknown[]> => {
      const d = await rt.engine.check(
        invokeLlmRequest({
          ctx: rig.a,
          principal,
          flow: { id: FLOW, ownerTeam: "finance" },
          nodeId: "extract",
          nodeKind: "llm.extract",
          providerId: "claude",
          region: "eu",
          modelAlias: "haiku-fast",
          modelProfile: null,
          taint: [],
          egress: null,
        }),
      );
      return [d.decision, d.reasons];
    };
    const authorDecision = async (): Promise<unknown[]> => {
      const r = await rows<{ decision: string; reasons: string[] }>(
        rig,
        "SELECT decision, reasons FROM ursitoare.policy_decision WHERE action = 'invoke_llm' AND principal LIKE '%' || $1 || '%' ORDER BY decided_at DESC, decision_id DESC LIMIT 1",
        [rig.users.alice],
      );
      return [r[0]?.decision, r[0]?.reasons];
    };
    reply(rig, fenced(CLEAN));
    view(await first(rig, "alice", D1, "k1"));
    const allowed = await authorDecision();
    assert.equal(allowed[0], "allow");
    assert.equal((allowed[1] as string[]).length, 1);
    await rt.reload(rig.a.tenantId);
    assert.deepEqual(await nodeCheck(), allowed);

    const grantId = (allowed[1] as string[])[0] as string;
    await withTenantTx(rig.db.appPool, rig.a, (tx) =>
      revokeAliasGrantTx(tx, rig.a, grantId, { kind: "user", id: rig.users.carol }, { clock: systemClock }),
    );
    await rig.deploy();
    await rt.reload(rig.a.tenantId);
    await first(rig, "alice", D1, "k2");
    assert.deepEqual(await authorDecision(), ["deny", []]);
    assert.deepEqual(await nodeCheck(), ["deny", []]);
  });
});

test("C-9632cbf1: a replay answers from the rows and a crashed round is closed", async () => {
  await withRig(undefined, async (rig) => {
    reply(rig, fenced(CLEAN));
    const r1 = await first(rig, "alice", D1, "k1");
    const stored = view(r1);
    const replay = await first(rig, "alice", D1, "k1");
    assert.equal(replay.status, 201);
    assert.equal(replay.headers["idempotent-replayed"], "true");
    assert.deepEqual(replay.body, stored);
    assert.equal(rig.fake.calls().length, 1);

    await withTenantTx(rig.db.ownerPool, rig.a, (tx) =>
      tx.query("UPDATE ursitoare.flow_version SET state = 'published' WHERE flow_id = $1 AND version_no = 2", [FLOW]),
    );
    const after = (await first(rig, "alice", D1, "k1")).body as AuthorRoundView;
    assert.equal(after.draft?.state, "published");
    assert.deepEqual({ ...after, draft: null }, { ...stored, draft: null });

    reply(rig, fenced(bad("1.0.1")), { headerDelayMs: 400 });
    const slow = first(rig, "alice", D1 + " again", "k2");
    await new Promise((resolve) => setTimeout(resolve, 100));
    const busy = await first(rig, "alice", D1 + " again", "k2");
    assert.equal(busy.status, 409);
    assert.equal(errorOf(busy).code, "IDEMPOTENCY_IN_PROGRESS");
    await slow;

    assert.equal(errorOf(await first(rig, "alice", "another description", "k1")).code, "IDEMPOTENCY_KEY_REUSED");
  });
});

test("C-9632cbf1: a round past the lease is closed abandoned by a replay", async () => {
  await withRig(undefined, async (rig) => {
    reply(rig, fenced(CLEAN), { headerDelayMs: 600 });
    const lost = first(rig, "alice", D1, "k1");
    await new Promise((resolve) => setTimeout(resolve, 100));
    rig.advance(LEASE_PLUS_MS);
    const replay = await first(rig, "alice", D1, "k1");
    const v = view(replay);
    assert.equal(v.outcome, "abandoned");
    assert.equal(v.draft, null);
    const req = await rows<{ round_count: number }>(rig, "SELECT round_count FROM ursitoare.author_request");
    assert.equal(req[0]?.round_count, 1);
    await lost;
  });
});

test("C-417455d1: a late finish writes nothing and a fifth abandoned round exhausts the request", async () => {
  await withRig(undefined, async (rig) => {
    reply(rig, fenced(CLEAN), { headerDelayMs: 600 });
    const lost = first(rig, "alice", D1, "k1");
    await new Promise((resolve) => setTimeout(resolve, 100));
    rig.advance(LEASE_PLUS_MS);
    const closed = view(await first(rig, "alice", D1, "k1"));
    assert.equal(closed.outcome, "abandoned");
    await lost;
    const stored = await withTenantTx(rig.db.ownerPool, rig.a, (tx) => getAuthorRound(tx, rig.a, closed.requestId, 1));
    assert.equal(stored?.state, "done");
    assert.equal(stored?.outcome, "abandoned");
    await assert.rejects(
      withTenantTx(rig.db.ownerPool, rig.a, (tx) =>
        finishRoundTx(
          tx,
          rig.a,
          {
            requestId: closed.requestId,
            roundNo: 1,
            outcome: "clean",
            findings: {},
            providerId: null,
            snapshotResolved: null,
            callId: null,
            requestDigest: null,
            inputTokens: null,
            outputTokens: null,
            costMicros: null,
            currency: null,
            decisionId: null,
            errorCode: null,
          },
          { kind: "user", id: rig.users.alice },
          { clock: { now: () => new Date() } },
          null,
        ),
      ),
      { code: "AUTHOR_NOT_RUNNING" },
    );
    assert.equal(await eventCount(rig, "author.round_completed"), 0);
    assert.equal((await rows(rig, "SELECT 1 FROM ursitoare.flow_version WHERE requested_by IS NOT NULL")).length, 0);

    for (let n = 2; n <= 5; n += 1) {
      reply(rig, fenced(bad(`1.0.${n}`)), { headerDelayMs: 600 });
      const pending = next(rig, "alice", closed.requestId, `kr${n}`);
      await new Promise((resolve) => setTimeout(resolve, 100));
      rig.advance(LEASE_PLUS_MS);
      await next(rig, "alice", closed.requestId, `kr${n}`);
      await pending;
    }
    const req = await rows<{ state: string; end_reason: string | null }>(
      rig,
      "SELECT state, end_reason FROM ursitoare.author_request",
    );
    assert.deepEqual(req, [{ state: "exhausted", end_reason: "cap" }]);
    const sixth = await next(rig, "alice", closed.requestId, "k6");
    assert.equal(errorOf(sixth).details?.["reason"], "rounds_exhausted");
  });
});

test("C-3682b18e: refusals write no row", async () => {
  const none = async (rig: AuthorRig): Promise<void> => {
    assert.equal(await count(rig, "author_request"), 0);
    assert.equal(await count(rig, "author_round"), 0);
    assert.equal(rig.fake.calls().length, 0);
  };
  await withRig({ authorAlias: null }, async (rig) => {
    const res = await first(rig, "alice", D1, "k1");
    assert.equal(res.status, 422);
    assert.equal(errorOf(res).code, "OPERATION_REFUSED");
    assert.equal(errorOf(res).details?.["reason"], "author_alias_unconfigured");
    assert.equal(errorOf(res).details?.["alias"], "haiku-fast");
    await none(rig);
  });
  await withRig(undefined, async (rig) => {
    const missing = await rig.post("alice", URL_REQUESTS, { flowId: "no-such-flow", description: D1 }, { "idempotency-key": "k2" });
    assert.equal(missing.status, 404);
    assert.equal(errorOf(missing).code, "NOT_FOUND");
    let n = 0;
    for (const description of ["", "x".repeat(8001), "a\u0000b", "   "]) {
      n += 1;
      const bad400 = await first(rig, "alice", description, `kd${n}`);
      assert.equal(bad400.status, 400);
      assert.equal(errorOf(bad400).code, "VALIDATION_FAILED");
    }
    const extra = await rig.post("alice", URL_REQUESTS, { flowId: FLOW, description: D1, extra: 1 }, { "idempotency-key": "k3" });
    assert.equal(extra.status, 400);
    assert.equal(errorOf(extra).code, "VALIDATION_FAILED");
    await none(rig);
  });
  await withRig({ llm: false }, async (rig) => {
    const res = await first(rig, "alice", D1, "k4");
    assert.equal(res.status, 503);
    assert.equal(errorOf(res).code, "EGRESS_UNAVAILABLE");
    await none(rig);
  });
});

test("C-a4d247f0: the lint reads the deployed grants", async () => {
  await withRig(undefined, async (rig) => {
    const noGrant = async (key: string): Promise<string[]> => {
      reply(rig, fenced(PAY));
      const v = view(await first(rig, "alice", D1, key));
      return v.lint.filter((f) => f.code === "LINT_NO_GRANT").map((f) => f.path);
    };
    assert.deepEqual(await noGrant("k1"), ["/nodes/fetch/uses", "/nodes/pay/uses"]);
    const created = await rig.post("carol", "/api/v1/grants", {
      subject: { kind: "role", id: "author" },
      tool: "erp.create_payment@1",
    });
    assert.equal(created.status, 201);
    assert.deepEqual(await noGrant("k2"), ["/nodes/fetch/uses", "/nodes/pay/uses"]);
    await rig.deploy();
    assert.deepEqual(await noGrant("k3"), ["/nodes/fetch/uses"]);
    const id = (created.body as { id: string }).id;
    const revoked = await rig.post("carol", `/api/v1/grants/${id}/revoke`, {});
    assert.equal(revoked.status, 200);
    assert.deepEqual(await noGrant("k4"), ["/nodes/fetch/uses"]);
  });
});

test("C-eeff9479: the lint denies llm nodes the policy forbids by region", async () => {
  await withRig(undefined, async (rig) => {
    await rig.deploy(`forbid (principal, action == Action::"invoke_llm", resource) when { context.region == "eu" && context.args has "model_profile" };`);
    const text = [
      'ursitoare: "0.1"',
      `flow: ${FLOW}`,
      "version: 1.0.7",
      "inputs: { type: object, properties: { note: { type: string } }, required: [note] }",
      "start: a",
      "nodes:",
      '  a: { kind: llm.extract, input: { text: "${{ inputs.note }}" }, instructions: One., output_schema: { type: object, properties: { x: { type: string } }, required: [x] }, next: b }',
      '  b: { kind: llm.extract, input: { text: "${{ inputs.note }}" }, instructions: Two., output_schema: { type: object, properties: { y: { type: string } }, required: [y] }, next: done }',
      "  done: { kind: end, status: completed }",
      "",
    ].join("\n");
    reply(rig, fenced(text));
    const v = view(await first(rig, "alice", D1, "k1"));
    const denied = v.lint.filter((f) => f.code === "LINT_LLM_DENIED");
    assert.deepEqual(
      denied.map((f) => [f.path, f.message]),
      [
        ["/nodes/a", 'model alias "haiku-fast" is not granted to you; the node could not call a model'],
        ["/nodes/b", 'model alias "haiku-fast" is not granted to you; the node could not call a model'],
      ],
    );
    assert.equal(v.outcome, "errors");
  });
});

test("C-1983c8c8: nothing is activated", async () => {
  await withRig(undefined, async (rig) => {
    reply(rig, fenced(bad("1.0.1")));
    const r1 = view(await first(rig, "alice", D1, "k1"));
    reply(rig, fenced(CLEAN));
    view(await next(rig, "alice", r1.requestId, "k2"));
    const states = await rows<{ state: string }>(
      rig,
      "SELECT state FROM ursitoare.flow_version WHERE requested_by IS NOT NULL",
    );
    assert.equal(states.length, 2);
    assert.ok(states.every((s) => s.state === "draft" || s.state === "validated"));
    const actions = await rows<{ action: string }>(rig, "SELECT DISTINCT action FROM ursitoare.policy_decision");
    assert.equal(actions.some((a) => a.action === "activate_flow"), false);
    const { readdirSync, readFileSync } = await import("node:fs");
    const files = [
      ...readdirSync("src/assist").filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts")).map((f) => `src/assist/${f}`),
      ...readdirSync("src/api").filter((f) => /^author-.*\.ts$/.test(f) && !f.includes(".test.")).map((f) => `src/api/${f}`),
    ];
    assert.ok(files.includes("src/api/author-routes.ts"));
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      assert.equal(source.includes("activate_flow"), false, file);
      assert.equal(/from "\.\.?\/(publish|tasks|grants)\//.test(source), false, file);
    }
  });
});
