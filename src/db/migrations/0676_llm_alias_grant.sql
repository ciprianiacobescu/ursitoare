CREATE TABLE ursitoare.llm_alias_grant (
  tenant_id text NOT NULL REFERENCES ursitoare.tenant (tenant_id),
  grant_id text NOT NULL CHECK (grant_id ~ '^alias_grant_[a-z0-9-]{1,48}$'),
  subject_kind text NOT NULL CHECK (subject_kind IN ('role', 'user')),
  subject_ref text NOT NULL CHECK (char_length(subject_ref) BETWEEN 1 AND 64),
  alias_name text NOT NULL,
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'revoked')),
  created_by text NOT NULL,
  created_at timestamptz NOT NULL,
  revoked_at timestamptz,
  PRIMARY KEY (tenant_id, grant_id),
  FOREIGN KEY (tenant_id, alias_name) REFERENCES ursitoare.model_alias (tenant_id, alias_name),
  CONSTRAINT llm_alias_grant_subject_form CHECK ((subject_kind = 'role' AND subject_ref ~ '^[a-z][a-z0-9_]{0,31}$')
    OR (subject_kind = 'user' AND subject_ref ~ '^[A-Za-z0-9_-]{1,64}$')),
  CONSTRAINT llm_alias_grant_revoked_form CHECK ((state = 'revoked') = (revoked_at IS NOT NULL)));
ALTER TABLE ursitoare.llm_alias_grant ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY llm_alias_grant_isolation ON ursitoare.llm_alias_grant
  USING (tenant_id = current_setting('app.tenant_id', true))
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
GRANT SELECT, INSERT ON TABLE ursitoare.llm_alias_grant TO ursitoare_app;
GRANT UPDATE (state, revoked_at) ON TABLE ursitoare.llm_alias_grant TO ursitoare_app;
