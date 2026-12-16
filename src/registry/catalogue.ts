import type {
  BlockDef,
  Catalogue,
  ContextSourceDef,
  DelegateTargetDef,
  FlowSignature,
  ModelProfileDef,
  RoleDef,
} from "../authoring/index.ts";
import { listRoles } from "../identity/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool, TenantTx } from "../tenancy/index.ts";
import { listAllBlockVersions } from "./block-store.ts";
import type { BlockVersion } from "./block-store.ts";

export interface RegistryCatalogue extends Catalogue {
  blockRefs(): string[];
  roleNames(): string[];
}

export interface CatalogueExtras {
  readonly profileRefs: readonly string[];
  readonly contextSources?: readonly ContextSourceDef[];
}

export type CatalogueExtension = (tx: TenantTx, ctx: TenantContext) => Promise<CatalogueExtras>;

export function registryCatalogue(
  blocks: readonly BlockVersion[],
  roles: readonly string[],
  extras?: CatalogueExtras,
): RegistryCatalogue {
  const defs = new Map<string, BlockDef>(
    blocks.map((version) => [version.ref, structuredClone(version.def)]),
  );
  const roleSet = new Set<string>(roles);
  const profileRefs = new Set<string>(extras?.profileRefs ?? []);
  const contextDefs = new Map<string, ContextSourceDef>();
  for (const def of extras?.contextSources ?? []) {
    if (!contextDefs.has(def.uri)) contextDefs.set(def.uri, def);
  }
  return {
    block(ref: string): BlockDef | undefined {
      if (typeof ref !== "string") return undefined;
      const def = defs.get(ref);
      return def === undefined ? undefined : structuredClone(def);
    },
    role(name: string): RoleDef | undefined {
      return typeof name === "string" && roleSet.has(name) ? { name } : undefined;
    },
    modelProfile(ref: string): ModelProfileDef | undefined {
      if (typeof ref !== "string") return undefined;
      if (profileRefs.has(ref)) return { ref };
      if (!ref.includes("@") && profileRefs.has(`${ref}@production`)) return { ref };
      return undefined;
    },
    delegateTarget(): DelegateTargetDef | undefined {
      return undefined;
    },
    flow(): FlowSignature | undefined {
      return undefined;
    },
    contextSource(uri: string): ContextSourceDef | undefined {
      if (typeof uri !== "string") return undefined;
      const def = contextDefs.get(uri);
      return def === undefined ? undefined : structuredClone(def);
    },
    blockRefs(): string[] {
      return [...defs.keys()];
    },
    roleNames(): string[] {
      return [...roleSet];
    },
  };
}

export async function loadRegistryCatalogue(
  pool: TenantPool,
  ctx: TenantContext,
  extension?: CatalogueExtension,
): Promise<Catalogue> {
  const { blocks, roles, extras } = await withTenantTx(pool, ctx, async (tx) => ({
    blocks: await listAllBlockVersions(tx, ctx),
    roles: await listRoles(tx, ctx),
    extras: extension === undefined ? undefined : await extension(tx, ctx),
  }));
  return registryCatalogue(blocks, roles, extras);
}

export function composeCatalogueExtensions(
  ...extensions: readonly CatalogueExtension[]
): CatalogueExtension {
  return async (tx, ctx) => {
    const profileRefs: string[] = [];
    const seen = new Set<string>();
    const contextSources: ContextSourceDef[] = [];
    for (const extension of extensions) {
      const extras = await extension(tx, ctx);
      for (const ref of extras.profileRefs) {
        if (!seen.has(ref)) {
          seen.add(ref);
          profileRefs.push(ref);
        }
      }
      if (extras.contextSources !== undefined) {
        contextSources.push(...extras.contextSources);
      }
    }
    return { profileRefs, contextSources };
  };
}
