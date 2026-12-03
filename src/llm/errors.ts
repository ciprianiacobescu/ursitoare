// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

export type LlmErrorCode =
  | "LLM_DENIED"
  | "LLM_CREDENTIAL_MISSING"
  | "LLM_ADAPTER_MISSING"
  | "LLM_REQUEST_INVALID"
  | "LLM_PROVIDER_REFUSED"
  | "LLM_RATE_LIMITED"
  | "LLM_PROVIDER_ERROR"
  | "LLM_STREAM_INVALID"
  | "LLM_UNAVAILABLE"
  | "LLM_ORIGIN_REFUSED"
  | "LLM_PROVIDER_EXISTS"
  | "LLM_PROVIDER_NOT_FOUND"
  | "LLM_CAPABILITY_MISSING";

export class LlmError extends Error {
  declare readonly code: LlmErrorCode;
  declare readonly details: Readonly<Record<string, string>>;

  constructor(_code: LlmErrorCode, message: string, _details?: Record<string, string>) {
    super(message);
  }
}
