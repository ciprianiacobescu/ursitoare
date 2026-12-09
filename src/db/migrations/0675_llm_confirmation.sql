CREATE TABLE ursitoare.llm_flow_confirmation (
  tenant_id text NOT NULL REFERENCES ursitoare.tenant (tenant_id),
  flow_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('model_alias', 'profile')),
  ref text NOT NULL CHECK (char_length(ref) BETWEEN 1 AND 100),
  held_version integer NOT NULL CHECK (held_version >= 1),
  diff_hash text CHECK (diff_hash IS NULL OR diff_hash ~ '^adh1_[0-9a-f]{64}$'),
  held_by text NOT NULL,
  held_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, flow_id, kind, ref),
  FOREIGN KEY (tenant_id, flow_id) REFERENCES ursitoare.flow (tenant_id, flow_id));
ALTER TABLE ursitoare.llm_flow_confirmation ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY llm_flow_confirmation_isolation ON ursitoare.llm_flow_confirmation
  USING (tenant_id = current_setting('app.tenant_id', true))
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
GRANT SELECT, INSERT, DELETE ON TABLE ursitoare.llm_flow_confirmation TO ursitoare_app;
