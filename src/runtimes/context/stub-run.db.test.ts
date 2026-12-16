import assert from "node:assert/strict";
import { test } from "node:test";

import type { JsonValue } from "../../authoring/index.ts";
import { fixedClock, sequentialIds } from "../../core/index.ts";
import {
  executeRun,
  InterpreterError,
  memoryWorkflowOps,
  NO_EFFECT_GATE,
  startRun,
} from "../../interpreter/index.ts";
import type { InterpreterDeps } from "../../interpreter/index.ts";
import { createRunStore } from "../../runs/index.ts";
import { loadTestCatalogue } from "../../../test/support/catalogue/loader.ts";
import {
  CTX_ONE,
  TEXT_7500,
  TEXT_9000,
  URI_LIMITS,
  ctxVersion,
  startContextRig,
} from "../../../test/support/context-assembly/rig.ts";
import type { ContextRig } from "../../../test/support/context-assembly/rig.ts";
import { startPortRig } from "../../../test/support/llm-port/rig.ts";
import { PIN, PINS } from "../../../test/support/llm-runtime/fixtures.ts";
import { renderContextBlock } from "./assemble.ts";

const INSTRUCTIONS = "State the approved limit that applies to this request.";
const APPROVED_SUFFIX =
  "Use only the text in the user message and the approved facts above. Reply with one JSON object that matches the output schema and nothing else.";

function systemWith(version: number, text: string): string {
  const block = renderContextBlock([{ uri: URI_LIMITS, version, text }]);
  return `${INSTRUCTIONS}\n\n${block}\n\n${APPROVED_SUFFIX}`;
}

test("C-b50a6dec a stub run sends the approved fact to the provider and a changed fact is a journal mismatch", async () => {
  const portRig = await startPortRig({
    fake: {
      fallback: {
        json: { limit: "7500" },
        usage: { input: 11, output: 18 },
        model: "haiku-2026-12-01-b",
      },
    },
  });
  let rig: ContextRig | undefined;
  try {
    rig = await startContextRig({ db: portRig.db, ctx: portRig.ctx });
    const store = createRunStore(portRig.db.appPool);
    const deps: InterpreterDeps = {
      store,
      durable: null,
      loadVersion: async () => ctxVersion(CTX_ONE),
      catalogueFor: async () => loadTestCatalogue(),
      invokerFor: async () => {
        throw new Error("no invoker");
      },
      effects: NO_EFFECT_GATE,
      clock: fixedClock("2026-12-10T09:00:00Z"),
      ids: sequentialIds(500),
      pinsFor: async () => PINS as unknown as JsonValue,
      llmFor: async () => portRig.port,
      context: rig.port,
    };

    await startRun(deps, portRig.ctx, {
      flowId: "ctx-one",
      hash: ctxVersion(CTX_ONE).hash,
      mode: "stub",
      input: { text: "Invoice inv-1" },
      mocks: null,
      principal: { userId: "u_alice", kind: "human" },
      actorChain: ["u_alice"],
      runId: "r_ctx_1",
    });
    const run = await executeRun(memoryWorkflowOps("r_ctx_1"), deps, portRig.ctx, "r_ctx_1");
    assert.equal(run.state, "completed");
    assert.ok(run.outputRef !== null, "the completed run has an output payload");
    const output = await store.getPayload(portRig.ctx, run.outputRef);
    assert.ok(output !== null, "the output payload is stored");
    assert.deepEqual(output.data, { limit: "7500" });

    const fakeCalls = portRig.fake.calls();
    assert.equal(fakeCalls.length, 1, "the fake saw one call");
    const system = fakeCalls[0]?.system ?? "";
    assert.ok(
      system.includes(
        `[${URI_LIMITS}@1]\nAP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.`,
      ),
      "the system text holds the approved fact",
    );
    assert.ok(
      system.includes("Use only the text in the user message and the approved facts above."),
      "the system text holds the changed extract suffix",
    );
    assert.ok(
      !system.includes("Use only the text in the user message. "),
      "the system text does not hold the plain extract suffix",
    );

    const decisions = await rig.decisions("r_ctx_1");
    const readRows = decisions.filter((row) => row.action === "read_context");
    const invokeRows = decisions.filter((row) => row.action === "invoke_llm");
    assert.equal(readRows.length, 1, "one read_context decision row exists");
    assert.equal(readRows[0]?.decision, "allow");
    assert.equal(invokeRows.length, 1, "one invoke_llm decision row exists");
    assert.equal(invokeRows[0]?.decision, "allow");
    assert.equal(decisions.length, 2, "only those two decision rows exist");
    assert.equal((await rig.events("r_ctx_1")).length, 1, "one context.assembled event exists");

    const SYS_V1 = systemWith(1, TEXT_7500);
    const SYS_V2 = systemWith(2, TEXT_9000);

    await portRig.runOf("r_9");
    const first9 = await portRig.port.call(
      portRig.callOf({ runId: "r_9", lineageId: "r_9", system: SYS_V1 }),
    );
    assert.equal(first9.reused, false);
    await assert.rejects(
      portRig.port.call(
        portRig.callOf({ runId: "r_9", lineageId: "r_9", system: SYS_V2 }),
      ),
      (error: unknown) => {
        assert.ok(error instanceof InterpreterError, "the call rejects with an InterpreterError");
        assert.equal(error.code, "INTERPRETER_LLM_FAILED");
        assert.equal(error.node, "extract");
        assert.deepEqual(error.details, { reason: "journal_mismatch" });
        return true;
      },
    );

    await portRig.runOf("r_10");
    const livePin = { ...PIN, onJournalMismatch: "live" as const };
    const first10 = await portRig.port.call(
      portRig.callOf({
        runId: "r_10",
        lineageId: "r_10",
        pin: livePin,
        system: SYS_V1,
      }),
    );
    assert.equal(first10.reused, false);
    const second10 = await portRig.port.call(
      portRig.callOf({
        runId: "r_10",
        lineageId: "r_10",
        pin: livePin,
        system: SYS_V2,
      }),
    );
    assert.equal(second10.reused, false, "the changed fact is sent again under live");
  } finally {
    await rig?.close();
    await portRig.close();
  }
});
