import { FAKE_LLM_HOST, startFakeLlm } from "../fake-llm/index.ts";
import type { FakeLlm } from "../fake-llm/index.ts";
import { STACK_LLM_FALLBACK, STACK_LLM_RULES } from "../fake-llm/stack-rules.ts";
import { egressApi } from "./egress-part.ts";
import { E2eStackError } from "./part.ts";
import type { E2eStackPart, PartContext, PartHandle } from "./part.ts";

interface LlmState {
  readonly llm: FakeLlm;
  closed: boolean;
}

const states = new WeakMap<PartHandle, LlmState>();
const startedFor = new WeakMap<object, FakeLlm>();

function missing(): E2eStackError {
  return new E2eStackError("STACK_PART_MISSING", "the llm part has not started", {
    part: "llm",
  });
}

async function start(context: PartContext): Promise<PartHandle> {
  const egress = egressApi(context.handles).fake;
  const llm = await startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK });
  try {
    egress.addUpstream(FAKE_LLM_HOST, llm.origin);
  } catch (error) {
    await llm.close().catch(() => undefined);
    throw error;
  }

  const state: LlmState = { llm, closed: false };
  const handle: PartHandle = {
    env: {},
    api: { llm },
    close: async (): Promise<void> => {
      if (state.closed) {
        return;
      }
      state.closed = true;
      await llm.close();
    },
  };
  states.set(handle, state);
  startedFor.set(context.handles, llm);
  return handle;
}

async function beforeReset(context: PartContext): Promise<void> {
  llmApi(context.handles).llm.reset();
}

export const llmPart: E2eStackPart = {
  name: "llm",
  start,
  beforeReset,
};

export function llmApi(handles: ReadonlyMap<string, PartHandle>): { llm: FakeLlm } {
  const direct = handles.get("llm");
  const state = direct === undefined ? undefined : states.get(direct);
  if (state !== undefined) {
    return { llm: state.llm };
  }
  const remembered = startedFor.get(handles);
  if (remembered !== undefined) {
    return { llm: remembered };
  }
  throw missing();
}
