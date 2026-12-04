# Delivered shapes taken by add-fake-llm-provider

Declarations from the merged code, main@65a542e3, checked line by line (`file:line`, under `test/support/`). This unit takes no name from another M9 unit. Only the fake-egress rows of `test-plan.md` use these names; the fake itself imports nothing from the repo.

```ts
// fake-egress/index.ts (U45)
:13  export interface FakeVaultIdentity { identity: string; token: string; scopes: readonly ("vault.put" | "vault.read")[] }
:34  export interface ForwardedRequest { serviceId: string; method: string; host: string; path: string; query: string; headers: Readonly<Record<string, string>>; bodySha256: string; status: number; outcome: "allowed" | "error" | "rejected" }
:68  export interface FakeEgress { readonly brokerUrl: string; readonly proxyUrl: string; readonly vaultUrl: string; readonly brokerServiceToken: string; readonly vaultAdmin: FakeVaultIdentity; addUpstream(host: string, origin: string): void; requests(): ForwardedRequest[]; close(): Promise<void>; ... }
:119 export async function startFakeEgress(opts?: FakeEgressOptions): Promise<FakeEgress>
// fake-egress/vault-client.ts (U45)
:60  export async function putCredential(vaultUrl: string, who: { identity: string; token: string } | null, input: VaultPutInput): Promise<{ grpcStatus: number; grpcMessage: string; keyVersion: number | null }>
// fake-egress/wire.ts (U45)
:3   export interface VaultPutInput { tenantId: string; serviceId: string; authScheme: number; value: Uint8Array; headerName: string; callerActorId: string; targetUrl: string }
```

## Facts from the merged code

- `addUpstream` takes a host `<label>.fake.test` and a loopback `http` origin, else `TypeError` (`fake-egress/index.ts:196-203`).
- `putCredential`: `authScheme` 1 stores the value under `headerName` (`API_KEY_HEADER`, the name lower-cased), 3 as a bearer token; any other scheme is a `grpcStatus` 3 refusal (`fake-egress/vault.ts:38`, `:73-74`).
- The broker's `POST /v1/issue` needs `x-mintkey-service-token` equal to `brokerServiceToken` and a JSON body with `agent_id` (1 to 128 characters), `service_id` and `tenant_id` (lowercase UUIDs), `scope` `call` and optionally `ttl_seconds` (1 to 3600); it answers `{ token, expires_at }` (`fake-egress/broker.ts:62-127`, `:134-141`).
- The proxy takes `/<service id><path>` with `authorization: Bearer <token>`; it drops the caller's `authorization` and `host`, sets `host` to the credential's `targetUrl` host, passes the other request headers and the body, injects the credential (`authorization: Bearer <value>` for a bearer one, else the named header) and records it as `[credential]` (`fake-egress/proxy.ts:122-125`, `:189-191`); a service with no stored credential is 502 `bad gateway: vault error` (`:180`) and a `rejected` record; response headers and body pass unchanged.
