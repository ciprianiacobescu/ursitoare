CREATE TABLE ursitoare.context_source (
  tenant_id text NOT NULL REFERENCES ursitoare.tenant (tenant_id),
  source_id text NOT NULL CONSTRAINT context_source_id_form CHECK (source_id ~ '^ctx_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  uri text NOT NULL CONSTRAINT context_source_uri_form CHECK (uri ~ '^resource://[A-Za-z0-9._~/-]{1,200}$'),
  title text NOT NULL CONSTRAINT context_source_title_form CHECK (char_length(title) BETWEEN 1 AND 120),
  owner_team text NOT NULL CONSTRAINT context_source_team_form CHECK (owner_team ~ '^[a-z][a-z0-9_-]{0,63}$'),
  data_class text NOT NULL DEFAULT 'private' CONSTRAINT context_source_class_form CHECK (data_class IN ('public', 'private')),
  tier text NOT NULL DEFAULT 'approved' CONSTRAINT context_source_tier_form CHECK (tier = 'approved'),
  created_by text NOT NULL CONSTRAINT context_source_creator_form CHECK (char_length(created_by) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL,
  CONSTRAINT context_source_pkey PRIMARY KEY (tenant_id, source_id),
  CONSTRAINT context_source_uri_key UNIQUE (tenant_id, uri));
CREATE TABLE ursitoare.context_source_version (
  tenant_id text NOT NULL,
  source_id text NOT NULL,
  version integer NOT NULL CONSTRAINT context_version_number_form CHECK (version >= 1),
  text text NOT NULL CONSTRAINT context_version_text_form CHECK (octet_length(text) BETWEEN 1 AND 32768),
  digest text NOT NULL CONSTRAINT context_version_digest_form CHECK (digest ~ '^sha256:[0-9a-f]{64}$'),
  tokens integer NOT NULL CONSTRAINT context_version_tokens_form CHECK (tokens >= 1),
  retired boolean NOT NULL DEFAULT false,
  created_by text NOT NULL CONSTRAINT context_version_creator_form CHECK (char_length(created_by) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL,
  CONSTRAINT context_source_version_pkey PRIMARY KEY (tenant_id, source_id, version),
  CONSTRAINT context_source_version_source_fkey FOREIGN KEY (tenant_id, source_id) REFERENCES ursitoare.context_source (tenant_id, source_id));
ALTER TABLE ursitoare.context_source ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY context_source_isolation ON ursitoare.context_source
  USING (tenant_id = current_setting('app.tenant_id', true))
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
ALTER TABLE ursitoare.context_source_version ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY context_source_version_isolation ON ursitoare.context_source_version
  USING (tenant_id = current_setting('app.tenant_id', true))
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
GRANT SELECT, INSERT ON TABLE ursitoare.context_source TO ursitoare_app;
GRANT SELECT, INSERT ON TABLE ursitoare.context_source_version TO ursitoare_app;
