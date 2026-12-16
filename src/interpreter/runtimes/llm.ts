import { effectiveProfileRef, stableStringify } from "../../authoring/index.ts";
import type { FlowNode, JsonSchema, JsonValue } from "../../authoring/index.ts";
import { payloadDigest } from "../../runs/index.ts";
import type { StepLlm } from "../../runs/index.ts";
import { InterpreterError } from "../errors.ts";
import { checkSchema } from "../schema.ts";
import { contextBlockOf } from "./context.ts";
import type {
  LlmCall,
  LlmMessage,
  LlmOutcome,
  LlmPin,
  NodeOutcome,
  NodeRuntime,
  NodeServices,
  StepContext,
} from "../types.ts";

export const LLM_LIMITS: Readonly<{
  defaultMaxTokens: number;
  maxRetries: number;
  maxBudgetCalls: number;
}> = Object.freeze({ defaultMaxTokens: 1024, maxRetries: 5, maxBudgetCalls: 10 });

type LlmKind = "llm.extract" | "llm.generate" | "llm.decide";

const GENERATE_SUFFIX = "Reply with one JSON object that matches the output schema and nothing else.";

function suffixOf(node: FlowNode, withFacts: boolean): string {
  if (node.kind === "llm.extract") {
    const only = withFacts
      ? "Use only the text in the user message and the approved facts above."
      : "Use only the text in the user message.";
    return `${only} ${GENERATE_SUFFIX}`;
  }
  if (node.kind === "llm.decide") {
    return `Choose exactly one outcome from: ${node.outcomes.join(", ")}. Reply with one JSON object {"outcome": <one of them>, "rationale": <one short sentence>} and nothing else.`;
  }
  return GENERATE_SUFFIX;
}

export function llmOutputSchema(node: FlowNode): JsonSchema | null {
  if (node.kind === "llm.extract" || node.kind === "llm.generate") return node.output_schema;
  if (node.kind === "llm.decide") {
    return {
      type: "object",
      properties: { outcome: { enum: node.outcomes }, rationale: { type: "string" } },
      required: ["outcome", "rationale"],
      additionalProperties: false,
    };
  }
  return null;
}

function safePath(path: string): string {
  if (path.length > 256 || path.includes("\u0000") || !path.isWellFormed()) return "/";
  return path;
}

function stripFence(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length < 6 || !trimmed.startsWith("```") || !trimmed.endsWith("```")) return text;
  const newline = trimmed.indexOf("\n");
  if (newline === -1) return "";
  return trimmed.slice(newline + 1, trimmed.length - 3).trim();
}

function mapPortError(error: unknown, nodeId: string): InterpreterError {
  if (error instanceof InterpreterError) return error;
  return new InterpreterError("INTERPRETER_LLM_FAILED", "llm call failed", nodeId, {
    reason: "port_failed",
  });
}

function budgetError(nodeId: string, details: Record<string, string>): InterpreterError {
  return new InterpreterError(
    "INTERPRETER_LLM_BUDGET",
    `llm node "${nodeId}" reached its budget`,
    nodeId,
    details,
  );
}

