import { appendAudit, formatAt } from "../audit/index.ts";
import type { AuditEventInput } from "../audit/index.ts";
import type { VaultAuthScheme } from "../gateway/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantTx } from "../tenancy/index.ts";
import { CredentialsError } from "./types.ts";
import type { CredentialDeps, CredentialRecord } from "./types.ts";
import { checkProvision } from "./validate.ts";
import { putVerified } from "./vault-call.ts";

interface ProvisionInput {
  toolServerId?: string;
  llmProviderId?: string;
  authScheme: VaultAuthScheme;
  headerName: string | null;
  value: string;
  serviceId?: string;
}

interface InsertedRow {
  credential_id: string;
  tool_server_id: string | null;
  llm_provider_id: string | null;
  mintkey_service_id: string;
  auth_scheme: VaultAuthScheme;
  header_name: string | null;
  target_origin: string;
  key_version: number;
  provisioned_by: string;
  provisioned_at: Date;
}

interface Owner {
  origin: string;
  toolServerId: string | null;
  llmProviderId: string | null;
}

function ownerDetails(key: "toolServerId" | "llmProviderId", value: string | null): Record<string, string> {
  return value === null ? {} : { [key]: value };
}

function mapInsertError(
  error: unknown,
  owner: Owner,
  serviceId: string,
): unknown {
  const e = error as { code?: unknown; constraint?: unknown } | null;
  if (e !== null && typeof e === "object") {
    if (e.code === "23505" && e.constraint === "credential_ref_server_key") {
      return new CredentialsError(
        "CREDENTIALS_EXISTS",
        "credential already exists",
        ownerDetails("toolServerId", owner.toolServerId),
      );
    }
    if (e.code === "23505" && e.constraint === "credential_ref_provider_key") {
      return new CredentialsError(
        "CREDENTIALS_EXISTS",
        "credential already exists",
        ownerDetails("llmProviderId", owner.llmProviderId),
      );
    }
    if (e.code === "23505" && e.constraint === "credential_ref_service_key") {
      return new CredentialsError("CREDENTIALS_EXISTS", "credential already exists", { serviceId });
    }
    if (e.code === "23503" && e.constraint === "credential_ref_tool_server_fkey") {
      return new CredentialsError(
        "CREDENTIALS_NOT_FOUND",
        "tool server not found",
        ownerDetails("toolServerId", owner.toolServerId),
      );
    }
    if (e.code === "23503" && e.constraint === "credential_ref_provider_fkey") {
      return new CredentialsError(
        "CREDENTIALS_NOT_FOUND",
        "llm provider not found",
        ownerDetails("llmProviderId", owner.llmProviderId),
      );
    }
  }
  return error;
}

async function findOwner(
  tx: TenantTx,
  ctx: TenantContext,
  input: ProvisionInput,
): Promise<Owner> {
  if (input.llmProviderId !== undefined) {
    const provider = await tx.query<{ origin: string; state: string }>(
      "SELECT origin, state FROM ursitoare.llm_provider WHERE tenant_id = $1 AND llm_provider_id = $2",
      [ctx.tenantId, input.llmProviderId],
    );
    const row = provider.rows[0];
    if (row === undefined) {
      throw new CredentialsError("CREDENTIALS_NOT_FOUND", "llm provider not found", {
        llmProviderId: input.llmProviderId,
      });
    }
    if (row.state !== "active") {
      throw new CredentialsError("CREDENTIALS_REFUSED", "llm provider is not active", {
        reason: "provider_disabled",
      });
    }
    return { origin: row.origin, toolServerId: null, llmProviderId: input.llmProviderId };
  }

  const server = await tx.query<{ origin: string; adapter: string }>(
    "SELECT origin, adapter FROM ursitoare.tool_server WHERE tenant_id = $1 AND tool_server_id = $2",
    [ctx.tenantId, input.toolServerId],
  );
  const origin = server.rows[0]?.origin;
  if (origin === undefined) {
    throw new CredentialsError(
      "CREDENTIALS_NOT_FOUND",
      "tool server not found",
      ownerDetails("toolServerId", input.toolServerId ?? null),
    );
  }
  if (server.rows[0]?.adapter === "code_block") {
    throw new CredentialsError("CREDENTIALS_REFUSED", "credential is not needed", {
      reason: "no_credential_needed",
    });
  }
  return { origin, toolServerId: input.toolServerId ?? null, llmProviderId: null };
}

