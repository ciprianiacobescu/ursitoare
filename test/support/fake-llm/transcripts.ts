// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { FakeLlmReply, LlmShape } from "./index.ts";

export interface Transcript {
  version: 1;
  name: string;
  shape: LlmShape;
  provenance: "documented" | "recorded";
  request: { model: string; stream: boolean; body: unknown };
  response: {
    status: number;
    events: readonly unknown[];
    usage: { input: number; output: number } | null;
    text: string;
  };
}

export function loadTranscripts(): Transcript[] {
  throw new Error("not implemented");
}

export function loadTranscriptsFrom(_dir: string): Transcript[] {
  throw new Error("not implemented");
}

export function replyOfTranscript(_t: Transcript): FakeLlmReply {
  throw new Error("not implemented");
}

export function sanitise(_text: string, _secrets: readonly string[]): string {
  throw new Error("not implemented");
}
