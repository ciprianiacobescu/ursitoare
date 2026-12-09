import { createHash } from "node:crypto";

import { joinTaint, relabelExtract } from "../../authoring/index.ts";
import type { Taint } from "../../authoring/index.ts";
import type { Clock } from "../../core/index.ts";
import { InterpreterError } from "../../interpreter/index.ts";
import type { LlmCall, LlmOutcome, LlmPort } from "../../interpreter/index.ts";
import { collectEvents, JournalError, LlmError, prepareCall, sendCall } from "../../llm/index.ts";
import type {
  BeginResult,
  CallRecord,
  LlmCallDeps,
  LlmJournal,
  LlmRequest,
  PreparedCall,
} from "../../llm/index.ts";
import type { PrincipalEntity } from "../../pdp/index.ts";
import { RunDataError } from "../../runs/index.ts";
import type { PayloadValue, RunStore, TenantContext } from "../../runs/index.ts";

export interface LlmPortDeps {
  store: RunStore;
  journal: LlmJournal;
  call: LlmCallDeps;
  principals: (ctx: TenantContext, userId: string) => Promise<PrincipalEntity | null>;
  clock: Clock;
}

const DETAIL_PATTERN = /^[A-Za-z0-9_]{1,32}$/;
const ERROR_CODE_PATTERN = /^[A-Z][A-Z0-9_]{0,63}$/;

function failed(node: string | null, details: Record<string, string>): InterpreterError {
  return new InterpreterError("INTERPRETER_LLM_FAILED", "llm call failed", node, details);
}

function errorCodeOf(error: unknown): string {
  if (error instanceof LlmError || error instanceof JournalError || error instanceof RunDataError) {
    return ERROR_CODE_PATTERN.test(error.code) ? error.code : "PORT_FAILED";
  }
  return "PORT_FAILED";
}

function toInterpreterError(error: unknown, node: string | null): InterpreterError {
  if (error instanceof InterpreterError) return error;
  if (error instanceof LlmError && error.code === "LLM_DENIED") {
    const decisionId = error.details["decisionId"];
    return new InterpreterError("INTERPRETER_LLM_DENIED", "llm call is not permitted", node, {
      reason: "policy",
      decisionId: decisionId ?? "",
    });
  }
  if (error instanceof LlmError || error instanceof JournalError) {
    const details: Record<string, string> = { reason: error.code.toLowerCase() };
    for (const key of ["status", "stage", "field"] as const) {
      const value = error.details[key];
      if (value !== undefined && DETAIL_PATTERN.test(value)) details[key] = value;
    }
    const cause = error instanceof LlmError ? error.details["reason"] : undefined;
    if (cause !== undefined && DETAIL_PATTERN.test(cause)) details["cause"] = cause;
    return failed(node, details);
  }
  if (error instanceof RunDataError) return failed(node, { reason: "payload_store" });
  return failed(node, { reason: "port_failed" });
}

function outcomeOf(
  record: CallRecord,
  decisionId: string | null,
  reused: boolean,
  node: string | null,
): LlmOutcome {
  if (record.responseRef === null) throw failed(node, { reason: "response_missing" });
  const usage =
    record.inputTokens !== null && record.outputTokens !== null
      ? { inputTokens: record.inputTokens, outputTokens: record.outputTokens }
      : null;
  return {
    responseRef: record.responseRef,
    usage,
    snapshotReported: record.snapshotReported,
    costMicros: record.costMicros,
    currency: record.currency,
    callId: record.callId,
    decisionId,
    reused,
  };
}

function requestOf(call: LlmCall, pin: NonNullable<LlmCall["pin"]>): LlmRequest {
  const request: LlmRequest = {
    model: pin.model,
    system: call.system,
    messages: call.messages,
    maxTokens: call.maxTokens,
    jsonSchema: call.jsonSchema,
  };
  if (call.temperature !== undefined) request.temperature = call.temperature;
  return request;
}

function outputLabels(call: LlmCall): readonly string[] {
  const taint = call.taint as Taint;
  return call.kind === "llm.extract"
    ? relabelExtract(taint)
    : joinTaint(taint, ["extracted"]);
}

