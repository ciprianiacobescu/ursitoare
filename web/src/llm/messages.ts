import { registerAdminMessages } from "../admin/messages.ts";
import { ApiRequestError } from "../api/client.ts";
import { errorPanelModel } from "../kit/error-panel.ts";

export const LLM_NAMES: Readonly<Record<string, string>> = {};

export function registerLlmMessages(): void {
  registerAdminMessages();
}

const OPERATION_REFUSED_REASONS: Readonly<Record<string, string>> = {
  no_key_needs_ollama: "Only a local Ollama provider can be registered without a key.",
  scheme: "Use an https origin. Tick Local origin for an http or private-address origin.",
  not_url: "Enter an origin such as https://api.example.com.",
  credentials: "The origin must not contain a user name or password.",
  path: "The origin must be a host only. Put a path in Base path.",
  loopback: "A loopback address is not allowed.",
  link_local: "A link-local address is not allowed.",
  metadata: "A cloud metadata address is not allowed.",
  private: "A private address needs Local origin ticked.",
  service_name: "That host name belongs to an internal service.",
  ipv6: "An IPv6 address is not supported. Use a host name.",
  no_key_needed: "This provider needs no key.",
};

function detailsOf(error: unknown): Record<string, unknown> | null {
  if (!(error instanceof ApiRequestError)) return null;
  const details = error.details;
  return typeof details === "object" && details !== null && !Array.isArray(details)
    ? (details as Record<string, unknown>)
    : null;
}

export function llmErrorMessage(error: unknown): string {
  const model = errorPanelModel(error);
  let message = model.message;
  if (error instanceof ApiRequestError) {
    const details = detailsOf(error);
    if (error.code === "ALREADY_EXISTS") {
      if (details !== null && Object.hasOwn(details, "id")) {
        message = "A provider with that id already exists. Choose another id.";
      } else if (details !== null && Object.hasOwn(details, "llmProviderId")) {
        message = "This provider already has a key. Rotate it instead.";
      }
    } else if (error.code === "NOT_FOUND") {
      if (
        details !== null &&
        (Object.hasOwn(details, "llmProviderId") || Object.hasOwn(details, "providerId"))
      ) {
        message = "That provider does not exist.";
      }
    } else if (error.code === "OPERATION_REFUSED" && details !== null) {
      const reason = details["reason"];
      if (typeof reason === "string" && Object.hasOwn(OPERATION_REFUSED_REASONS, reason)) {
        message = OPERATION_REFUSED_REASONS[reason] ?? message;
      }
    } else if (error.code === "EGRESS_UNAVAILABLE") {
      const reason = details === null ? undefined : details["reason"];
      message =
        reason === "vault_not_configured"
          ? "The key vault is not configured. Ask an operator."
          : "The key vault is unavailable. Try again in a moment.";
    }
  }
  if (model.decisionId !== null) {
    message = `${message} Decision id: ${model.decisionId}`;
  }
  return message;
}
