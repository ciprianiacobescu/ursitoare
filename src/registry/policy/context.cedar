@id("registry-context-read-members")
permit (principal, action == Action::"read_context", resource);

@id("registry-context-register-admin")
permit (principal in Role::"tenant_admin", action == Action::"register_context_source", resource);
