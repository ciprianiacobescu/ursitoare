import type { FeatureSpec } from "../app/features.ts";
import { ContextSourcesPage } from "../context/ContextSourcesPage.tsx";
import { registerContextMessages } from "../context/messages.ts";

registerContextMessages();

export const feature: FeatureSpec = {
  id: "admin-context-sources",
  path: "/admin/context-sources",
  navLabel: "Context sources",
  capability: "register_context_source",
  element: <ContextSourcesPage />,
};
