@id("audit-sink-emit-audit")
permit (principal in Role::"mintkey:sink", action == Action::"emit_audit", resource)
when { principal.kind == "service" };
