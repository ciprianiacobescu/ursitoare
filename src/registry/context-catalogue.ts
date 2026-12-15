import type { ContextSourceDef } from "../authoring/index.ts";
import type { CatalogueExtension } from "./catalogue.ts";
import { headsOfContextSources } from "./context-store.ts";

export const contextCatalogueExtension: CatalogueExtension = async (tx, ctx) => {
  const heads = await headsOfContextSources(tx, ctx);
  const contextSources: ContextSourceDef[] = heads
    .filter((head) => !head.retired)
    .map((head) => ({ uri: head.uri, tier: "approved", dataClass: head.dataClass }));
  return { profileRefs: [], contextSources };
};
