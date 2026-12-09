import { effectiveProfileRef } from "../authoring/index.ts";
import type { Flow, NodeKind } from "../authoring/index.ts";
import type { NewRun, PayloadValue, RunRecord, TenantContext } from "../runs/index.ts";
import { InterpreterError } from "./errors.ts";
import { SUPPORTED_KINDS } from "./registry.ts";
import { checkSchema } from "./schema.ts";
import type { InterpreterDeps, LoadedVersion, StartRunRequest } from "./types.ts";
import { RUN_WORKFLOW } from "./workflow.ts";

const RUN_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

function unsupportedKinds(flow: Flow): NodeKind[] {
  const found = new Set<NodeKind>();
  for (const node of Object.values(flow.nodes)) {
    if (!SUPPORTED_KINDS.includes(node.kind)) {
      found.add(node.kind);
    }
  }
  return [...found].sort();
}

function missingBlocks(flow: Flow, deps: InterpreterDeps, ctx: TenantContext) {
  return deps.catalogueFor(ctx).then((catalogue) => {
    const found = new Set<string>();
    for (const node of Object.values(flow.nodes)) {
      if (node.kind === "block" && catalogue.block(node.uses) === undefined) {
        found.add(node.uses);
      }
    }
    return [...found].sort();
  });
}

type PinRef = Parameters<NonNullable<InterpreterDeps["pinsFor"]>>[2][number];

function llmProfileRefs(flow: Flow): PinRef[] {
  const refs: PinRef[] = [];
  for (const [nodeId, node] of Object.entries(flow.nodes)) {
    if (
      node.kind === "llm.extract" ||
      node.kind === "llm.generate" ||
      node.kind === "llm.decide"
    ) {
      const { field, text } = effectiveProfileRef(node);
      refs.push({ nodeId, field, text });
    }
  }
  return refs;
}

function stringDetail(error: unknown, key: string): string {
  const details = (error as { details?: unknown } | null)?.details;
  if (typeof details === "object" && details !== null) {
    const value = (details as Record<string, unknown>)[key];
    if (typeof value === "string") {
      return value;
    }
  }
  return "";
}

async function pinsForRun(
  deps: InterpreterDeps,
  ctx: TenantContext,
  version: LoadedVersion,
  req: StartRunRequest,
): Promise<PayloadValue | undefined> {
  if (req.mode === "mock") {
    return undefined;
  }
  const refs = llmProfileRefs(version.flow);
  if (refs.length === 0) {
    return undefined;
  }
  if (deps.pinsFor === undefined) {
    throw new InterpreterError(
      "INTERPRETER_VERSION_NOT_RUNNABLE",
      `flow "${req.flowId}" uses LLM nodes but their pins are unavailable`,
      null,
      { reason: "llm_unavailable" },
    );
  }
  try {
    return await deps.pinsFor(ctx, version.flowId, refs);
  } catch (error) {
    throw new InterpreterError(
      "INTERPRETER_VERSION_NOT_RUNNABLE",
      "a profile of an LLM node could not be resolved",
      null,
      {
        reason: "profile_unresolved",
        nodeId: stringDetail(error, "nodeId"),
        ref: stringDetail(error, "ref"),
      },
    );
  }
}

export async function startRun(
  deps: InterpreterDeps,
  ctx: TenantContext,
  req: StartRunRequest,
): Promise<RunRecord> {
  const version = await deps.loadVersion(ctx, req.flowId, req.hash);
  if (version === null) {
    throw new InterpreterError(
      "INTERPRETER_VERSION_NOT_FOUND",
      `flow "${req.flowId}" version "${req.hash}" was not found`,
    );
  }
  if (version.state === "draft") {
    throw new InterpreterError(
      "INTERPRETER_VERSION_NOT_RUNNABLE",
      `flow "${req.flowId}" version "${req.hash}" is a draft`,
      null,
      { reason: "draft" },
    );
  }
  if (version.stale === true) {
    throw new InterpreterError(
      "INTERPRETER_VERSION_NOT_RUNNABLE",
      `flow "${req.flowId}" version "${req.hash}" was validated by an older validator; validate it again`,
      null,
      { reason: "validation_stale" },
    );
  }
  const kinds = unsupportedKinds(version.flow);
  if (kinds.length > 0) {
    throw new InterpreterError(
      "INTERPRETER_KIND_UNSUPPORTED",
      `flow "${req.flowId}" uses node kinds the interpreter does not run`,
      null,
      { kinds },
    );
  }
  const blocks = await missingBlocks(version.flow, deps, ctx);
  if (blocks.length > 0) {
    throw new InterpreterError(
      "INTERPRETER_VERSION_NOT_RUNNABLE",
      `flow "${req.flowId}" uses blocks the catalogue does not define`,
      null,
      { reason: "block_missing", blocks },
    );
  }
  const pins = await pinsForRun(deps, ctx, version, req);
  const input = checkSchema(version.flow.inputs, req.input);
  if (!input.ok) {
    throw new InterpreterError(
      "INTERPRETER_INPUT_INVALID",
      `input of flow "${req.flowId}" does not match its schema`,
      null,
      { path: input.path, keyword: input.keyword },
    );
  }
  const runId = req.runId ?? deps.ids.next("run");
  if (!RUN_ID_PATTERN.test(runId)) {
    throw new InterpreterError(
      "INTERPRETER_INPUT_INVALID",
      "run id is invalid",
      null,
      { field: "runId" },
    );
  }

  const run: NewRun = {
    runId,
    lineageId: runId,
    parentRunId: null,
    flowId: version.flowId,
    flowHash: version.hash,
    ownerTeam: version.ownerTeam,
    mode: req.mode,
    trigger: "test",
    principal: req.principal,
    actorChain: req.actorChain,
    input: req.input as PayloadValue,
    mocks: req.mocks as PayloadValue | null,
    ...(pins === undefined ? {} : { pins }),
  };
  const stored = await deps.store.createRun(ctx, run, deps.clock.now());

  if (deps.durable !== null) {
    try {
      await deps.durable.enqueue(RUN_WORKFLOW, workflowIdOf(ctx.tenantId, stored.runId), {
        tenantId: ctx.tenantId,
        reviewProfile: ctx.reviewProfile,
        runId: stored.runId,
      });
    } catch {
      const error = new InterpreterError(
        "INTERPRETER_UNBOUND",
        "the run could not be queued",
      );
      await deps.store.transition(ctx, stored.runId, {
        state: "failed",
        from: ["queued"],
        at: deps.clock.now(),
        error: { code: error.code, message: error.message, node: error.node },
      });
      throw error;
    }
  }

  return stored;
}

export function workflowIdOf(tenantId: string, runId: string): string {
  return `${tenantId}:${runId}`;
}
