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
  readonly code: LlmErrorCode;
  readonly details: Readonly<Record<string, string>>;

  constructor(code: LlmErrorCode, message: string, details?: Record<string, string>) {
    super(message);
    this.name = "LlmError";
    this.code = code;
    this.details = details ?? {};
  }
}
