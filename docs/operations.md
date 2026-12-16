# Operate the hobbyist stack

Run every command from the repository root.

## Back up

A backup holds the secrets `kek`, `signing_seed` and `engine_key`, the `deploy/.env` file, the volume `ursitoare_vault-data`, and the databases `ursitoare` and `keycloak`. Back up the broker and proxy write-ahead logs too, `ursitoare_broker-wal` and `ursitoare_proxy-wal`, if you want in-flight audit events.

```sh
docker compose -f deploy/compose.yaml exec -T postgres pg_dump -U ursitoare -d ursitoare > ursitoare.sql
docker compose -f deploy/compose.yaml exec -T postgres pg_dump -U keycloak -d keycloak > keycloak.sql
```

Copy `deploy/secrets/`, `deploy/.env` and the named volumes to your backup target.

## Restore

No automated test exercises a restore. Keep `deploy/secrets/` and `deploy/.env` together: the vault cannot be read without its `kek`. Never run init-secrets against an existing vault volume with new files; it overwrites the key material and locks you out.

To restore a database:

```sh
docker compose -f deploy/compose.yaml exec -T postgres pg_restore -U ursitoare -d ursitoare < ursitoare.sql
```

## Upgrade

Pull the new image or rebuild, then restart:

```sh
docker compose -f deploy/compose.yaml up -d --build --wait
```

The owner job re-applies the schema and the role passwords on every start; existing data is preserved. A second `up` reports each step as `present`, `0 applied`, `unchanged` or `exists`.

To name the model alias the LLM author uses, set `URSITOARE_AUTHOR_MODEL_ALIAS` (lowercase letters, digits, `_` and `-`, at most 64 characters); when it is unset the alias is `author`.

## Change a live realm

Keycloak imports the realm file only when realm `ursitoare` does not exist. To change a live realm, edit it through the Keycloak admin console, not the import file. The owner job re-applies role passwords.

## Rotate a credential

`kek`, `signing_seed` and `engine_key` have no rotation procedure in this release. The owner job sets both role passwords from the files at every start, so a file edited without the database changes the database password. Rotate the database role passwords by editing their secret files and restarting the owner job; the tenant and sink tokens by re-running `tenant-sink`.
```sh
docker compose -f deploy/compose.yaml run --rm owner-job
```
