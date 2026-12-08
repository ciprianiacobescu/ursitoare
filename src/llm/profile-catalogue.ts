import type { CatalogueExtension, CatalogueExtras } from "../registry/index.ts";

export const profileCatalogueExtension: CatalogueExtension = async (
  tx,
  ctx,
): Promise<CatalogueExtras> => {
  const { rows } = await tx.query<{ ref: string }>(
    `SELECT profile_name || '@' || alias_name AS ref
       FROM ursitoare.node_profile_alias
      WHERE tenant_id = $1
      ORDER BY profile_name COLLATE "C", alias_name COLLATE "C"`,
    [ctx.tenantId],
  );
  return { profileRefs: rows.map((row) => row.ref) };
};
