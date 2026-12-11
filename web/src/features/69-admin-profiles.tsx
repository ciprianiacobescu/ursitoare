import type { FeatureSpec } from "../app/features.ts";
import { registerLlmMessages } from "../llm/messages.ts";
import { ProfilesPage } from "../llm/ProfilesPage.tsx";

registerLlmMessages();

export const feature: FeatureSpec = {
  id: "admin-profiles",
  path: "/admin/models/profiles",
  capability: "edit_profile",
  element: <ProfilesPage />,
};
