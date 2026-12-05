# engine-config Specification

## Purpose
The typed engine configuration every Ursitoare unit reads: `URSITOARE_*` variables parsed once into an `AppConfig`, secrets taken only from files, and a refusal to start on a bad value or a secret placed in the environment.

## Requirements

### Requirement: Typed configuration from the environment
`loadConfig(env, readSecret?)` SHALL return an `AppConfig` from `URSITOARE_*` variables, default every unset or empty one, ignore unknown ones, and throw `ConfigError` `CONFIG_INVALID` (naming the variable, never its value) for a bad value or a non-empty secret-shaped variable (`PGPASSWORD`, `PGPASSFILE`, or a `URSITOARE_*` name ending in `PASSWORD`, `SECRET`, `TOKEN` or `KEY`, not `_FILE`).

#### Scenario: Defaults
- **WHEN** `loadConfig({})` is called
- **THEN** the result has `role` `"all"`, `host` `"127.0.0.1"`, `port` `8080`, `logLevel` `"info"`, `publicBaseUrl` `"http://127.0.0.1:8080"`, `webDist` `null`, `shutdownDrainMs` `10000`, `engineKey` `null` and `database` `{ app: null, owner: null }`

#### Scenario: Values from the environment
- **WHEN** the env sets `URSITOARE_PORT=9090`, `URSITOARE_HOST=0.0.0.0`, `URSITOARE_LOG_LEVEL=debug`, `URSITOARE_ROLE=api`, `URSITOARE_WEB_DIST=/srv/web`, `URSITOARE_SHUTDOWN_DRAIN_MS=2500` and `URSITOARE_PUBLIC_BASE_URL=https://ursitoare.example.com/`
- **THEN** the result carries those values and `publicBaseUrl` is `"https://ursitoare.example.com"`; with only `URSITOARE_PORT=9090` it is `"http://127.0.0.1:9090"`; an empty `URSITOARE_PORT=""` or an unknown `URSITOARE_NO_SUCH_SETTING` changes nothing

#### Scenario: Bad values are refused without echoing them
- **WHEN** one of these is set: `URSITOARE_PORT` to `"0"`, `"70000"`, `"abc"` or `"80.5"`; `URSITOARE_LOG_LEVEL=verbose`; `URSITOARE_ROLE=boss`; `URSITOARE_HOST` to `"bad host"` or `"http://h"`; `URSITOARE_SHUTDOWN_DRAIN_MS` to `"0"`, `"300001"`, `"1e3"`, `" 5"` or `"+5"`; `URSITOARE_PUBLIC_BASE_URL` to `"ftp://x"` or `"https://u:pw@x.example/"`
- **THEN** `loadConfig` throws `ConfigError` `CONFIG_INVALID` with that `variable` and no offending value in the `message`

#### Scenario: A secret placed in the environment is refused
- **WHEN** the env holds `URSITOARE_ENGINE_KEY=abc123`, `URSITOARE_DATABASE_PASSWORD=pw-y`, `URSITOARE_FOO_TOKEN=x`, `PGPASSWORD=pw-x` or `PGPASSFILE=/home/u/.pgpass`
- **THEN** `loadConfig` throws `CONFIG_INVALID` with that `variable` and none of `abc123`, `pw-y`, `pw-x` or the path in the message; each name set to `""` changes nothing

### Requirement: Secrets only from files
`loadConfig` SHALL read secrets only from the files named by `*_FILE` variables through `readSecret`, refuse a missing, unreadable or empty file with `CONFIG_SECRET_EMPTY`, accept an engine key only as at least 64 hex characters or base64 of at least 32 bytes (`CONFIG_INVALID` otherwise), and hold each value in a `Secret` that never shows it to JSON, `String()` or `util.inspect`.

#### Scenario: Engine key loaded
- **WHEN** `URSITOARE_ENGINE_KEY_FILE=/run/secrets/engine_key` and `readSecret` returns 64 hex characters (`"9f".repeat(32)`) plus `"\n"`, or `Buffer.alloc(32, 7).toString("base64")`
- **THEN** `config.engineKey.reveal()` is that text without the newline and `readSecret` was called once with that path

