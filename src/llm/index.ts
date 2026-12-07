// Type-only lines: the value export lines are tasks of the M9 changes. A type is exported here only where a stub in
// another module imports it.

export type { ProfileRefCopy } from "./profile-ref.ts";
export type {
  ConfirmationReader,
  PinnedProfile,
  RunPins,
  ProfileErrorCode,
  PinDeps,
} from "./profiles.ts";
export type {
  ModelAliasInput,
  ModelAliasVersionRecord,
  ModelAliasRecord,
} from "./model-store.ts";
export type {
  ProfileVersionInput,
  ProfileVersionRecord,
  ProfileRecord,
} from "./profile-store.ts";
export type { LlmRequest } from "./types.ts";
export type { LlmCallDeps } from "./egress.ts";
export type { CallAttempt, CallRecord, JournalState, LlmJournal } from "./journal.ts";

export type { LlmErrorCode } from "./errors.ts";
export { LlmError } from "./errors.ts";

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