export async function provisionCredential(
  deps: CredentialDeps,
  ctx: TenantContext,
  input: ProvisionInput,
  actor: AuditEventInput["actor"],
): Promise<CredentialRecord> {
  return withTenantTx(deps.pool, ctx, (tx) => provisionCredentialTx(tx, deps, ctx, input, actor));
}

export async function provisionCredentialTx(
  tx: TenantTx,
  deps: CredentialDeps,
  ctx: TenantContext,
  input: ProvisionInput,
  actor: AuditEventInput["actor"],
): Promise<CredentialRecord> {
  checkProvision(input);
  const owner = await findOwner(tx, ctx, input);
  const byOwner = await tx.query(
    owner.toolServerId !== null
      ? "SELECT 1 FROM ursitoare.credential_ref WHERE tenant_id = $1 AND tool_server_id = $2"
      : "SELECT 1 FROM ursitoare.credential_ref WHERE tenant_id = $1 AND llm_provider_id = $2",
    [ctx.tenantId, owner.toolServerId ?? owner.llmProviderId],
  );
  if (byOwner.rows.length > 0) {
    throw new CredentialsError(
      "CREDENTIALS_EXISTS",
      "credential already exists",
      owner.toolServerId !== null
        ? { toolServerId: owner.toolServerId }
        : ownerDetails("llmProviderId", owner.llmProviderId),
    );
  }
  if (input.serviceId !== undefined) {
    const byService = await tx.query(
      "SELECT 1 FROM ursitoare.credential_ref WHERE tenant_id = $1 AND mintkey_service_id = $2",
      [ctx.tenantId, input.serviceId],
    );
    if (byService.rows.length > 0) {
      throw new CredentialsError("CREDENTIALS_EXISTS", "credential already exists", {
        serviceId: input.serviceId,
      });
    }
  }
  const serviceId = input.serviceId ?? deps.ids.next("svc").slice("svc_".length);
  const { keyVersion } = await putVerified(deps, ctx, {
    serviceId,
    authScheme: input.authScheme,
    value: new TextEncoder().encode(input.value),
    headerName: input.headerName,
    callerActorId: actor.id,
    targetUrl: owner.origin,
  });
  const id = deps.ids.next("cred");
  let row: InsertedRow | undefined;
  try {
    const inserted = await tx.query<InsertedRow>(
      `INSERT INTO ursitoare.credential_ref
         (tenant_id, credential_id, tool_server_id, llm_provider_id, mintkey_service_id, auth_scheme,
          header_name, target_origin, key_version, provisioned_by, provisioned_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING credential_id, tool_server_id, llm_provider_id, mintkey_service_id, auth_scheme,
         header_name, target_origin, key_version, provisioned_by, provisioned_at`,
      [
        ctx.tenantId,
        id,
        owner.toolServerId,
        owner.llmProviderId,
        serviceId,
        input.authScheme,
        input.headerName,
        owner.origin,
        keyVersion,
        actor.id,
        deps.clock.now(),
      ],
    );
    row = inserted.rows[0];
  } catch (error) {
    throw mapInsertError(error, owner, serviceId);
  }
  if (row === undefined) throw new Error("credential insert returned no row");
  await appendAudit(
    tx,
    ctx,
    {
      eventType: "credentials.provisioned",
      actor,
      target: { kind: "credential", id },
      payload:
        owner.llmProviderId === null
          ? { serviceId, authScheme: input.authScheme, keyVersion, targetOrigin: owner.origin }
          : {
              serviceId,
              authScheme: input.authScheme,
              keyVersion,
              targetOrigin: owner.origin,
              owner: "llm_provider",
            },
    },
    { clock: deps.clock },
  );
  const record: CredentialRecord = {
    id: row.credential_id,
    toolServerId: row.tool_server_id,
    serviceId: row.mintkey_service_id,
    authScheme: row.auth_scheme,
    headerName: row.header_name,
    targetOrigin: row.target_origin,
    keyVersion: row.key_version,
    provisionedBy: row.provisioned_by,
    provisionedAt: formatAt(row.provisioned_at),
    rotatedAt: null,
  };
  if (row.llm_provider_id !== null) record.llmProviderId = row.llm_provider_id;
  return record;
}