export function createLlmPort(deps: LlmPortDeps): LlmPort {
  async function call(input: LlmCall): Promise<LlmOutcome> {
    let principal: PrincipalEntity | null;
    try {
      principal = await deps.principals(input.tenant, input.principal.userId);
    } catch {
      throw new InterpreterError("INTERPRETER_LLM_FAILED", "llm call failed", input.nodeId, {
        reason: "principal_lookup",
      });
    }
    if (principal === null) {
      throw new InterpreterError(
        "INTERPRETER_LLM_DENIED",
        "llm call is not permitted",
        input.nodeId,
        { reason: "principal_unknown" },
      );
    }
    const pin = input.pin;
    if (pin === null) {
      throw new InterpreterError("INTERPRETER_NO_LLM", "no llm pin is available", input.nodeId, {
        reason: "pin_missing",
      });
    }

    const request = requestOf(input, pin);
    const state: { open: { callId: string; decisionId: string | null } | null } = { open: null };
    try {
      const prepared: PreparedCall = await prepareCall(deps.call, {
        ctx: input.tenant,
        principal,
        flow: { id: input.flowId, ownerTeam: input.ownerTeam },
        nodeId: input.nodeId,
        nodeKind: input.kind,
        providerId: pin.providerId,
        modelAlias: pin.modelAlias,
        modelProfile: pin.ref,
        taint: input.taint,
        runId: input.runId,
        request,
      });
      return await journaled(input, pin, request, prepared, (callId) => {
        state.open = { callId, decisionId: prepared.decisionId };
      }, () => {
        state.open = null;
      });
    } catch (error) {
      const mapped = toInterpreterError(error, input.nodeId);
      if (state.open !== null) {
        const { callId, decisionId } = state.open;
        try {
          await deps.journal.fail(input.tenant, {
            callId,
            errorCode: errorCodeOf(error),
            decisionId,
            at: deps.clock.now(),
          });
        } catch {
          // the cause is the better error
        }
      }
      throw mapped;
    }
  }

  async function journaled(
    input: LlmCall,
    pin: NonNullable<LlmCall["pin"]>,
    request: LlmRequest,
    prepared: PreparedCall,
    onBegan: (callId: string) => void,
    onDone: () => void,
  ): Promise<LlmOutcome> {
    const requestRef = await deps.store.putPayload(input.tenant, request as unknown as PayloadValue);
    const began: BeginResult = await deps.journal.begin(input.tenant, {
      runId: input.runId,
      key: {
        lineageId: input.lineageId,
        nodeId: input.nodeId,
        effectSeq: 0,
        turn: 0,
        attempt: input.schemaAttempt,
        generation: input.stepAttempt - 1,
      },
      requestDigest: prepared.bodyDigest,
      requestRef,
      modelAlias: pin.modelAlias,
      providerId: pin.providerId,
      snapshotResolved: pin.snapshot,
      taint: outputLabels(input),
      onMismatch: pin.onJournalMismatch,
      at: deps.clock.now(),
    });
    if (began.action === "reuse") return outcomeOf(began.record, prepared.decisionId, true, input.nodeId);
    onBegan(began.callId);

    const sent = await sendCall(deps.call, prepared, {
      callId: began.callId,
      attempt: input.schemaAttempt,
    });
    const result = await collectEvents(sent.events);
    const responseRef = await deps.store.putPayload(input.tenant, {
      text: result.text,
      usage: result.usage,
      snapshotReported: result.snapshotReported,
    });
    const responseDigest = createHash("sha256").update(result.text, "utf8").digest("hex");
    const record = await deps.journal.complete(input.tenant, {
      callId: began.callId,
      requestDigest: prepared.bodyDigest,
      responseRef,
      responseDigest,
      snapshotReported: result.snapshotReported,
      usage: {
        inputTokens: result.usage?.inputTokens ?? null,
        outputTokens: result.usage?.outputTokens ?? null,
      },
      price: pin.price,
      decisionId: prepared.decisionId,
      at: deps.clock.now(),
    });
    onDone();
    return outcomeOf(record, prepared.decisionId, false, input.nodeId);
  }

  async function text(tenant: TenantContext, outcome: LlmOutcome): Promise<string> {
    let payload;
    try {
      payload = await deps.store.getPayload(tenant, outcome.responseRef);
    } catch (error) {
      throw toInterpreterError(error, null);
    }
    if (
      payload === null ||
      typeof payload.data !== "object" ||
      payload.data === null ||
      !("text" in payload.data) ||
      typeof payload.data.text !== "string"
    ) {
      throw failed(null, { reason: "response_missing" });
    }
    return payload.data.text;
  }

  return { call, text };
}