#### Scenario: Empty, missing or weak engine key refuses start
- **WHEN** `readSecret` returns `""`, `"\n"` or `"  \n"`, throws, returns `"k".repeat(32)`, or returns `"a".repeat(63)`
- **THEN** `loadConfig` throws `CONFIG_SECRET_EMPTY` for the first four cases (message without the thrown error's text) and `CONFIG_INVALID` for the last two, with `variable` `"URSITOARE_ENGINE_KEY_FILE"`

#### Scenario: No secret byte leaves the config object
- **WHEN** a config is loaded with an engine key of 64 hex characters (`"ab12".repeat(16)`) and a database password `"pw-Zq7"`
- **THEN** `JSON.stringify(config)`, `util.inspect(config, { depth: null })` and `String(config.engineKey)` contain neither value, while `config.database.app.password.reveal()` returns `"pw-Zq7"`

#### Scenario: Database settings
- **WHEN** `URSITOARE_DATABASE_URL=postgres://ursitoare_app@db.internal:5432/ursitoare` (or the same with the scheme `postgresql:` and `?sslmode=verify-full`) and `URSITOARE_DATABASE_PASSWORD_FILE` are set, with or without the `URSITOARE_DATABASE_OWNER_URL` and `_OWNER_PASSWORD_FILE` pair
- **THEN** `database.app` is `{ url, password }` (URL unchanged, password a `Secret`), `database.owner` is parsed the same way and is `null` when unset, and a URL without a password file gives `password` `null`

#### Scenario: Bad database settings
- **WHEN** the URL is `postgres://u:pw@h/db`, `postgres://u@h/db?password=x`, `postgres://u@h/db?sslmode=require`, `postgres://u@h/db?application_name=x` or `mysql://u@h/db`; or a password file is set without its URL, for the app pair and the owner pair
- **THEN** a bad URL gives `CONFIG_INVALID` with `variable` the URL variable and no `pw` in the message; a password file without its URL gives `CONFIG_INVALID` with `variable` the password-file variable (`URSITOARE_DATABASE_PASSWORD_FILE` or `URSITOARE_DATABASE_OWNER_PASSWORD_FILE`) and message `<variable>: set only together with <URL variable>`; an empty password file with a valid URL gives `CONFIG_SECRET_EMPTY` with that `variable`

### Requirement: The egress configuration is optional and read from URSITOARE_EGRESS_ variables
`loadConfig` SHALL add `egress` to the `AppConfig` only when one of the variables `URSITOARE_EGRESS_` `BROKER_URL`, `PROXY_URL`, `BROKER_TOKEN_FILE`, `AGENT_ID`, `VAULT_URL`, `VAULT_IDENTITY`, `VAULT_TOKEN_FILE` is non-empty. `loadEgressConfig` SHALL then require the first three, accept http or https URLs without credentials, query or fragment (a path for the broker and proxy, none for the vault) minus trailing slashes, default `AGENT_ID` to `ursitoare-engine`, require all three vault variables or none, read each token only from its file into a `Secret` (after the one trailing newline is dropped, 1 to 4096 characters of `\x21-\x7e`, else `CONFIG_INVALID` naming the variable, because the token becomes a header value and Node's `fetch` echoes a refused value in its error), and throw the first failing check as `ConfigError` `CONFIG_INVALID` (naming the variable, never its value) or, for a missing, unreadable or blank token file, `CONFIG_SECRET_EMPTY`. After those checks it SHALL read the optional `URSITOARE_EGRESS_STREAM_MAX_BYTES`: unset or empty gives a config without an own `streamMaxBytes` key, a value of decimal digits only that is an integer from 1048576 to 67108864 gives `streamMaxBytes` as that number, and anything else (a sign, a space, an exponent, a fraction, a hex form, a value out of range) throws `CONFIG_INVALID` naming the variable with the reason `must be an integer from 1048576 to 67108864`. The variable SHALL NOT switch egress on, so set alone it changes nothing and is not read.

#### Scenario: A complete egress configuration loads and an absent one leaves no key
- **WHEN** `loadConfig` runs on rows L1 to L6 of test-plan.md § Config with a map-backed `SecretReader`
- **THEN** L1 and L2 give a config without an own `egress` key and `loadEgressConfig({}, reader)` is `undefined` with no read; L3 gives `brokerUrl` `http://broker.internal:8081`, `agentId` `ursitoare-engine`, `vault` `null` and token `bt-secret-4d2a` after one read; L4 gives `agentId` `eng:1` and the vault `svcid_ursitoare_admin` with token `vt-secret-6c3e` after two reads, neither secret in `JSON.stringify` or `util.inspect`; L5 drops trailing slashes; L6 loads a token of 4096 characters

#### Scenario: An incomplete or malformed egress configuration is refused
- **WHEN** `loadConfig` runs on rows E1 to E19 of test-plan.md § Config
- **THEN** each throws a `ConfigError` with the code, `variable` and reason of its row (E4 by the existing secret rule, E16 showing that the first failing check wins, E17 to E19 the token files with a line break, a NUL, a space, a non-ASCII or an over-long token), and no message holds `u:p` or `bt-secret-4d2a`

#### Scenario: The stream cap variable is read as a bounded integer and absent when unset
- **WHEN** `loadConfig` and `loadEgressConfig` run on rows V1 to V7 of test-plan.md § Config
- **THEN** V1 to V5 (`2097152`, `1048576`, `67108864`, `8388608`, `01048576`) give `streamMaxBytes` 2097152, 1048576, 67108864, 8388608 and 1048576, the egress keys being exactly `agentId`, `brokerToken`, `brokerUrl`, `proxyUrl`, `streamMaxBytes` and `vault`; V6 (unset) and V7 (empty) give no own `streamMaxBytes` key and the five other keys; `loadEgressConfig` on V1 gives 2097152

#### Scenario: A stream cap outside the range is refused and the variable alone switches nothing on
- **WHEN** `loadConfig` runs on rows R1 to R13 and O1 to O5 of test-plan.md § Config
- **THEN** each R value (`1048575`, `67108865`, `8e6`, `abc`, ` 2097152`, `2097152 `, `+2097152`, `2097152.0`, `-1`, `0`, `99999999999999999999`, `0x200000`, `2_097_152`) throws `CONFIG_INVALID` with `variable` `URSITOARE_EGRESS_STREAM_MAX_BYTES` and message `URSITOARE_EGRESS_STREAM_MAX_BYTES: must be an integer from 1048576 to 67108864`; O1 and O2 (the variable alone, `2097152` and `abc`) give a config without an `egress` key and no secret read, and `loadEgressConfig` gives `undefined`; with `abc` set, O3 (`PROXY_URL` `ftp://p`) fails on `URSITOARE_EGRESS_PROXY_URL`, O4 (a missing broker token file) throws `CONFIG_SECRET_EMPTY` on `URSITOARE_EGRESS_BROKER_TOKEN_FILE`, and O5 (every other variable valid) fails on the cap

### Requirement: The audit sink is enabled by one variable and the engine holds no token
`loadAuditSinkConfig(env, base)` SHALL return `undefined` when `URSITOARE_AUDIT_SINK` is unset or empty, `{ enabled: true }` when it is exactly `enabled` and `base.database.app` is not `null`, and otherwise throw `ConfigError` `CONFIG_INVALID` naming `URSITOARE_AUDIT_SINK`: `must be enabled or unset` for any other value (a bad value wins over a missing database), `requires URSITOARE_DATABASE_URL` for `enabled` without an app database. `loadConfig` SHALL add `auditSink` to the `AppConfig` only when `loadAuditSinkConfig` returned a value. The engine SHALL read no sink token: no `AuditSinkConfig` member, no variable and no secret read holds one, and `URSITOARE_AUDIT_SINK_BROKER_TOKEN_FILE` and `URSITOARE_AUDIT_SINK_PROXY_TOKEN_FILE` stay variables of the owner command `tenant-sink`, never of `loadConfig`.

#### Scenario: Enabled, unset and refused values
- **WHEN** `loadConfig` runs on rows A1 to A5 of test-plan.md § Config with a recording `SecretReader` that throws, and `loadAuditSinkConfig` runs on `({ URSITOARE_AUDIT_SINK: "enabled" }, { database: { app: {} } })` and on `({}, { database: { app: null } })`
- **THEN** A1 and A2 give a config whose own keys are exactly `database`, `engineKey`, `host`, `internalPort`, `logLevel`, `port`, `publicBaseUrl`, `role`, `shutdownDrainMs`, `webDist` (no `auditSink`); A3 adds `auditSink` equal to `{ enabled: true }` and nothing else; A4 (`Enabled`, `true`, `1`, `disabled`, ` enabled`) and A5b throw `CONFIG_INVALID` with `variable` `URSITOARE_AUDIT_SINK` and message `URSITOARE_AUDIT_SINK: must be enabled or unset`; A5 throws with message `URSITOARE_AUDIT_SINK: requires URSITOARE_DATABASE_URL`; the direct calls return `{ enabled: true }` and `undefined`; the reader is never called

#### Scenario: The engine reads no token file
- **WHEN** `loadConfig` runs on row A6 (the sink enabled, an app database, both `URSITOARE_AUDIT_SINK_*_TOKEN_FILE` variables set to `/nonexistent/broker` and `/nonexistent/proxy`) and on row A7 (`URSITOARE_AUDIT_SINK_BROKER_TOKEN` set to `abc123`)
- **THEN** A6 resolves with `auditSink` equal to `{ enabled: true }`, the reader's recorded calls are `[]`, and `JSON.stringify` of the whole config holds neither `/nonexistent` nor `TOKEN`; A7 throws `CONFIG_INVALID` with `variable` `URSITOARE_AUDIT_SINK_BROKER_TOKEN` and message `URSITOARE_AUDIT_SINK_BROKER_TOKEN: secrets are read only from files; set URSITOARE_AUDIT_SINK_BROKER_TOKEN_FILE` (the existing rule), with no `abc123` in it
