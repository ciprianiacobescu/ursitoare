ALTER TABLE ursitoare.step_execution
  ADD COLUMN model_alias text CHECK (model_alias IS NULL OR char_length(model_alias) BETWEEN 1 AND 64),
  ADD COLUMN snapshot_resolved text CHECK (snapshot_resolved IS NULL OR char_length(snapshot_resolved) BETWEEN 1 AND 128),
  ADD COLUMN snapshot_reported text CHECK (snapshot_reported IS NULL OR char_length(snapshot_reported) BETWEEN 1 AND 128),
  ADD COLUMN cost_micros bigint CHECK (cost_micros IS NULL OR cost_micros >= 0),
  ADD COLUMN currency text CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$');
GRANT UPDATE (model_alias, snapshot_resolved, snapshot_reported, cost_micros, currency) ON TABLE ursitoare.step_execution TO ursitoare_app;
