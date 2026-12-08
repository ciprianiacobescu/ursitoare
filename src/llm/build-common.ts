import { LlmError } from "./errors.ts";
import type { LlmRequest } from "./types.ts";

export const SCHEMA_PARAGRAPH =
  "Reply with one JSON object and no other text. The object must match this JSON Schema: ";

export function invalid(field: string, reason: string): LlmError {
  return new LlmError("LLM_REQUEST_INVALID", "invalid LLM request", { field, reason });
}

export function validateRequest(req: LlmRequest, maxTemperature: number): void {
  if (!Array.isArray(req.messages) || req.messages.length === 0) {
    throw invalid("messages", "empty");
  }
  if (
    typeof req.maxTokens !== "number" ||
    !Number.isSafeInteger(req.maxTokens) ||
    req.maxTokens <= 0
  ) {
    throw invalid("maxTokens", "bad_value");
  }
  if (
    req.temperature !== undefined &&
    (typeof req.temperature !== "number" ||
      !Number.isFinite(req.temperature) ||
      req.temperature < 0 ||
      req.temperature > maxTemperature)
  ) {
    throw invalid("temperature", "bad_value");
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function count(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export function systemText(req: LlmRequest): string {
  const schema = req.jsonSchema;
  if (schema === undefined || schema === null) return req.system;
  const prefix = req.system === "" ? "" : req.system + "\n\n";
  return prefix + SCHEMA_PARAGRAPH + JSON.stringify(schema);
}
