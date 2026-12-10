import type { Cassette } from "./cassette.ts";
import { startFakeServer } from "./server.ts";

export const FAKE_LLM_HOST: string = "llm.fake.test";

export const FAKE_LLM_ORIGIN: string = "https://llm.fake.test";

export const FAKE_LLM_KEY_HEADER: string = "x-fake-llm-key";

export type LlmShape = "anthropic_messages" | "openai_responses" | "openai_chat" | "ollama_chat";

export const SHAPE_PATHS: Readonly<Record<LlmShape, string>> = {
  anthropic_messages: "/v1/messages",
  openai_responses: "/v1/responses",
  openai_chat: "/v1/chat/completions",
  ollama_chat: "/api/chat",
};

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
  cassette?: Cassette;
  cassetteOnly?: boolean;
  basePath?: string;
}

const BASE_PATH_MAX = 128;
const BASE_PATH_PATTERN = /^(\/[A-Za-z0-9._~-]+)+$/;
const DOT_SEGMENT = /(^|\/)\.\.?(\/|$)/;

function validBasePath(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= BASE_PATH_MAX &&
    BASE_PATH_PATTERN.test(value) &&
    !DOT_SEGMENT.test(value)
  );
}

export interface FakeLlm {
  readonly origin: string;
  calls(filter?: { shape?: LlmShape; callHeader?: string }): FakeLlmCall[];
  addRule(rule: FakeLlmRule): void;
  setDefaults(d: { headerDelayMs?: number; cadenceMs?: number }): void;
  reset(): void;
  close(): Promise<void>;
}

export async function startFakeLlm(opts: FakeLlmOptions = {}): Promise<FakeLlm> {
  if (opts.basePath !== undefined && !validBasePath(opts.basePath)) {
    throw new Error("fake_llm_bad_base_path");
  }
  const server = await startFakeServer(opts);
  return {
    origin: server.origin,
    calls: (filter) => server.calls(filter),
    addRule: (rule) => server.addRule(rule),
    setDefaults: (value) => server.setDefaults(value),
    reset: () => server.reset(),
    close: () => server.close(),
  };
}
