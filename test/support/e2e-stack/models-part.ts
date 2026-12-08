import { randomBytes } from "node:crypto";

import { Secret } from "../../../src/config/index.ts";
import { systemClock, systemIds } from "../../../src/core/index.ts";
import { provisionCredentialTx, seedServiceId } from "../../../src/credentials/index.ts";
import type { CredentialDeps } from "../../../src/credentials/index.ts";
import { createPool } from "../../../src/db/index.ts";
import { createVaultWriter } from "../../../src/gateway/index.ts";
import {
  createAliasGrantTx,
  createModelAliasTx,
  createProfileVersionTx,
  moveProfileAliasTx,
  registerLlmProviderTx,
} from "../../../src/llm/index.ts";
import { createLogger } from "../../../src/observability/index.ts";
import { withTenantTx } from "../../../src/tenancy/index.ts";
import type { TenantContext } from "../../../src/tenancy/index.ts";

import { FAKE_LLM_ORIGIN } from "../fake-llm/index.ts";

import { databaseApi } from "./database-part.ts";
import { egressApi } from "./egress-part.ts";
import { llmApi } from "./llm-part.ts";
import { oidcApi } from "./oidc-part.ts";
import type { E2eStackPart, PartContext, PartHandle } from "./part.ts";
import { toolsApi } from "./tools-part.ts";

const SEED_ACTOR = { kind: "system", id: "e2e-seed" } as const;

interface TenantRow {
  tenant_id: string;
  review_profile: TenantContext["reviewProfile"];
}

async function start(context: PartContext): Promise<PartHandle> {
  modelsApi(context.handles);
  return {
    env: {},
    close: async (): Promise<void> => {},
  };
}

async function seed(context: PartContext): Promise<void> {
  const fake = oidcApi(context.handles).fake;
  const egress = egressApi(context.handles).fake;
  const pool = createPool(databaseApi(context.handles).ownerUrl, {
    max: 2,
    applicationName: "e2e-models",
  });
  const vault = createVaultWriter(
    {
      url: egress.vaultUrl,
      identity: egress.vaultAdmin.identity,
      token: new Secret(egress.vaultAdmin.token),
    },
    { logger: createLogger({ level: "silent" }) },
  );
  const deps: CredentialDeps = { pool, vault, ids: systemIds, clock: systemClock };
  const clock = { clock: systemClock };

  try {
    const tenants = await pool.query<TenantRow>(
      `SELECT tenant_id, review_profile FROM ursitoare.tenant
       ORDER BY tenant_id COLLATE "C"`,
    );

    for (const row of tenants.rows) {
      const ctx: TenantContext = { tenantId: row.tenant_id, reviewProfile: row.review_profile };

      await withTenantTx(pool, ctx, async (tx) => {
        const routed = await tx.query(
          "SELECT 1 FROM ursitoare.tenant_idp WHERE tenant_id = $1 AND issuer = $2 LIMIT 1",
          [ctx.tenantId, fake.issuer],
        );
        if ((routed.rowCount ?? 0) === 0) {
          return;
        }
        await registerLlmProviderTx(
          tx,
          ctx,
          {
            id: MODELS_SEED.providerId,
            kind: "anthropic",
            origin: FAKE_LLM_ORIGIN,
            region: MODELS_SEED.region,
          },
          SEED_ACTOR,
          clock,
        );
        await provisionCredentialTx(
          tx,
          deps,
          ctx,
          {
            llmProviderId: MODELS_SEED.providerId,
            authScheme: "API_KEY_HEADER",
            headerName: "x-api-key",
            value: randomBytes(16).toString("hex"),
            serviceId: seedServiceId(ctx.tenantId, `llm:${MODELS_SEED.providerId}`),
          },
          SEED_ACTOR,
        );
        await createModelAliasTx(
          tx,
          ctx,
          MODELS_SEED.modelAlias,
          {
            providerId: MODELS_SEED.providerId,
            model: "fake-haiku",
            snapshot: "fake-haiku-2026-12-01",
            price: { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" },
          },
          SEED_ACTOR,
          clock,
        );
        for (const name of MODELS_SEED.profiles) {
          await createProfileVersionTx(
            tx,
            ctx,
            name,
            { modelAlias: MODELS_SEED.modelAlias },
            SEED_ACTOR,
            clock,
          );
          await moveProfileAliasTx(tx, ctx, name, "production", 1, SEED_ACTOR, clock);
        }
        await createAliasGrantTx(
          tx,
          ctx,
          { subject: { kind: "role", role: "author" }, modelAlias: MODELS_SEED.modelAlias },
          SEED_ACTOR,
          { clock: systemClock, ids: systemIds },
        );
      });
    }
  } finally {
    await pool.end().catch(() => undefined);
  }
}

export const modelsPart: E2eStackPart = {
  name: "models",
  start,
  seed,
};

export const MODELS_SEED: {
  providerId: "fake_llm";
  modelAlias: "haiku-fast";
  profiles: readonly ["default", "fast", "careful"];
  region: "eu";
} = {
  providerId: "fake_llm",
  modelAlias: "haiku-fast",
  profiles: ["default", "fast", "careful"],
  region: "eu",
};

export function modelsApi(handles: ReadonlyMap<string, PartHandle>): typeof MODELS_SEED {
  databaseApi(handles);
  egressApi(handles);
  toolsApi(handles);
  llmApi(handles);
  return MODELS_SEED;
}
