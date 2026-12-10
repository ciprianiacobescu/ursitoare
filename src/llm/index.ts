// Type-only lines: the value export lines are tasks of the M9 changes. A type is exported here only where a stub in
// another module imports it.

export type { ProfileRefCopy } from "./profile-ref.ts";
export { effectiveProfileKey, parseProfileRefCopy } from "./profile-ref.ts";
export { profileCatalogueExtension } from "./profile-catalogue.ts";
export type {
  ConfirmationReader,
  PinnedProfile,
  RunPins,
  ProfileErrorCode,
  PinDeps,
} from "./profiles.ts";
export { ProfileError, pinsFor, resolveProfile } from "./profiles.ts";
export type {
  ModelAliasInput,
  ModelAliasVersionRecord,
  ModelAliasRecord,
} from "./model-store.ts";
export {
  addModelAliasVersionTx,
  createModelAliasTx,
  getModelAlias,
  listModelAliases,
  moveModelAliasTx,
} from "./model-store.ts";
export type {
  ProfileVersionInput,
  ProfileVersionRecord,
  ProfileRecord,
} from "./profile-store.ts";
export {
  createProfileVersionTx,
  getProfile,
  listProfiles,
  moveProfileAliasTx,
} from "./profile-store.ts";
export type { LlmMessage, LlmRequest, BuiltRequest, LlmEvent, LlmResult, LlmProvider } from "./types.ts";
export { collectEvents } from "./types.ts";
export { parseSse } from "./sse.ts";
export { parseNdjson } from "./ndjson.ts";
export { capabilitiesOf, assertCapabilities } from "./capabilities.ts";
export type { ModelCapabilities } from "./capabilities.ts";
export { anthropicProvider } from "./anthropic.ts";
export { openaiChatProvider } from "./openai-chat.ts";
export { openaiResponsesProvider } from "./openai-responses.ts";
export { ollamaProvider } from "./ollama.ts";
export { defaultAdapters } from "./adapters.ts";
export type { AdapterTable } from "./adapters.ts";
export { invokeLlmRequest } from "./request.ts";
export { prepareCall, sendCall, callProvider } from "./egress.ts";
export type {
  LlmCallDeps,
  LlmCallInput,
  PreparedCall,
  SendOptions,
  LlmCallOutcome,
} from "./egress.ts";
export type {
  BeginResult,
  CallAttempt,
  CallBegin,
  CallEnd,
  CallKey,
  CallRecord,
  JournalErrorCode,
  JournalState,
  LlmJournal,
  Price,
} from "./journal.ts";
export { callId, createLlmJournal, JournalError } from "./journal.ts";
export { priceOf } from "./price.ts";

export type { AliasGrantRecord, LlmExtraSources } from "./alias-grants.ts";
export {
  MAX_ACTIVE_ALIAS_GRANTS,
  aliasGrantDeployed,
  aliasGrantSources,
  compileAliasGrant,
  createAliasGrantTx,
  listAliasGrants,
  revokeAliasGrantTx,
} from "./alias-grants.ts";

export type { ConfirmKind, HeldRow } from "./confirm.ts";
export {
  AUDITED_FLOWS_MAX,
  confirmTx,
  createConfirmationReader,
  headVersionTx,
  heldRowsTx,
  holdTx,
  listHeld,
  lockMovesTx,
  recordFirstBindingTx,
  releaseTx,
} from "./confirm.ts";

export type { LlmErrorCode } from "./errors.ts";
export { LlmError } from "./errors.ts";

export { changeProviderRegionTx } from "./provider-region.ts";
export type { LlmProviderKind, LlmProviderRecord, LlmProviderInput } from "./providers.ts";
export {
  BASE_PATH_MAX,
  LLM_PROVIDER_KINDS,
  PLACEHOLDER_HEADER,
  getLlmProvider,
  isValidBasePath,
  listLlmProviders,
  registerLlmProvider,
  registerLlmProviderTx,
} from "./providers.ts";