async function runLlm(
  node: FlowNode,
  ctx: StepContext,
  services: NodeServices,
): Promise<NodeOutcome> {
  if (services.hooks !== undefined) {
    throw new InterpreterError("INTERPRETER_LLM_FAILED", "llm call failed", ctx.nodeId, {
      reason: "hooks_unsupported",
    });
  }
  if (node.kind !== "llm.extract" && node.kind !== "llm.generate" && node.kind !== "llm.decide") {
    throw new Error(`llm runtime received kind ${node.kind}`);
  }
  const kind: LlmKind = node.kind;
  const nodeId = ctx.nodeId;
  const port = services.llm;
  if (port === undefined) {
    throw new InterpreterError("INTERPRETER_NO_LLM", `no llm port is available for "${nodeId}"`, nodeId, {
      reason: "port_missing",
    });
  }

  const mock = ctx.mode === "mock";
  let pin: LlmPin | null = null;
  if (!mock) {
    const ref = effectiveProfileRef(node);
    pin = services.pin?.(ref.key) ?? null;
    if (pin === null) {
      throw new InterpreterError(
        "INTERPRETER_NO_LLM",
        `no pinned profile for llm node "${nodeId}"`,
        nodeId,
        { reason: "pin_missing", ref: ref.key },
      );
    }
  }

  const schema = llmOutputSchema(node) as JsonSchema;
  const input = services.resolve(node.input);
  const contextBlock = await contextBlockOf(node, ctx, services);
  const retries = pin === null ? 0 : Math.min(pin.schemaRetries, LLM_LIMITS.maxRetries);
  const maxCalls = node.budget?.max_calls;
  const maxCost = node.budget?.max_cost_micros;

  const messages: LlmMessage[] = [{ role: "user", content: stableStringify(input) }];
  const suffix = suffixOf(node, contextBlock !== "");
  const system =
    contextBlock === ""
      ? `${node.instructions}\n\n${suffix}`
      : `${node.instructions}\n\n${contextBlock}\n\n${suffix}`;
  const maxTokens = pin?.params.max_tokens ?? LLM_LIMITS.defaultMaxTokens;
  const temperature = pin?.params.temperature;

  let calls = 0;
  let cost = 0;
  let costKnown = false;
  let reported: string | null = null;
  let last = { path: "/", keyword: "parse" };

  for (let attempt = 1; attempt <= 1 + retries; attempt += 1) {
    if (maxCalls !== undefined && calls >= maxCalls) {
      throw budgetError(nodeId, { limit: "max_calls" });
    }
    if (maxCost !== undefined && cost >= maxCost) {
      throw budgetError(nodeId, { limit: "max_cost_micros", reason: "reached" });
    }
    const call: LlmCall = {
      tenant: ctx.tenant,
      runId: ctx.runId,
      lineageId: ctx.lineageId,
      flowId: ctx.flowId,
      ownerTeam: services.ownerTeam ?? "",
      nodeId,
      kind,
      mode: ctx.mode,
      principal: ctx.principal,
      stepAttempt: ctx.attempt,
      schemaAttempt: attempt,
      pin,
      system,
      messages: [...messages],
      maxTokens,
      ...(temperature === undefined ? {} : { temperature }),
      jsonSchema: schema,
      taint: services.inputTaint?.() ?? ["untrusted"],
    };

    let outcome: LlmOutcome;
    try {
      outcome = (await services.ops.runStep(
        `${nodeId}:llm:${attempt}`,
        async () => (await port.call(call)) as unknown as JsonValue,
      )) as unknown as LlmOutcome;
    } catch (error) {
      throw mapPortError(error, nodeId);
    }
    calls += 1;
    if (outcome.decisionId !== null) services.decided?.(outcome.decisionId);
    if (outcome.costMicros !== null) {
      cost += outcome.costMicros;
      costKnown = true;
    }
    if (outcome.snapshotReported !== null) reported = outcome.snapshotReported;
    if (maxCost !== undefined && cost > maxCost) {
      throw budgetError(nodeId, { limit: "max_cost_micros", reason: "exceeded" });
    }

    let text: string;
    try {
      text = await port.text(ctx.tenant, outcome);
    } catch (error) {
      throw mapPortError(error, nodeId);
    }

    let value: JsonValue | undefined;
    try {
      value = JSON.parse(stripFence(text)) as JsonValue;
    } catch {
      last = { path: "/", keyword: "parse" };
    }
    if (value !== undefined) {
      const checked = checkSchema(schema, value);
      if (!checked.ok) {
        last = { path: safePath(checked.path), keyword: checked.keyword };
      } else {
        let storable = true;
        try {
          payloadDigest(value);
        } catch {
          storable = false;
        }
        if (storable) return answer(node, value, pin, reported, cost, costKnown);
        last = { path: "/", keyword: "payload" };
      }
    }

    messages.push(
      { role: "assistant", content: text },
      {
        role: "user",
        content: `That answer does not match the schema (${last.keyword} at ${last.path}). Reply with one corrected JSON object and nothing else.`,
      },
    );
  }

  throw new InterpreterError(
    "INTERPRETER_LLM_OUTPUT_INVALID",
    `llm output of "${nodeId}" does not match its schema`,
    nodeId,
    { attempts: String(calls), path: last.path, keyword: last.keyword },
  );
}

function answer(
  node: FlowNode,
  value: JsonValue,
  pin: LlmPin | null,
  reported: string | null,
  cost: number,
  costKnown: boolean,
): NodeOutcome {
  let outcome: string | null = null;
  let next: string | null = null;
  if (node.kind === "llm.decide") {
    outcome = (value as { outcome: string }).outcome;
    next = node.cases[outcome] ?? null;
  } else if (node.kind === "llm.extract" || node.kind === "llm.generate") {
    next = node.next ?? null;
  }
  const result: NodeOutcome = { output: value, outcome, next, end: null };
  if (pin !== null) {
    const llm: StepLlm = {
      modelAlias: pin.modelAlias,
      snapshotResolved: pin.snapshot,
      snapshotReported: reported,
      costMicros: costKnown ? cost : null,
      currency: costKnown ? pin.price.currency : null,
    };
    result.llm = llm;
  }
  return result;
}

export const llmExtractRuntime: NodeRuntime = { execute: runLlm };
export const llmGenerateRuntime: NodeRuntime = { execute: runLlm };
export const llmDecideRuntime: NodeRuntime = { execute: runLlm };
