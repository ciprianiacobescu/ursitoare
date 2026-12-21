import { registerAdminMessages } from "../admin/messages.ts";
import { ApiRequestError } from "../api/client.ts";
import { errorPanelModel } from "../kit/error-panel.ts";

export const CONTEXT_NAMES: Readonly<Record<string, string>> = {};

export function registerContextMessages(): void {
  registerAdminMessages();
}

const OPERATION_REFUSED_REASONS: Readonly<Record<string, string>> = {
  limit: "The tenant already has 500 active sources. Retire one first.",
  versions: "This source already has 100 versions. Retire it and register a new source.",
  unchanged: "That text is the current version.",
};

const FIXED: Readonly<Record<string, string>> = {
  ALREADY_EXISTS: "That URI is already registered, even if the source is retired. Choose another URI.",
  CONTEXT_SOURCE_RETIRED: "This source is retired. Its text can no longer change.",
  NOT_FOUND: "That source does not exist.",
  PAYLOAD_TOO_LARGE: "The text is too large. Use at most 32,768 bytes.",
};

export function contextErrorMessage(error: unknown): string {
  const model = errorPanelModel(error);
  let message = model.message;
  if (error instanceof ApiRequestError) {
    if (Object.hasOwn(FIXED, error.code)) {
      message = FIXED[error.code] ?? message;
    } else if (error.code === "OPERATION_REFUSED") {
      const details: unknown = error.details;
      const reason =
        typeof details === "object" && details !== null && !Array.isArray(details)
          ? (details as Record<string, unknown>)["reason"]
          : undefined;
      message =
        typeof reason === "string" && Object.hasOwn(OPERATION_REFUSED_REASONS, reason)
          ? (OPERATION_REFUSED_REASONS[reason] ?? message)
          : "The engine refused this operation.";
    }
  }
  if (model.decisionId !== null) {
    message = `${message} Decision id: ${model.decisionId}`;
  }
  return message;
}
