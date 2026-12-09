@id("llm-profiles-edit-admin")
permit (principal in Role::"tenant_admin", action == Action::"edit_profile", resource);

@id("llm-profiles-edit-author")
permit (principal in Role::"author", action == Action::"edit_profile", resource);
