import { LlmError } from "./errors.ts";
import type { LlmProviderKind } from "./providers.ts";

export interface ModelCapabilities {
  strictSchema: boolean;
  tools: boolean;
  reasoning: boolean;
  caching: boolean;
  toolChoice: boolean;
}

interface CapabilityRow {
  readonly prefix: string;
  readonly capabilities: ModelCapabilities;
}

const CAPABILITY_ORDER: readonly (keyof ModelCapabilities)[] = [
  "strictSchema",
  "tools",
  "reasoning",
  "caching",
  "toolChoice",
];

const TABLES: Readonly<Record<LlmProviderKind, readonly CapabilityRow[]>> = {
  anthropic: [
    {
      prefix: "",
      capabilities: { strictSchema: false, tools: true, reasoning: true, caching: true, toolChoice: true },
    },
  ],
  openai_chat: [
    {
      prefix: "gpt-4o-mini",
      capabilities: { strictSchema: true, tools: true, reasoning: false, caching: false, toolChoice: true },
    },
    {
      prefix: "gpt-4o-2024-08-06",
      capabilities: { strictSchema: true, tools: true, reasoning: false, caching: false, toolChoice: true },
    },
    {
      prefix: "",
      capabilities: { strictSchema: false, tools: true, reasoning: false, caching: false, toolChoice: true },
    },
  ],
  openai_responses: [
    {
      prefix: "gpt-4o-mini",
      capabilities: { strictSchema: true, tools: true, reasoning: true, caching: true, toolChoice: true },
    },
    {
      prefix: "gpt-4o-2024-08-06",
      capabilities: { strictSchema: true, tools: true, reasoning: true, caching: true, toolChoice: true },
    },
    {
      prefix: "",
      capabilities: { strictSchema: false, tools: true, reasoning: true, caching: true, toolChoice: true },
    },
  ],
  ollama: [
    {
      prefix: "qwen3:0.6b",
      capabilities: { strictSchema: true, tools: true, reasoning: true, caching: false, toolChoice: false },
    },
    {
      prefix: "",
      capabilities: { strictSchema: true, tools: false, reasoning: false, caching: false, toolChoice: false },
    },
  ],
};

function unknownKind(): LlmError {
  return new LlmError("LLM_REQUEST_INVALID", "unknown llm provider kind", {
    field: "kind",
    reason: "bad_value",
  });
}

export function capabilitiesOf(kind: LlmProviderKind, model: string): ModelCapabilities {
  if (!Object.hasOwn(TABLES, kind)) throw unknownKind();
  const rows = TABLES[kind];
  let chosen: ModelCapabilities | undefined;
  let chosenLength = -1;
  for (const row of rows) {
    if (model.startsWith(row.prefix) && row.prefix.length > chosenLength) {
      chosen = row.capabilities;
      chosenLength = row.prefix.length;
    }
  }
  if (chosen === undefined) throw unknownKind();
  return { ...chosen };
}

export function assertCapabilities(
  kind: LlmProviderKind,
  model: string,
  need: Partial<ModelCapabilities>,
): void {
  const have = capabilitiesOf(kind, model);
  for (const capability of CAPABILITY_ORDER) {
    if (need[capability] === true && !have[capability]) {
      throw new LlmError("LLM_CAPABILITY_MISSING", "model lacks a required capability", {
        capability,
      });
    }
  }
}
