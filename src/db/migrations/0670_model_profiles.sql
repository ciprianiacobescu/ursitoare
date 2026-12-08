CREATE TABLE ursitoare.model_alias_version (
  tenant_id text NOT NULL REFERENCES ursitoare.tenant (tenant_id),
  alias_name text NOT NULL CHECK (alias_name ~ '^[a-z][a-z0-9_-]{0,63}$'),
  version integer NOT NULL CHECK (version >= 1), llm_provider_id text NOT NULL,
  model text NOT NULL CHECK (char_length(model) BETWEEN 1 AND 128),
  snapshot text NOT NULL CHECK (char_length(snapshot) BETWEEN 1 AND 128),
  input_micros_per_mtok bigint NOT NULL CHECK (input_micros_per_mtok >= 0),
  output_micros_per_mtok bigint NOT NULL CHECK (output_micros_per_mtok >= 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'), retire_on date,
  created_by text NOT NULL, created_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, alias_name, version),
  FOREIGN KEY (tenant_id, llm_provider_id) REFERENCES ursitoare.llm_provider (tenant_id, llm_provider_id));
CREATE TABLE ursitoare.model_alias (
  tenant_id text NOT NULL, alias_name text NOT NULL, current_version integer NOT NULL,
  updated_by text NOT NULL, updated_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, alias_name),
  FOREIGN KEY (tenant_id, alias_name, current_version)
    REFERENCES ursitoare.model_alias_version (tenant_id, alias_name, version));
CREATE TABLE ursitoare.node_profile_version (
  tenant_id text NOT NULL REFERENCES ursitoare.tenant (tenant_id),
  profile_name text NOT NULL CHECK (profile_name ~ '^[a-z][a-z0-9_-]{0,63}$'),
  version integer NOT NULL CHECK (version >= 1),
  model_alias text NOT NULL CHECK (model_alias ~ '^[a-z][a-z0-9_-]{0,63}$'),
  params jsonb NOT NULL DEFAULT '{}',
  schema_retries integer NOT NULL DEFAULT 2 CHECK (schema_retries BETWEEN 0 AND 5),
  on_journal_mismatch text NOT NULL DEFAULT 'fail' CHECK (on_journal_mismatch IN ('fail', 'live')),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 2000),
  created_by text NOT NULL, created_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, profile_name, version));
CREATE TABLE ursitoare.node_profile_alias (
  tenant_id text NOT NULL, profile_name text NOT NULL,
  alias_name text NOT NULL CHECK (alias_name ~ '^[a-z][a-z0-9_-]{0,31}$'),
  version integer NOT NULL, updated_by text NOT NULL, updated_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, profile_name, alias_name),
  FOREIGN KEY (tenant_id, profile_name, version)
    REFERENCES ursitoare.node_profile_version (tenant_id, profile_name, version));
ALTER TABLE ursitoare.model_alias_version ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
ALTER TABLE ursitoare.model_alias ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
ALTER TABLE ursitoare.node_profile_version ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
ALTER TABLE ursitoare.node_profile_alias ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY model_alias_version_isolation ON ursitoare.model_alias_version USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
CREATE POLICY model_alias_isolation ON ursitoare.model_alias USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
CREATE POLICY node_profile_version_isolation ON ursitoare.node_profile_version USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
CREATE POLICY node_profile_alias_isolation ON ursitoare.node_profile_alias USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
GRANT SELECT, INSERT ON TABLE ursitoare.model_alias_version, ursitoare.model_alias, ursitoare.node_profile_version, ursitoare.node_profile_alias TO ursitoare_app;
GRANT UPDATE (current_version, updated_by, updated_at) ON TABLE ursitoare.model_alias TO ursitoare_app;
GRANT UPDATE (version, updated_by, updated_at) ON TABLE ursitoare.node_profile_alias TO ursitoare_app;
ALTER TABLE ursitoare.run ADD COLUMN pins jsonb NOT NULL DEFAULT '{}'::jsonb;
