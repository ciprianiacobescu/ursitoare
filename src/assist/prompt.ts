// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

export interface AuthorFinding {
  layer: "L1" | "L2" | "L3" | "H" | "LINT";
  code: string;
  node: string | null;
  path: string;
  message: string;
}

export interface AuthorPromptInput {
  flowId: string;
  description: string;
  blocks: readonly {
    ref: string;
    effect: string;
    description?: string;
    input: unknown;
    output: unknown;
  }[];
  totalBlocks: number;
  roles: readonly string[];
  profiles: readonly string[];
  contextSources: readonly { uri: string; title: string }[];
  base: string | null;
  previous: { reply: string; findings: readonly AuthorFinding[] } | null;
}

export function buildAuthorPrompt(_input: AuthorPromptInput): {
  system: string;
  messages: { role: "user" | "assistant"; content: string }[];
} {
  throw new Error("not implemented");
}
