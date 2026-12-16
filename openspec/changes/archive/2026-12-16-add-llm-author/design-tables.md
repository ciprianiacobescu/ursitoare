## Tables

Run as written on embedded Postgres (Node 24.22.2): `checkTenancyCatalog` answered `[]` and each refusal of scenario "The migration constrains both tables" gave its code. Row security and grants follow `0260_block_registry.sql`.

```sql
-- src/db/migrations/0720_llm_author.sql
CREATE TABLE ursitoare.author_request (
  tenant_id text NOT NULL REFERENCES ursitoare.tenant (tenant_id),
  request_id text NOT NULL CHECK (request_id ~ '^author_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  flow_id text NOT NULL,
  requested_by text NOT NULL,
  actor_chain text[] NOT NULL CONSTRAINT author_request_chain_form CHECK (cardinality(actor_chain) = 2 AND actor_chain[2] = 'llm-author' AND actor_chain[1] = requested_by),
  description text NOT NULL CHECK (char_length(description) BETWEEN 1 AND 8000),
  description_digest text NOT NULL CHECK (description_digest ~ '^sha256:[0-9a-f]{64}$'),
  model_alias text NOT NULL CHECK (model_alias ~ '^[a-z][a-z0-9_-]{0,63}$'),
  base_hash text,
  state text NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'converged', 'exhausted', 'ended')),
  end_reason text CHECK (end_reason IN ('clean', 'cap', 'denied', 'provider_error')),
  round_count integer NOT NULL DEFAULT 0 CHECK (round_count BETWEEN 0 AND 5),
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, request_id),
  FOREIGN KEY (tenant_id, flow_id) REFERENCES ursitoare.flow (tenant_id, flow_id),
  FOREIGN KEY (tenant_id, requested_by) REFERENCES ursitoare."user" (tenant_id, user_id),
  FOREIGN KEY (tenant_id, base_hash) REFERENCES ursitoare.flow_version (tenant_id, content_hash),
  CONSTRAINT author_request_state_form CHECK ((state = 'open' AND end_reason IS NULL) OR (state = 'converged' AND end_reason = 'clean')
    OR (state = 'exhausted' AND end_reason = 'cap') OR (state = 'ended' AND end_reason IN ('denied', 'provider_error'))));
CREATE TABLE ursitoare.author_round (
  tenant_id text NOT NULL,
  request_id text NOT NULL,
  round_no integer NOT NULL CHECK (round_no BETWEEN 1 AND 5),
  state text NOT NULL DEFAULT 'running' CHECK (state IN ('running', 'done')),
  outcome text CHECK (outcome IN ('clean', 'errors', 'denied', 'provider_error', 'abandoned')),
  version_hash text,
  provider_id text,
  model_alias text NOT NULL,
  snapshot_resolved text,
  call_id text CHECK (call_id ~ '^[A-Za-z0-9._:-]{1,512}$'),
  request_digest text CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  input_tokens integer CHECK (input_tokens >= 0),
  output_tokens integer CHECK (output_tokens >= 0),
  cost_micros bigint CHECK (cost_micros >= 0),
  currency text CHECK (currency ~ '^[A-Z]{3}$'),
  decision_id text,
  error_code text CHECK (error_code ~ '^[A-Z][A-Z0-9_]{0,63}$'),
  findings jsonb CHECK (jsonb_typeof(findings) = 'object'),
  started_at timestamptz NOT NULL,
  ended_at timestamptz,
  PRIMARY KEY (tenant_id, request_id, round_no),
  FOREIGN KEY (tenant_id, request_id) REFERENCES ursitoare.author_request (tenant_id, request_id),
  FOREIGN KEY (tenant_id, version_hash) REFERENCES ursitoare.flow_version (tenant_id, content_hash),
  CONSTRAINT author_round_done_form CHECK ((state = 'done') = (outcome IS NOT NULL) AND (state = 'done') = (ended_at IS NOT NULL)));
ALTER TABLE ursitoare.author_request ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY author_request_isolation ON ursitoare.author_request
  USING (tenant_id = current_setting('app.tenant_id', true))
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
ALTER TABLE ursitoare.author_round ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY author_round_isolation ON ursitoare.author_round
  USING (tenant_id = current_setting('app.tenant_id', true))
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
GRANT SELECT, INSERT ON TABLE ursitoare.author_request, ursitoare.author_round TO ursitoare_app;
GRANT UPDATE (state, end_reason, round_count, updated_at) ON TABLE ursitoare.author_request TO ursitoare_app;
GRANT UPDATE (state, outcome, version_hash, provider_id, snapshot_resolved, call_id, request_digest, input_tokens, output_tokens, cost_micros, currency, decision_id, error_code, findings, ended_at) ON TABLE ursitoare.author_round TO ursitoare_app;
```

`version_hash` is null when nothing was saved (an unusable reply, a flow name that is not the flow id, a denial, a failure). `request_digest` is the call's body digest (lowercase hex sha256), filled by `add-author-rounds`. `findings` is `{ errors, warnings, lint, capabilities, truncated, created }`: three `AuthorFinding` lists cut at 200, the capabilities or `null`, whether a list was cut, and whether the round created its version (a replay needs it). The raw reply is not stored: the next round's assistant message is the saved version's text.

## Audit

Actor `{ kind: "user", id: <userId> }`; a key with `token` is refused, so usage keys are `usageIn` and `usageOut`.

| Event | Target | Payload |
|---|---|---|
| `author.request_created` | `{ kind: "author_request", id: <requestId> }` | `{ flowId, modelAlias, baseHash, descriptionDigest, actorChain: [<userId>, "llm-author"] }` |
| `author.round_completed` | same | `{ flowId, round, outcome, versionHash, modelAlias, decisionId, usageIn, usageOut, costMicros, currency, errorCode, actorChain }` |
