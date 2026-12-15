// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

export const AUTHOR_MAX_ROUNDS: number = 5;

export const AUTHOR_LIMITS: Readonly<{
  maxDescriptionChars: number;
  maxBlocks: number;
  maxFeedback: number;
  maxFindings: number;
  maxOutputTokens: number;
  maxSystemChars: number;
  leaseMs: number;
}> = Object.freeze({
  maxDescriptionChars: 8000,
  maxBlocks: 200,
  maxFeedback: 50,
  maxFindings: 200,
  maxOutputTokens: 8192,
  maxSystemChars: 120000,
  leaseMs: 180000,
});

export const AUTHOR_PREAMBLE: string =
  "You draft one Ursitoare flow as YAML for the person who asked.";
