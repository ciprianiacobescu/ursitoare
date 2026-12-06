export type {
  CredentialDeps,
  CredentialRecord,
  CredentialsErrorCode,
  ProviderServiceResolver,
  ServiceResolver,
  ServiceTarget,
} from "./types.ts";
export { CredentialsError } from "./types.ts";
export { provisionCredential, provisionCredentialTx } from "./provision.ts";
export { rotateCredential } from "./rotate.ts";
export type { CredentialOwner } from "./rotate.ts";
export { listCredentials, listProviderCredentials } from "./store.ts";
export { createServiceResolver, seedServiceId } from "./resolver.ts";
