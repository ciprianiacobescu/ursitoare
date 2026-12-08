import { anthropicProvider } from "./anthropic.ts";
import { ollamaProvider } from "./ollama.ts";
import { openaiChatProvider } from "./openai-chat.ts";
import { openaiResponsesProvider } from "./openai-responses.ts";
import type { LlmProviderKind } from "./providers.ts";
import type { LlmProvider } from "./types.ts";

export type AdapterTable = Readonly<Partial<Record<LlmProviderKind, LlmProvider>>>;

export function defaultAdapters(): AdapterTable {
  return {
    anthropic: anthropicProvider,
    openai_responses: openaiResponsesProvider,
    openai_chat: openaiChatProvider,
    ollama: ollamaProvider,
  };
}
