import { randomBytes } from "node:crypto";

import { Secret } from "../../../src/config/index.ts";
import { systemClock, systemIds } from "../../../src/core/index.ts";
import {
  listProviderCredentials,
  provisionCredentialTx,
  seedServiceId,
} from "../../../src/credentials/index.ts";
import type { CredentialDeps } from "../../../src/credentials/index.ts";
import { createPool } from "../../../src/db/index.ts";
import { createVaultWriter } from "../../../src/gateway/index.ts";
import {
  createAliasGrantTx,
  createModelAliasTx,
  createProfileVersionTx,
  getLlmProvider,
  getModelAlias,
  getProfile,
  listAliasGrants,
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

      const routed = await withTenantTx(pool, ctx, async (tx) => {
        const found = await tx.query(
          "SELECT 1 FROM ursitoare.tenant_idp WHERE tenant_id = $1 AND issuer = $2 LIMIT 1",
          [ctx.tenantId, fake.issuer],
        );
        return (found.rowCount ?? 0) > 0;
      });
      if (!routed) {
        continue;
      }

      const hasProvider = (await getLlmProvider(pool, ctx, MODELS_SEED.providerId)) !== null;
      const hasCredential =
        (await listProviderCredentials(pool, ctx, MODELS_SEED.providerId)).length > 0;
      const hasAlias = (await getModelAlias(pool, ctx, MODELS_SEED.modelAlias)) !== null;
      const profileState = new Map<string, { version: boolean; alias: boolean }>();
      for (const name of MODELS_SEED.profiles) {
        const profile = await getProfile(pool, ctx, name);
        profileState.set(name, {
          version: profile?.versions.some((v) => v.version === 1) ?? false,
          alias: profile?.aliases.some((a) => a.alias === "production") ?? false,
        });
      }
      const hasGrant = (await listAliasGrants(pool, ctx)).some(
        (g) =>
          g.state === "active" &&
          g.modelAlias === MODELS_SEED.modelAlias &&
          g.subject.kind === "role" &&
          g.subject.role === "author",
      );

      await withTenantTx(pool, ctx, async (tx) => {
        if (!hasProvider) {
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
        }
        if (!hasCredential) {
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
        }
        if (!hasAlias) {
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
        }
        for (const name of MODELS_SEED.profiles) {
          const state = profileState.get(name);
          if (state?.version !== true) {
            await createProfileVersionTx(
              tx,
              ctx,
              name,
              { modelAlias: MODELS_SEED.modelAlias },
              SEED_ACTOR,
              clock,
            );
          }
          if (state?.alias !== true) {
            await moveProfileAliasTx(tx, ctx, name, "production", 1, SEED_ACTOR, clock);
          }
        }
        if (!hasGrant) {
          await createAliasGrantTx(
            tx,
            ctx,
            { subject: { kind: "role", role: "author" }, modelAlias: MODELS_SEED.modelAlias },
            SEED_ACTOR,
            { clock: systemClock, ids: systemIds },
          );
        }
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
