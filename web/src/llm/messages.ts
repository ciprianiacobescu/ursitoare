import { registerAdminMessages } from "../admin/messages.ts";
import { ApiRequestError } from "../api/client.ts";
import { errorPanelModel } from "../kit/error-panel.ts";

export const LLM_NAMES: Readonly<Record<string, string>> = {
  heading: "Models",
  providersHeading: "Providers",
  registerForm: "Register provider",
  providerId: "Provider id",
  kind: "Kind",
  origin: "Origin",
  basePath: "Base path",
  basePathHint:
    "Optional. Some providers serve under a path, for example /api for OpenRouter, /openai for Groq or /zen for OpenCode Zen.",
  region: "Region",
  local: "Local origin (http or a private address)",
  noKey: "No key needed (local Ollama)",
  chooseKind: "Choose a kind",
  registered: "Provider registered. Open it to store its key.",
  providerPanel: "Provider {id}",
  keyForm: "Provider key",
  apiKey: "API key",
  headerName: "Header name",
  headerNameHint:
    "Leave empty for the usual header: x-api-key for Anthropic, a bearer token for the others.",
  storeKey: "Store key",
  rotateKey: "Rotate key",
  keyStored: "A key is stored (version {n}).",
  noKeyStored: "No key stored.",
  noKeyNeeded: "No key needed.",
  keyDone: "Key stored.",
  keyRotated: "Key rotated.",
  providerMissing: "No provider has that id.",
  openProfiles: "Open profiles",
  regionForm: "Provider region",
  changeRegion: "Change region",
  newRegion: "New region",
  regionApply: "Apply region change",
  regionNote: "New runs use the new region; runs already started keep theirs.",
  aliasesHeading: "Model aliases",
  addAlias: "Add model alias",
  aliasName: "Alias name",
  provider: "Provider",
  chooseProvider: "Choose a provider",
  model: "Model",
  snapshot: "Snapshot",
  inputPrice: "Input price per million tokens (micro units)",
  outputPrice: "Output price per million tokens (micro units)",
  currency: "Currency",
  retireOn: "Retires on",
  regionFromProvider: "Region of this alias comes from its provider.",
  aliasAdded: "Model alias added.",
  aliasPanel: "Model alias {alias}",
  addVersion: "Add version",
  versionAdded: "Version {n} added.",
  moveForm: "Move alias",
  moveTo: "Move to version",
  moveSubmit: "Move head",
  affected: "Affected flows",
  aliasMissing: "No model alias has that name.",
  grantsHeading: "Alias grants",
  createGrant: "Create grant",
  grantTo: "Grant to",
  roleField: "Role",
  userField: "User",
  grantAlias: "Model alias",
  revoke: "Revoke",
  grantNote: "A grant takes effect at the next policy deploy.",
  waitingForDeploy: "Waiting for deploy",
  openPolicies: "Open policies",
  grantCreated: "Grant created.",
  grantRevoked: "Grant revoked.",
  roleHint: "A role name such as author.",
  userHint: "A user id such as u_alice.",
  grantAliasHint: "The name of an existing model alias, such as haiku-fast.",
  profilesHeading: "Profiles",
  savedProfiles: "Saved profiles",
  profileName: "Profile name",
  newProfile: "New profile",
  profileModelAlias: "Model alias of this profile",
  chooseModelAlias: "Choose a model alias",
  temperature: "Temperature",
  maxTokens: "Max tokens",
  schemaRetries: "Schema retries",
  journalMismatch: "On journal mismatch",
  mismatchDefault: "Default (fail the run)",
  mismatchFail: "Fail the run",
  mismatchLive: "Call the provider live",
  notes: "Notes",
  saveVersion: "Save version",
  profileAliasField: "Alias",
  profileVersionField: "Version",
  profileMoveForm: "Move alias",
  profileCreated: "Profile {name} created with version {n}.",
  versionSaved: "Version {n} saved.",
  profilePanel: "Profile {name}",
  profileMissing: "No profile has that name.",
  openModels: "Open models",
  pendingHeading: "Pending confirmations",
  flowField: "Flow",
  chooseFlow: "Choose a flow",
  confirmFor: "Confirm for {flow}",
  confirmNeeds: "This change needs the owner team to confirm it before {flow} uses it.",
  reviewFlow: "Review {flow}",
  confirmedText: "Confirmed {ref} for {flow}: it now uses version {n}.",
};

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
  provider_disabled: "That provider is disabled.",
  limit: "This tenant already has 256 active alias grants. Revoke one first.",
  nothing_pending:
    "Nothing is waiting for confirmation on this flow any more. The list shows the current state.",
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
      } else if (details !== null && details["kind"] === "model_alias") {
        message = "A model alias with that name already exists. Choose another name.";
      }
    } else if (error.code === "NOT_FOUND") {
      if (details !== null && Object.hasOwn(details, "ref")) {
        message =
          details["reason"] === "version"
            ? "That profile has no such version."
            : "That profile does not exist.";
      } else if (details !== null && Object.hasOwn(details, "name")) {
        message = "That profile does not exist.";
      } else if (details !== null && Object.hasOwn(details, "modelAlias")) {
        message =
          details["reason"] === "version"
            ? "That alias has no such version."
            : "That model alias does not exist.";
      } else if (
        details !== null &&
        (Object.hasOwn(details, "llmProviderId") || Object.hasOwn(details, "providerId"))
      ) {
        message = "That provider does not exist.";
      } else if (details !== null && Object.hasOwn(details, "id")) {
        message = "That grant does not exist.";
      }
    } else if (error.code === "OPERATION_REFUSED" && details !== null) {
      const reason = details["reason"];
      if (typeof reason === "string" && Object.hasOwn(OPERATION_REFUSED_REASONS, reason)) {
        message = OPERATION_REFUSED_REASONS[reason] ?? message;
      }
    } else if (error.code === "IN_USE") {
      if (details !== null && details["reason"] === "head_moved") {
        message =
          "The change moved after you reviewed it. The list now shows the new state; review it and confirm again.";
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
