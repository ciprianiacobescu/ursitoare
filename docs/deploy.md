# Deploy the hobbyist stack

Six long-running containers (the engine, Postgres, Keycloak and the three Mintkey services) and a one-shot owner job, started from `deploy/compose.yaml`. Run every command from the repository root.

## Generate the secrets

This is the first command you run. It builds the engine image and writes the 15 secret files and `deploy/.env` into `deploy/`:

```sh
docker build -t ursitoare/ursitoare:local .
docker run --rm -v "$PWD/deploy:/out" ursitoare/ursitoare:local node src/cli/main.ts init-secrets --dir /out
```

The files are readable by their owner only and are never committed. Keep `deploy/secrets/` and `deploy/.env` together: the vault cannot be read without its `kek`.

The engine container runs as uid 1000 (`node`).

## Start the stack

```sh
docker compose -f deploy/compose.yaml up -d --build --wait
```

The owner job runs first: it creates the database roles, applies the schema, creates the tenant (named by `URSITOARE_TENANT_NAME`, default `Home`), registers the identity provider and the audit sink, and bootstraps the first administrator. It exits 0 and each step answers "unchanged" when run again. Then the engine starts once the Mintkey services are healthy.

To stop the stack:

```sh
docker compose -f deploy/compose.yaml down
```

## First sign-in

Open `http://127.0.0.1:8080` and sign in with the first user and password that `init-secrets` wrote to `deploy/.env` (`KC_URSITOARE_FIRST_USER` and `KC_URSITOARE_FIRST_PASSWORD`). Keycloak asks you to change the password and complete your profile, then you arrive as tenant admin of the tenant.

## Ports

The engine is published at `127.0.0.1:${URSITOARE_HTTP_PORT:-8080}` and Keycloak at `127.0.0.1:${KEYCLOAK_HTTP_PORT:-8180}`. Both bind the loopback address only. To move them, set `URSITOARE_HTTP_PORT` and `KEYCLOAK_HTTP_PORT` in `deploy/.env`; the public base URL, the issuer, the redirect and the post-logout URIs follow. The vault, the broker, the proxy and the engine's internal port 8090 are not published.

Changing a port after the first start needs the client's redirect URIs updated in the Keycloak admin console; the old identity-provider row stays.

## Networks and egress

`app` (Postgres, Keycloak, the engine, the owner job) and `mintkey` (the three Mintkey services, the engine) are internal networks. `front` and `egress` are ordinary bridges. Only `mintkey-proxy` is on `egress`, and it shares no network with Postgres.

The engine and Keycloak sit on `front` so that they can publish a port, and `front` is not internal: with the proxy they are the three services that can reach beyond the host, so at the network layer they can open outbound connections. The engine's code sends requests only through its gateway; this is a statement of the network layer, not a firewall.

For the stronger claim, that only the proxy leaves the host, there are two ways: a host firewall rule that drops outbound traffic from the engine and Keycloak containers, or a reverse proxy on the host that publishes the ports while the engine and Keycloak stay off `front`.

The secrets are mounted as files; `docker inspect` on the keycloak container shows them as environment values, because Keycloak reads its settings from `.env`.

## LAN and TLS

There is no TLS profile. To reach the stack from other machines, put a reverse proxy on the host in front of both ports and write an overlay that moves the URLs to its names. Save it as `deploy/compose.lan.yaml`:

```yaml
services:
  ursitoare:
    environment:
      URSITOARE_PUBLIC_BASE_URL: https://ursitoare.example.lan
      URSITOARE_OIDC_ISSUER: https://login.example.lan/realms/ursitoare
  keycloak:
    environment:
      KC_HOSTNAME: https://login.example.lan
      KC_PROXY_HEADERS: xforwarded
  owner-job:
    environment:
      OWNER_JOB_ISSUER: https://login.example.lan/realms/ursitoare
```

Start with both files:

```sh
docker compose -f deploy/compose.yaml -f deploy/compose.lan.yaml up -d --build --wait
```

## Bring your own identity provider

To use an existing provider, set `EXTERNAL_OIDC_ISSUER`, `EXTERNAL_OIDC_CLIENT_ID` (default `ursitoare-engine`) and `EXTERNAL_OIDC_ORGANIZATION` in `deploy/.env`, then start with the overlay, which removes Keycloak:

```sh
docker compose -f deploy/compose.yaml -f deploy/compose.idp-external.yaml up -d --build --wait
```

The engine routes a sign-in by issuer and the `organization` claim, so your provider must put a one-entry `organization` alias array and a `groups` claim of plain names in the ID token; put its client secret in `deploy/secrets/oidc_client_secret`.
