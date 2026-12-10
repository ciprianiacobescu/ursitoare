ALTER TABLE ursitoare.llm_provider ADD COLUMN base_path text;
ALTER TABLE ursitoare.llm_provider ADD CONSTRAINT llm_provider_base_path_check
  CHECK (base_path IS NULL OR (base_path ~ '^(/[A-Za-z0-9._~-]+)+$' AND length(base_path) <= 128 AND base_path !~ '(^|/)\.\.?(/|$)'));
