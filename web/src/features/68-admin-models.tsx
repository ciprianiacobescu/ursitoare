import type { FeatureSpec } from "../app/features.ts";
import { ModelsPage } from "../llm/ModelsPage.tsx";
import { registerLlmMessages } from "../llm/messages.ts";

registerLlmMessages();

export const feature: FeatureSpec = {
  id: "admin-models",
  path: "/admin/models",
  navLabel: "Models",
  capability: "edit_profile",
  element: <ModelsPage />,
};
