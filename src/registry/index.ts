// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

export type { RegistryErrorCode } from "./errors.ts";
export { RegistryError } from "./errors.ts";
export type { BlockBinding, BlockImport, NormalizedBlock } from "./block-input.ts";
export { normalizeBlockImport, blockContentHash } from "./block-input.ts";
export type { BlockVersion, ImportReport } from "./block-store.ts";
export { importCatalogue, getBlockVersion, listBlockVersions } from "./block-store.ts";
export type { RegistryCatalogue, CatalogueExtras, CatalogueExtension } from "./catalogue.ts";
export { registryCatalogue, loadRegistryCatalogue, composeCatalogueExtensions } from "./catalogue.ts";
export { contextCatalogueExtension } from "./context-catalogue.ts";
export type {
  AuthorOutcome,
  AuthorState,
  AuthorEnd,
  AuthorStoreErrorCode,
  AuthorRequestRecord,
  AuthorRoundRecord,
  AuthorRoundResult,
} from "./author-store.ts";
export {
  AuthorStoreError,
  createAuthorRequestTx,
  startRoundTx,
  closeStaleRoundTx,
  finishRoundTx,
  getAuthorRequest,
  getAuthorRound,
} from "./author-store.ts";
export type { FlowErrorCode, FlowTextDetails } from "./flows/errors.ts";
export { FlowError } from "./flows/errors.ts";
export type {
  FlowActor,
  FlowOptions,
  FlowRecord,
  VersionDetail,
  VersionState,
  VersionSummary,
} from "./flows/flows.ts";
export { createFlow, flowOwnerTeam, getFlow, listFlows } from "./flows/flows.ts";
export { getVersion, listVersions, saveFlowVersion } from "./flows/versions.ts";
export { validateVersion } from "./flows/validate.ts";
export { isValidationStale, validatorVersionOf } from "./flows/validator-version.ts";
export type { ContextSourceErrorCode, ContextActor, ContextSourceView } from "./context-store.ts";
export type {
  ContextVersionView,
  ContextSourceDetail,
  ContextHead,
  ContextFact,
  ContextVersionFact,
  ContextAssemblyEntry,
} from "./context-store.ts";
export {
  ContextSourceError,
  CONTEXT_LIMITS,
  estimateTokens,
  digestOfText,
  registerContextSourceTx,
  addContextVersionTx,
  retireContextSourceTx,
  listContextSources,
  getContextSource,
  headsOfContextSources,
  readContextFacts,
  readContextVersions,
  recordContextAssembly,
} from "./context-store.ts";
