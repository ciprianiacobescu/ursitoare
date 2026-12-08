CREATE TABLE ursitoare.llm_call (
  tenant_id text NOT NULL CHECK (char_length(tenant_id) BETWEEN 1 AND 64),
  call_id text NOT NULL CHECK (char_length(call_id) BETWEEN 1 AND 512),
  created_at timestamptz NOT NULL,
  run_id text NOT NULL CHECK (char_length(run_id) BETWEEN 1 AND 128),
  lineage_id text NOT NULL CHECK (char_length(lineage_id) BETWEEN 1 AND 128),
  node_id text NOT NULL CHECK (char_length(node_id) BETWEEN 1 AND 128),
  effect_seq integer NOT NULL CHECK (effect_seq >= 0),
  turn integer NOT NULL CHECK (turn >= 0),
  attempt integer NOT NULL CHECK (attempt >= 1),
  generation integer NOT NULL CHECK (generation >= 0),
  state text NOT NULL CHECK (state IN ('sent', 'received', 'reissued', 'superseded', 'failed')),
  request_digest text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  request_ref text CHECK (request_ref IS NULL OR request_ref ~ '^[0-9a-f]{64}$'),
  response_ref text CHECK (response_ref IS NULL OR response_ref ~ '^[0-9a-f]{64}$'),
  response_digest text CHECK (response_digest IS NULL OR response_digest ~ '^[0-9a-f]{64}$'),
  model_alias text NOT NULL CHECK (char_length(model_alias) BETWEEN 1 AND 64),
  provider_id text NOT NULL CHECK (char_length(provider_id) BETWEEN 1 AND 32),
  snapshot_resolved text NOT NULL CHECK (char_length(snapshot_resolved) BETWEEN 1 AND 128),
  snapshot_reported text CHECK (snapshot_reported IS NULL OR char_length(snapshot_reported) BETWEEN 1 AND 128),
  input_tokens bigint CHECK (input_tokens IS NULL OR input_tokens >= 0),
  output_tokens bigint CHECK (output_tokens IS NULL OR output_tokens >= 0),
  cost_micros bigint CHECK (cost_micros IS NULL OR cost_micros >= 0),
  currency text CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  taint text[] NOT NULL CHECK (taint @> ARRAY['extracted']::text[]),
  attempts jsonb NOT NULL DEFAULT '[]',
  reissue_count integer NOT NULL DEFAULT 0 CHECK (reissue_count >= 0),
  supersedes text,
  duplicate_of text,
  decision_id text,
  error_code text CHECK (error_code IS NULL OR error_code ~ '^[A-Z][A-Z0-9_]{0,63}$'),
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, call_id, created_at),
  FOREIGN KEY (tenant_id, run_id) REFERENCES ursitoare.run (tenant_id, run_id)
) PARTITION BY RANGE (created_at);
COMMENT ON TABLE ursitoare.llm_call IS 'partition: month';
CREATE TABLE ursitoare.llm_call_default PARTITION OF ursitoare.llm_call DEFAULT;
CREATE INDEX llm_call_run_idx ON ursitoare.llm_call (tenant_id, run_id, created_at, call_id COLLATE "C");
CREATE INDEX llm_call_family_idx ON ursitoare.llm_call (tenant_id, lineage_id, node_id, effect_seq, turn, attempt, generation);
ALTER TABLE ursitoare.llm_call ENABLE ROW LEVEL SECURITY;
ALTER TABLE ursitoare.llm_call FORCE ROW LEVEL SECURITY;
CREATE POLICY llm_call_isolation ON ursitoare.llm_call
  USING (tenant_id = current_setting('app.tenant_id', true))
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
GRANT SELECT, INSERT ON TABLE ursitoare.llm_call TO ursitoare_app;
GRANT UPDATE (state, request_digest, request_ref, response_ref, response_digest, snapshot_reported, input_tokens,
  output_tokens, cost_micros, currency, attempts, reissue_count, decision_id, error_code, updated_at)
  ON TABLE ursitoare.llm_call TO ursitoare_app;
CREATE FUNCTION ursitoare.llm_call_check_transition() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $fn$
BEGIN
  IF (OLD.state, NEW.state) NOT IN (
    ('sent', 'received'), ('sent', 'reissued'), ('sent', 'failed'),
    ('reissued', 'received'), ('reissued', 'reissued'), ('reissued', 'failed'),
    ('received', 'superseded'), ('failed', 'sent')) THEN
    RAISE EXCEPTION 'llm call transition is not allowed' USING ERRCODE = 'U6601';
  END IF;
  RETURN NEW;
END;
$fn$;
CREATE TRIGGER llm_call_transition BEFORE UPDATE ON ursitoare.llm_call
  FOR EACH ROW EXECUTE FUNCTION ursitoare.llm_call_check_transition();
