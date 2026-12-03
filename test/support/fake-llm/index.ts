// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

export const FAKE_LLM_HOST: string = "";

export const FAKE_LLM_ORIGIN: string = "";

export const FAKE_LLM_KEY_HEADER: string = "";

export type LlmShape = "anthropic_messages" | "openai_responses" | "openai_chat" | "ollama_chat";

export const SHAPE_PATHS: Readonly<Record<LlmShape, string>> = {} as unknown as Readonly<
  Record<LlmShape, string>
>;

export interface FakeLlmReply {
  text?: string;
  json?: unknown;
  usage?: { input: number; output: number };
  model?: string;
  stop?: string;
  status?: number;
  headerDelayMs?: number;
  cadenceMs?: number;
  chunks?: number;
  dropAfterEvents?: number;
}

export interface FakeLlmRule {
  id: string;
  when: {
    shape?: LlmShape;
    model?: string;
    systemIncludes?: string;
    userIncludes?: string;
    schemaHasKey?: string;
  };
  reply: FakeLlmReply | readonly FakeLlmReply[];
  times?: number;
}

export interface FakeLlmCall {
  seq: number;
  shape: LlmShape;
  path: string;
  host: string;
  model: string;
  stream: boolean;
  callHeader: string | null;
  authSeen: "x-api-key" | "authorization" | "none";
  bodySha256: string;
  system: string;
  user: string;
  schemaKeys: string[];
  ruleId: string | null;
  status: number;
}

export interface FakeLlmOptions {
  rules?: readonly FakeLlmRule[];
  fallback?: FakeLlmReply | null;
  strict?: boolean;
}

export interface FakeLlm {
  readonly origin: string;
  calls(filter?: { shape?: LlmShape; callHeader?: string }): FakeLlmCall[];
  addRule(rule: FakeLlmRule): void;
  setDefaults(d: { headerDelayMs?: number; cadenceMs?: number }): void;
  reset(): void;
  close(): Promise<void>;
}

export async function startFakeLlm(_opts?: FakeLlmOptions): Promise<FakeLlm> {
  throw new Error("not implemented");
}
