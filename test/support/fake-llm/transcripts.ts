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

export function sanitise(text: string, secrets: readonly string[]): string {
  let result = text;
  const usable = secrets
    .filter(
      (secret) =>
        secret.length >= 8 &&
        ![...secret].some((ch) => {
          const code = ch.codePointAt(0) ?? 0;
          return ch === '"' || ch === "'" || ch === "\\" || code < 0x20 || code === 0x7f;
        }),
    )
    .slice()
    .sort((a, b) => b.length - a.length);
  for (const secret of usable) {
    result = result.split(secret).join("REDACTED");
  }
  result = result.replace(
    /("(?:id|request_id|organization|account)"\s*:\s*)"(?:[^"\\]|\\.)*"/g,
    '$1"REDACTED"',
  );
  result = result.replace(/\b(?:msg_|chatcmpl-|resp_|req_)[A-Za-z0-9_-]+/g, "REDACTED");
  return result;
}
