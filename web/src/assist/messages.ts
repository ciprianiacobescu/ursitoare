import { ApiRequestError } from "../api/client.ts";
import { errorPanelModel } from "../kit/error-panel.ts";
import { FALLBACK_MESSAGE, messageFor } from "../kit/messages.ts";

const ALIAS_PATTERN = /^[a-z][a-z0-9_-]{0,63}$/;

const REFUSAL_MESSAGES: Readonly<Record<string, string>> = {
  rounds_exhausted: "This request has used its 5 rounds. Describe the flow again to start a new request.",
  request_ended: "This request has ended. Describe the flow again to start a new request.",
  round_running: "A round of this request is still running. Wait a moment and try again.",
  round_abandoned:
    "That round did not finish and was closed. Describe the flow again to start a new request.",
  prompt_too_large:
    "The model request would be too large. Shorten the description or ask an administrator to trim the registry.",
};

const CODE_MESSAGES: Readonly<Record<string, string>> = {
  OPERATION_REFUSED: "The engine refused this operation.",
  EGRESS_UNAVAILABLE: "Calls to models are not set up on this server. Ask an administrator.",
  IDEMPOTENCY_IN_PROGRESS: "The round is still running. Wait a moment and try again.",
  IDEMPOTENCY_KEY_REUSED:
    "This page repeated a request with other content. Reload the page and try again.",
};

function aliasText(details: unknown): string {
  let alias = "author";
  if (typeof details === "object" && details !== null && "alias" in details) {
    const candidate: unknown = (details as { alias?: unknown }).alias;
    if (typeof candidate === "string" && candidate.length <= 63 && ALIAS_PATTERN.test(candidate)) {
      alias = candidate;
    }
  }
  return `The author model alias "${alias}" is not set up. Ask an administrator to create it on the Models page and grant it to authors.`;
}

function refusalText(details: unknown): string {
  let reason: string | null = null;
  if (typeof details === "object" && details !== null && "reason" in details) {
    const candidate: unknown = (details as { reason?: unknown }).reason;
    if (typeof candidate === "string") reason = candidate;
  }
  if (reason === "author_alias_unconfigured") return aliasText(details);
  if (reason === null || !Object.hasOwn(REFUSAL_MESSAGES, reason)) {
    return CODE_MESSAGES.OPERATION_REFUSED ?? FALLBACK_MESSAGE;
  }
  return REFUSAL_MESSAGES[reason] ?? CODE_MESSAGES.OPERATION_REFUSED ?? FALLBACK_MESSAGE;
}

export function assistErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError)) return FALLBACK_MESSAGE;
  const model = errorPanelModel(error);
  let message: string;
  if (error.status === 422 && error.code === "OPERATION_REFUSED") {
    message = refusalText(error.details);
  } else if (Object.hasOwn(CODE_MESSAGES, error.code)) {
    message = CODE_MESSAGES[error.code] ?? messageFor(error.code);
  } else {
    message = model.message;
  }
  if (model.decisionId !== null) {
    message = `${message} Decision id: ${model.decisionId}`;
  }
  return message;
}
