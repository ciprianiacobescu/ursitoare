CREATE TABLE ursitoare.llm_provider (
  tenant_id text NOT NULL REFERENCES ursitoare.tenant (tenant_id),
  llm_provider_id text NOT NULL CHECK (llm_provider_id ~ '^[a-z][a-z0-9_]{0,31}$'),
  kind text NOT NULL CHECK (kind IN ('anthropic', 'openai_responses', 'openai_chat', 'ollama')),
  origin text NOT NULL CHECK (origin ~ '^https?://[^/?#@[:space:]]+$'),
  local boolean NOT NULL DEFAULT false,
  region text NOT NULL CHECK (region ~ '^[a-z][a-z0-9-]{0,31}$'),
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'disabled')),
  no_key_needed boolean NOT NULL DEFAULT false,
  registered_by text NOT NULL,
  registered_at timestamptz NOT NULL,
  CHECK (NOT no_key_needed OR kind = 'ollama'),
  PRIMARY KEY (tenant_id, llm_provider_id));
ALTER TABLE ursitoare.llm_provider ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY llm_provider_isolation ON ursitoare.llm_provider
  USING (tenant_id = current_setting('app.tenant_id', true))
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
GRANT SELECT, INSERT ON TABLE ursitoare.llm_provider TO ursitoare_app;
GRANT UPDATE (state, region) ON TABLE ursitoare.llm_provider TO ursitoare_app;
ALTER TABLE ursitoare.credential_ref ALTER COLUMN tool_server_id DROP NOT NULL;
ALTER TABLE ursitoare.credential_ref ADD COLUMN llm_provider_id text;
ALTER TABLE ursitoare.credential_ref ADD CONSTRAINT credential_ref_provider_fkey
  FOREIGN KEY (tenant_id, llm_provider_id) REFERENCES ursitoare.llm_provider (tenant_id, llm_provider_id);
ALTER TABLE ursitoare.credential_ref ADD CONSTRAINT credential_ref_provider_key UNIQUE (tenant_id, llm_provider_id);
ALTER TABLE ursitoare.credential_ref ADD CONSTRAINT credential_ref_one_owner
  CHECK ((tool_server_id IS NULL) <> (llm_provider_id IS NULL));
