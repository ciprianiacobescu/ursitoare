// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this module implements it.

export { ApiError } from "./errors.ts";
export { adminApiError } from "./admin-errors.ts";
export { flowApiError } from "./flow-errors.ts";
export { ERROR_CODES, isRegisteredCode, unregisteredRouteErrors } from "./error-codes.ts";
export type { CursorPosition, KeyMaterial, CursorKey, CursorScope } from "./cursor.ts";
export { deriveCursorKey, encodeCursor, decodeCursor } from "./cursor.ts";
export type { Page, CursorBinding } from "./pagination.ts";
export { PAGE_QUERY_SCHEMA, readPage, startAfter, paginate } from "./pagination.ts";
export type { ListQuery } from "./audit-query.ts";
export type { AuditApiDeps, AuditVerification, WalkQueue } from "./audit-routes.ts";
export { registerAuditRoutes, createWalkQueue } from "./audit-routes.ts";
export type { AuditSinkDeps } from "./audit-sink-routes.ts";
export { installAuditSink } from "./audit-sink-routes.ts";
export type { BlockApiDeps } from "./block-routes.ts";
export { registerBlockRoutes } from "./block-routes.ts";
export type { ToolServerApiDeps } from "./tool-server-routes.ts";
export { registerToolServerRoutes } from "./tool-server-routes.ts";
export type { CodeBlockApiDeps } from "./code-block-routes.ts";
export { registerCodeBlockRoutes } from "./code-block-routes.ts";
export type { OpenApiToolApiDeps } from "./openapi-tool-routes.ts";
export { registerOpenApiToolRoutes } from "./openapi-tool-routes.ts";
export type { McpToolApiDeps } from "./mcp-tool-routes.ts";
export { registerMcpToolRoutes } from "./mcp-tool-routes.ts";
export type { CredentialApiDeps } from "./credential-routes.ts";
export { registerCredentialRoutes } from "./credential-routes.ts";
export type { ContextSourceApiDeps } from "./context-source-routes.ts";
export { registerContextSourceRoutes } from "./context-source-routes.ts";
export type { ModelGrantApiDeps } from "./model-grant-routes.ts";
export { registerModelGrantRoutes } from "./model-grant-routes.ts";
export type { LlmProviderApiDeps } from "./llm-provider-routes.ts";
export { registerLlmProviderRoutes } from "./llm-provider-routes.ts";
export type { AuthorApiDeps, AuthorRoundView } from "./author-routes.ts";
export { registerAuthorRoutes } from "./author-routes.ts";
export type { FlowApiDeps } from "./flow-routes.ts";
export { registerFlowRoutes } from "./flow-routes.ts";
export type { GrantApiDeps } from "./grant-routes.ts";
export { registerGrantRoutes } from "./grant-routes.ts";
export type { PolicyApiDeps } from "./policy-routes.ts";
export { registerPolicyRoutes } from "./policy-routes.ts";
export type { RunApiDeps } from "./run-routes.ts";
export { registerRunRoutes } from "./run-routes.ts";
export type { DryRunApiDeps } from "./dry-run-routes.ts";
export { registerDryRunRoutes } from "./dry-run-routes.ts";
export type { DecisionView, RunDecisionApiDeps } from "./run-decisions.ts";
export { registerRunDecisionRoutes, toDecisionView } from "./run-decisions.ts";
export type { TestRunApiDeps } from "./test-run-routes.ts";
export { registerTestRunRoutes, registryVersionLoader } from "./test-run-routes.ts";
export type { RunView, StepView, PayloadView } from "./run-views.ts";
export {
  RUN_VIEW_SCHEMA,
  STEP_VIEW_SCHEMA,
  runResource,
  toRunView,
  toStepView,
} from "./run-views.ts";
export { parseAuditQuery, parseDecisionQuery, parseVerifyQuery } from "./audit-query.ts";
export type { PageBinding } from "./admin-page.ts";
export { pageRows } from "./admin-page.ts";
export {
  IDEMPOTENCY_HEADER_SCHEMA,
  idempotencyKeyOf,
  requestDigestOf,
  withIdempotency,
  respondIdempotent,
} from "./idempotency.ts";
export type { IdempotentResponse } from "./idempotency.ts";
export { buildOpenApiDocument, renderOpenApi, registerOpenApiRoute } from "./openapi.ts";
export type { ErrorEnvelope } from "./errors.ts";
export type { HealthStatus, HealthCheck, HealthReport, HealthRegistry } from "./health.ts";
export { HealthCheckError, createHealthRegistry } from "./health.ts";
export type { ServerDeps } from "./server.ts";
export { buildServer } from "./server.ts";
export type { Signal, SignalSource } from "./shutdown.ts";
export { installGracefulShutdown } from "./shutdown.ts";
export { CONTENT_SECURITY_POLICY, SECURITY_HEADERS, registerSecurityHeaders } from "./security-headers.ts";
export type { WebTarget } from "./web-paths.ts";
export { RESERVED_ROOTS, classifyWebPath } from "./web-paths.ts";
export type { WebAppOptions, WebAppErrorCode } from "./web.ts";
export { WebAppError, DEFAULT_WEB_DIST, registerWebApp, isWebBuilt } from "./web.ts";
export type {
  PublicReason,
  AuthKind,
  ResourceRef,
  SqlPredicate,
  ListFilter,
  RouteDef,
  AuthVerifier,
  DefinedRoute,
} from "./route.ts";
export {
  defineRoute,
  listDefinedRoutes,
  registerAuthVerifier,
  RouteDefinitionError,
} from "./route.ts";
export type { PepDeps } from "./pep.ts";
export { installPep } from "./pep.ts";
export { registerMeRoute } from "./me.ts";
export { PEOPLE_MAX_IDS, registerPeopleRoutes } from "./people-routes.ts";
export { createPrincipalLoader } from "./principal-loader.ts";
export type { AdminApiDeps } from "./admin-routes.ts";
export { registerAdminRoutes } from "./admin-routes.ts";
export { definePublicRoutes } from "./public-group.ts";
export { checkRouteCoverage } from "./coverage.ts";
export { listPredicate } from "./list-filter.ts";
export { buildInternalServer } from "./internal.ts";
export type { LlmCallView, LlmCallApiDeps } from "./llm-call-routes.ts";
export { registerLlmCallRoutes, toLlmCallView } from "./llm-call-routes.ts";
export type {
  AffectedFlow,
  DiffChange,
  DiffDeps,
  EditingApiDeps,
  FlowDiff,
  PinView,
  SettledMove,
} from "./profile-diff.ts";
export {
  behaviourDigest,
  diffForFlow,
  editingApiError,
  factResolvers,
  settleMoveTx,
  usedBy,
} from "./profile-diff.ts";
export { registerModelRoutes } from "./model-routes.ts";
export { registerConfirmationRoutes } from "./llm-confirmation-routes.ts";
export { registerProfileRoutes } from "./profile-routes.ts";
export { registerProviderRegionRoute } from "./provider-region-route.ts";
