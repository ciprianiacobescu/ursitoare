// The committed compose file and its rules, read as text by the deploy tests.
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse } from "yaml";
import type { ScalarTag } from "yaml";

const REPO_ROOT = resolve(import.meta.dirname, "..", "..");

export const COMPOSE_PATH: string = "deploy/compose.yaml";

export const STACK_SERVICES: readonly string[] = [
  "ursitoare",
  "postgres",
  "keycloak",
  "mintkey-broker",
  "mintkey-proxy",
  "mintkey-vault",
];

export const ONE_SHOT_SERVICES: readonly string[] = ["owner-job"];

export const STACK_LIMITS: Readonly<Record<string, string>> = {
  ursitoare: "512m",
  postgres: "512m",
  keycloak: "768m",
  "mintkey-broker": "128m",
  "mintkey-proxy": "128m",
  "mintkey-vault": "320m",
};

export const MINTKEY_DIGESTS: Readonly<Record<string, string>> = {
  keycloak: "sha256:3f3c5f8e03c614774b4bd9173b88391fefa4153bfc010d8012d59ad825377332",
  "mintkey-broker": "sha256:f38871ef0555d5c3213de5d562f57b51de817b606a5b1005d43e5aad53ad0e5d",
  "mintkey-proxy": "sha256:290571d9f98d155384367401fafb270de83d9fee4fa91f40594307f45b8c9305",
  "mintkey-vault": "sha256:45fd9f1c27f1b84016032508ef51f2e1abcf9af9292bfb8c7add544ff479eb35",
};

export const OWNER_JOB_STEPS: readonly string[] = [
  "db-roles",
  "db-prepare",
  "tenant-create",
  "tenant-idp",
  "tenant-sink",
  "admin bootstrap-admin",
];

const ENGINE_IMAGE = "ursitoare/ursitoare:local";
const POSTGRES_IMAGE =
  "postgres:18@sha256:c699303802144847d238196173655dbbecf7a96aeca1565f2b02eb671a1f0b6b";

const PINNED_IMAGES: Readonly<Record<string, string>> = {
  keycloak: `quay.io/keycloak/keycloak:26.8.1@${MINTKEY_DIGESTS.keycloak}`,
  "mintkey-broker": `ghcr.io/welikecode/mintkey-broker:sha-8766937@${MINTKEY_DIGESTS["mintkey-broker"]}`,
  "mintkey-proxy": `ghcr.io/welikecode/mintkey-proxy-plugin:sha-8766937@${MINTKEY_DIGESTS["mintkey-proxy"]}`,
  "mintkey-vault": `ghcr.io/welikecode/mintkey-vault-adapter:sha-8766937@${MINTKEY_DIGESTS["mintkey-vault"]}`,
};

const MINTKEY_SERVICES: readonly string[] = [
  "mintkey-broker",
  "mintkey-proxy",
  "mintkey-vault",
];

const GOMEMLIMITS: Readonly<Record<string, string>> = {
  "mintkey-broker": "100MiB",
  "mintkey-proxy": "100MiB",
  "mintkey-vault": "256MiB",
};

const GUARDED_KEYCLOAK_NAMES: readonly string[] = [
  "KC_URSITOARE_CLIENT_SECRET",
  "KC_URSITOARE_FIRST_USER",
  "KC_URSITOARE_FIRST_PASSWORD",
];

const TOP_LEVEL_VOLUMES: readonly string[] = [
  "pgdata",
  "vault-data",
  "broker-wal",
  "proxy-wal",
];

const SERVICE_VOLUMES: Readonly<Record<string, readonly string[]>> = {
  postgres: ["pgdata:/var/lib/postgresql", "./postgres/initdb:/docker-entrypoint-initdb.d:ro"],
  keycloak: ["./keycloak/import:/opt/keycloak/data/import:ro"],
  "mintkey-broker": ["broker-wal:/var/lib/mintkey"],
  "mintkey-proxy": ["proxy-wal:/var/lib/mintkey"],
  "mintkey-vault": ["vault-data:/var/lib/mintkey"],
};

const SERVICE_SECRETS: Readonly<Record<string, readonly string[]>> = {
  ursitoare: [
    "db_app_password",
    "engine_key",
    "oidc_client_secret",
    "mk_issue_token",
    "mk_vault_writer_token",
  ],
  "owner-job": [
    "db_app_password",
    "db_owner_password",
    "db_superuser_password",
    "mk_broker_token",
    "mk_proxy_token",
  ],
  postgres: ["db_keycloak_password", "db_superuser_password"],
};

const DEPENDENCIES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  ursitoare: {
    "owner-job": "service_completed_successfully",
    "mintkey-broker": "service_healthy",
    "mintkey-proxy": "service_healthy",
    "mintkey-vault": "service_healthy",
  },
  "owner-job": { postgres: "service_healthy" },
  keycloak: { postgres: "service_healthy" },
  "mintkey-proxy": {
    "mintkey-broker": "service_healthy",
    "mintkey-vault": "service_healthy",
  },
};

function tagged(name: string): ScalarTag {
  return {
    tag: name,
    resolve: (value: string) => ({ [name]: parse(value) }),
  };
}

export function readCompose(path?: string): unknown {
  const file = join(REPO_ROOT, path ?? COMPOSE_PATH);
  const text = readFileSync(file, "utf8");
  return parse(text, { customTags: [tagged("!reset"), tagged("!override")] }) as unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isMovingTag(image: string): boolean {
  if (image.includes("@sha256:")) return false;
  const withoutDigest = image.split("@")[0] ?? image;
  const lastSlash = withoutDigest.lastIndexOf("/");
  const lastColon = withoutDigest.lastIndexOf(":");
  if (lastColon <= lastSlash) return true;
  return withoutDigest.slice(lastColon + 1) === "latest";
}

function environmentProblems(
  name: string,
  environment: unknown,
  problems: string[],
): Record<string, unknown> {
  if (environment !== undefined && !isRecord(environment)) {
    problems.push(`${name}: environment must be a map`);
    return {};
  }
  return isRecord(environment) ? environment : {};
}

function imageProblems(name: string, service: Record<string, unknown>, problems: string[]): void {
  if (name === "postgres") {
    if (service.image !== POSTGRES_IMAGE) {
      problems.push("postgres: image is not postgres:18 pinned by a sha256 digest");
    }
    return;
  }
  if (name === "ursitoare" || name === "owner-job") {
    if (service.image !== ENGINE_IMAGE) {
      problems.push(`${name}: image is not ${ENGINE_IMAGE}`);
    }
    const build = service.build;
    if (
      !isRecord(build) ||
      build.context !== ".." ||
      build.dockerfile !== "Dockerfile"
    ) {
      problems.push(`${name}: build is not context .. and Dockerfile`);
    }
    return;
  }
  const expected = PINNED_IMAGES[name];
  if (expected === undefined) return;
  const image = service.image;
  if (image === expected) return;
  if (typeof image === "string" && isMovingTag(image)) {
    problems.push(`${name}: image uses a moving tag`);
  } else {
    problems.push(`${name}: image is not the pinned reference`);
  }
}

function longRunningProblems(
  name: string,
  service: Record<string, unknown>,
  problems: string[],
): void {
  if (Object.prototype.hasOwnProperty.call(service, "container_name")) {
    problems.push(`${name}: container_name is set`);
  }
  if (service.restart !== "unless-stopped") {
    problems.push(`${name}: restart is not unless-stopped`);
  }
  if (!isRecord(service.healthcheck)) {
    problems.push(`${name}: no healthcheck`);
  }
  const expectedLimit = STACK_LIMITS[name] ?? "";
  if (service.mem_limit !== expectedLimit) {
    problems.push(`${name}: mem_limit is ${String(service.mem_limit)}, expected ${expectedLimit}`);
  }
}

function keycloakProblems(
  environment: Record<string, unknown>,
  realmPlaceholders: readonly string[],
  problems: string[],
): void {
  for (const placeholder of realmPlaceholders) {
    if (!Object.prototype.hasOwnProperty.call(environment, placeholder)) {
      problems.push(`keycloak: environment lacks ${placeholder}`);
    }
  }
  for (const name of GUARDED_KEYCLOAK_NAMES) {
    const value = environment[name];
    const pattern = new RegExp(`^\\$\\{${name}:\\?[^}]+\\}$`);
    if (typeof value !== "string" || !pattern.test(value)) {
      problems.push(`keycloak: ${name} is not \${${name}:?message}`);
    }
  }
}

function guardedReferenceProblems(
  services: Record<string, unknown>,
  problems: string[],
): void {
  for (const [name, service] of Object.entries(services)) {
    if (!isRecord(service)) continue;
    const environment = service.environment;
    if (!isRecord(environment)) continue;
    for (const [variable, value] of Object.entries(environment)) {
      if (typeof value !== "string") continue;
      const pattern = /\$\{([A-Za-z_][A-Za-z0-9_]*)([^}]*)\}/g;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(value)) !== null) {
        const referenced = match[1];
        if (referenced === undefined || !GUARDED_KEYCLOAK_NAMES.includes(referenced)) continue;
        const suffix = match[2] ?? "";
        if (!suffix.startsWith(":?")) {
          problems.push(`${name}: ${variable} reads ${referenced} without :?`);
        }
      }
    }
  }
}

function volumeProblems(doc: Record<string, unknown>, problems: string[]): void {
  const volumes = isRecord(doc.volumes) ? doc.volumes : {};
  for (const name of TOP_LEVEL_VOLUMES) {
    if (!Object.prototype.hasOwnProperty.call(volumes, name)) {
      problems.push(`volumes: missing ${name}`);
    }
  }
  for (const name of Object.keys(volumes)) {
    if (!TOP_LEVEL_VOLUMES.includes(name)) {
      problems.push(`volumes: unexpected ${name}`);
    }
  }
}

function serviceVolumeProblems(
  services: Record<string, unknown>,
  problems: string[],
): void {
  for (const [name, mounts] of Object.entries(SERVICE_VOLUMES)) {
    const service = services[name];
    if (!isRecord(service)) continue;
    const mounted = Array.isArray(service.volumes) ? service.volumes : [];
    for (const mount of mounts) {
      if (!mounted.includes(mount)) {
        problems.push(`${name}: does not mount ${mount}`);
      }
    }
  }
}

function dependencyProblems(
  services: Record<string, unknown>,
  problems: string[],
): void {
  for (const [name, dependencies] of Object.entries(DEPENDENCIES)) {
    const service = services[name];
    if (!isRecord(service)) continue;
    const dependsOn = isRecord(service.depends_on) ? service.depends_on : {};
    for (const [dependency, condition] of Object.entries(dependencies)) {
      const entry = dependsOn[dependency];
      if (!isRecord(entry) || entry.condition !== condition) {
        problems.push(`${name}: depends_on ${dependency} is not ${condition}`);
      }
    }
  }
}

function postgresHealthcheckProblems(
  services: Record<string, unknown>,
  problems: string[],
): void {
  const service = services.postgres;
  if (!isRecord(service)) return;
  const healthcheck = isRecord(service.healthcheck) ? service.healthcheck : {};
  const test = Array.isArray(healthcheck.test) ? healthcheck.test : [];
  let usesHost = false;
  for (let index = 0; index < test.length - 1; index += 1) {
    if (test[index] === "-h" && test[index + 1] === "127.0.0.1") {
      usesHost = true;
      break;
    }
  }
  if (!usesHost) {
    problems.push("postgres: healthcheck does not use -h 127.0.0.1");
  }
}

const SERVICE_NETWORKS: Readonly<Record<string, readonly string[]>> = {
  ursitoare: ["front", "app", "mintkey"],
  postgres: ["app"],
  keycloak: ["front", "app"],
  "mintkey-broker": ["mintkey"],
  "mintkey-proxy": ["mintkey", "egress"],
  "mintkey-vault": ["mintkey"],
  "owner-job": ["app"],
};

const INTERNAL_NETWORKS: Readonly<Record<string, boolean>> = {
  front: false,
  egress: false,
  app: true,
  mintkey: true,
};

const SERVICE_PORTS: Readonly<Record<string, readonly string[]>> = {
  ursitoare: ["127.0.0.1:${URSITOARE_HTTP_PORT:-8080}:8080"],
  keycloak: ["127.0.0.1:${KEYCLOAK_HTTP_PORT:-8180}:8080"],
};

function networkProblems(
  doc: Record<string, unknown>,
  services: Record<string, unknown>,
  problems: string[],
): void {
  const networks = isRecord(doc.networks) ? doc.networks : {};
  for (const [name, internal] of Object.entries(INTERNAL_NETWORKS)) {
    const network = networks[name];
    const isInternal = isRecord(network) && network.internal === true;
    if (internal && !isInternal) problems.push(`networks: ${name} is not internal`);
    if (!internal && isInternal) problems.push(`networks: ${name} is internal`);
  }
  for (const [name, expected] of Object.entries(SERVICE_NETWORKS)) {
    const service = services[name];
    if (!isRecord(service)) continue;
    const declared = service.networks;
    const actual = Array.isArray(declared)
      ? declared.map((entry) => String(entry))
      : isRecord(declared)
        ? Object.keys(declared)
        : [];
    for (const network of actual) {
      if (!expected.includes(network)) {
        problems.push(`${name}: is on the unexpected network ${network}`);
      }
    }
    for (const network of expected) {
      if (!actual.includes(network)) problems.push(`${name}: is not on the network ${network}`);
    }
  }
  const proxy = services["mintkey-proxy"];
  if (isRecord(proxy) && isRecord(proxy.environment)) {
    for (const variable of Object.keys(proxy.environment)) {
      if (variable.includes("DATABASE")) {
        problems.push(`mintkey-proxy: has the database variable ${variable}`);
      }
    }
  }
}

function portProblems(services: Record<string, unknown>, problems: string[]): void {
  for (const name of [...STACK_SERVICES, ...ONE_SHOT_SERVICES]) {
    const service = services[name];
    if (!isRecord(service)) continue;
    const expected = SERVICE_PORTS[name] ?? [];
    const actual = Array.isArray(service.ports) ? service.ports.map((port) => String(port)) : [];
    for (const port of actual) {
      if (!expected.includes(port)) problems.push(`${name}: publishes ${port}`);
    }
    for (const port of expected) {
      if (!actual.includes(port)) problems.push(`${name}: does not publish ${port}`);
    }
  }
}

export function composeProblems(
  doc: unknown,
  opts: { realmPlaceholders: readonly string[]; secretFiles: readonly string[] },
): string[] {
  const problems: string[] = [];
  const record = isRecord(doc) ? doc : {};

  if (record.name !== "ursitoare") {
    problems.push("name: project name is not ursitoare");
  }

  const services = isRecord(record.services) ? record.services : {};
  const expectedServices = [...STACK_SERVICES, ...ONE_SHOT_SERVICES];

  for (const name of expectedServices) {
    if (!Object.prototype.hasOwnProperty.call(services, name)) {
      problems.push(`services: missing ${name}`);
    }
  }
  for (const name of Object.keys(services)) {
    if (!expectedServices.includes(name)) {
      problems.push(`services: unexpected ${name}`);
    }
  }

  const secrets = isRecord(record.secrets) ? record.secrets : {};
  if (isRecord(doc)) {
    for (const name of opts.secretFiles) {
      if (!Object.prototype.hasOwnProperty.call(secrets, name)) {
        problems.push(`secrets: ${name} is not declared`);
      }
    }
    for (const name of Object.keys(secrets)) {
      if (!opts.secretFiles.includes(name)) {
        problems.push(`secrets: ${name} is not a SECRET_FILES name`);
      } else {
        const entry = secrets[name];
        const file = isRecord(entry) ? entry.file : undefined;
        if (file !== `./secrets/${name}`) {
          problems.push(`secrets: ${name} is not file ./secrets/${name}`);
        }
      }
    }
  }

  for (const name of expectedServices) {
    const service = services[name];
    if (!isRecord(service)) continue;

    const environment = environmentProblems(name, service.environment, problems);
    imageProblems(name, service, problems);

    if (STACK_SERVICES.includes(name)) {
      longRunningProblems(name, service, problems);
    } else if (name === "owner-job" && service.restart !== "no") {
      problems.push("owner-job: restart is not no");
    }

    const goMemLimit = GOMEMLIMITS[name];
    if (goMemLimit !== undefined && environment.GOMEMLIMIT !== goMemLimit) {
      problems.push(
        `${name}: GOMEMLIMIT is ${String(environment.GOMEMLIMIT)}, expected ${goMemLimit}`,
      );
    }
    if (MINTKEY_SERVICES.includes(name) && environment.MINTKEY_ENV !== "production") {
      problems.push(`${name}: MINTKEY_ENV is not production`);
    }
    if (name === "ursitoare") {
      if (environment.URSITOARE_HOST !== "0.0.0.0") {
        problems.push("ursitoare: URSITOARE_HOST is not 0.0.0.0");
      }
      if (environment.URSITOARE_AUDIT_SINK !== "enabled") {
        problems.push("ursitoare: URSITOARE_AUDIT_SINK is not enabled");
      }
      for (const variable of Object.keys(environment)) {
        if (variable.startsWith("URSITOARE_DATABASE_OWNER_")) {
          problems.push(`ursitoare: holds the owner variable ${variable}`);
        } else if (variable.startsWith("URSITOARE_DATABASE_ADMIN_")) {
          problems.push(`ursitoare: holds the owner variable ${variable}`);
        } else if (
          variable.startsWith("URSITOARE_AUDIT_SINK_") &&
          variable.endsWith("_FILE")
        ) {
          problems.push(`ursitoare: holds the owner variable ${variable}`);
        }
      }
    }
    if (name === "keycloak") {
      keycloakProblems(environment, opts.realmPlaceholders, problems);
    }
    if (name === "owner-job") {
      if (!Object.prototype.hasOwnProperty.call(environment, "URSITOARE_DATABASE_URL")) {
        problems.push("owner-job: environment lacks URSITOARE_DATABASE_URL");
      }
      if (
        Object.prototype.hasOwnProperty.call(environment, "URSITOARE_DATABASE_PASSWORD_FILE") &&
        !Object.prototype.hasOwnProperty.call(environment, "URSITOARE_DATABASE_URL")
      ) {
        problems.push(
          "owner-job: URSITOARE_DATABASE_PASSWORD_FILE has no URSITOARE_DATABASE_URL",
        );
      }
    }

    const mounts = Array.isArray(service.secrets)
      ? service.secrets.map((value) => String(value))
      : [];
    const expectedMounts = SERVICE_SECRETS[name];
    for (const mount of mounts) {
      if (!Object.prototype.hasOwnProperty.call(secrets, mount)) {
        problems.push(`${name}: mounts the undeclared secret ${mount}`);
      } else if (expectedMounts !== undefined && !expectedMounts.includes(mount)) {
        problems.push(`${name}: mounts the unexpected secret ${mount}`);
      }
    }

    for (const [variable, value] of Object.entries(environment)) {
      if (typeof value !== "string") continue;
      const match = /^\/run\/secrets\/(.+)$/.exec(value);
      if (!match) continue;
      const secretName = match[1] as string;
      if (!mounts.includes(secretName)) {
        problems.push(
          `${name}: ${variable} reads /run/secrets/${secretName}, which the service does not mount`,
        );
      }
    }
  }

  guardedReferenceProblems(services, problems);
  volumeProblems(record, problems);
  serviceVolumeProblems(services, problems);
  dependencyProblems(services, problems);
  postgresHealthcheckProblems(services, problems);
  networkProblems(record, services, problems);
  portProblems(services, problems);

  return problems;
}

const CLI_CALL = "node src/cli/main.ts ";

export function ownerJobProblems(script: string): string[] {
  const problems: string[] = [];
  const lines = script.split("\n");
  if (lines[0] !== "#!/bin/sh") problems.push("owner-job: first line is not #!/bin/sh");

  const first = lines.slice(1).find((line) => line.trim() !== "" && !line.trim().startsWith("#"));
  if (first?.trim() !== "set -eu") problems.push("owner-job: first command is not set -eu");

  const calls = lines
    .filter((line) => line.includes(CLI_CALL))
    .map((line) => {
      const rest = line.slice(line.indexOf(CLI_CALL) + CLI_CALL.length);
      const words = rest.split(/\s+/).filter((word) => word.length > 0);
      const step = words[0] === "admin" ? words.slice(0, 2).join(" ") : (words[0] ?? "");
      return { step, rest };
    });
  const steps = calls.map((call) => call.step);
  if (steps.join("\n") !== OWNER_JOB_STEPS.join("\n")) {
    problems.push(`owner-job: steps are [${steps.join(", ")}], expected [${OWNER_JOB_STEPS.join(", ")}]`);
  }

  const lineOf = (step: string): string | undefined => calls.find((call) => call.step === step)?.rest;
  const names = (step: string, option: string): boolean =>
    new RegExp(`${option}\\s+"\\$OWNER_JOB_TENANT_NAME"`).test(lineOf(step) ?? "");
  for (const step of ["tenant-create", "tenant-idp", "tenant-sink"]) {
    if (!names(step, step === "tenant-create" ? "--name" : "--tenant-name")) {
      problems.push(`owner-job: ${step} does not name the tenant`);
    }
  }
  const idp = lineOf("tenant-idp") ?? "";
  if (!/--issuer\s/.test(idp) || !/--organization\s/.test(idp)) {
    problems.push("owner-job: tenant-idp lacks --issuer or --organization");
  }
  const bootstrap = lineOf("admin bootstrap-admin") ?? "";
  if (!/--issuer\s/.test(bootstrap)) problems.push("owner-job: bootstrap-admin does not pass --issuer");
  if (!/--tenant\s+"\$tenant_id"/.test(bootstrap)) {
    problems.push("owner-job: bootstrap-admin does not pass --tenant");
  }
  if (lines.some((line) => /\|\|\s*(true|:)\b|^\s*set\s+\+e/.test(line))) {
    problems.push("owner-job: a failure is ignored");
  }
  const last = [...lines].reverse().find((line) => line.trim() !== "");
  if (last?.trim() !== "exit 0") problems.push("owner-job: last command is not exit 0");
  return problems;
}

export function idpExternalProblems(base: unknown, overlay: unknown): string[] {
  const problems: string[] = [];
  const baseRecord = isRecord(base) ? base : {};
  const overlayRecord = isRecord(overlay) ? overlay : {};
  const overlayServices = isRecord(overlayRecord.services) ? overlayRecord.services : {};

  const keycloak = overlayServices.keycloak;
  if (
    !isRecord(keycloak) ||
    !Object.prototype.hasOwnProperty.call(keycloak, "!reset") ||
    keycloak["!reset"] !== null ||
    Object.keys(keycloak).length !== 1
  ) {
    problems.push("idp-external: keycloak is not removed");
  }

  const engine = isRecord(overlayServices.ursitoare) ? overlayServices.ursitoare : {};
  const engineEnvironment = isRecord(engine.environment) ? engine.environment : {};
  if (engineEnvironment.URSITOARE_OIDC_ISSUER !== "${EXTERNAL_OIDC_ISSUER}") {
    problems.push("idp-external: the engine's issuer is not EXTERNAL_OIDC_ISSUER");
  }
  if (engineEnvironment.URSITOARE_OIDC_BACKCHANNEL_URL !== "") {
    problems.push("idp-external: the engine keeps a back-channel");
  }
  if (
    engineEnvironment.URSITOARE_OIDC_CLIENT_ID !==
    "${EXTERNAL_OIDC_CLIENT_ID:-ursitoare-engine}"
  ) {
    problems.push("idp-external: the engine's client id is not EXTERNAL_OIDC_CLIENT_ID");
  }

  const ownerJob = isRecord(overlayServices["owner-job"]) ? overlayServices["owner-job"] : {};
  const ownerEnvironment = isRecord(ownerJob.environment) ? ownerJob.environment : {};
  if (ownerEnvironment.OWNER_JOB_ISSUER !== "${EXTERNAL_OIDC_ISSUER}") {
    problems.push("idp-external: the owner job's issuer is not EXTERNAL_OIDC_ISSUER");
  }
  if (ownerEnvironment.OWNER_JOB_ORGANIZATION !== "${EXTERNAL_OIDC_ORGANIZATION}") {
    problems.push("idp-external: the owner job's organization is not EXTERNAL_OIDC_ORGANIZATION");
  }

  const baseServices = isRecord(baseRecord.services) ? baseRecord.services : {};
  for (const service of Object.values(baseServices)) {
    if (!isRecord(service)) continue;
    const dependsOn = isRecord(service.depends_on) ? service.depends_on : {};
    if (Object.prototype.hasOwnProperty.call(dependsOn, "keycloak")) {
      problems.push("idp-external: ursitoare still depends on keycloak");
      break;
    }
  }

  return problems;
}

const REQUIRED_IGNORE_LINES: readonly string[] = [
  ".l4",
  ".stack-e2e",
  ".stack-out",
  "node_modules",
  "e2e",
  "test",
  "seed",
  "tools",
  "openspec",
  "docs",
  "deploy/secrets",
  "deploy/.env",
  ".env",
  "**/*.test.ts",
];

export function dockerfileProblems(dockerfile: string, dockerignore: string): string[] {
  const problems: string[] = [];
  const lines = dockerfile.split("\n");
  const fromLines = lines.filter((line) => /^FROM /.test(line));

  for (const fromLine of fromLines) {
    const match = fromLine.match(/^FROM\s+(\S+)/);
    const image = match?.[1] ?? "";
    if (image.startsWith("node:24-bookworm-slim") && !image.includes("@sha256:")) {
      if (!problems.includes("Dockerfile: base image node:24-bookworm-slim is not pinned by digest")) {
        problems.push("Dockerfile: base image node:24-bookworm-slim is not pinned by digest");
      }
    }
  }

  const stages: Record<string, string[]> = {};
  let current: string | null = null;
  for (const line of lines) {
    const stageMatch = line.match(/^FROM\s+\S+(?:\s+AS\s+(\S+))?\s*$/);
    if (stageMatch) {
      current = stageMatch[1] ?? null;
      if (current !== null) stages[current] = [];
      continue;
    }
    if (current !== null) {
      const bucket = stages[current];
      if (bucket !== undefined) bucket.push(line);
    }
  }

  const runtimeLines = stages.runtime ?? [];
  const depsLines = stages.deps ?? [];

  let runtimeCopiesTest = false;
  let runtimeCopiesDot = false;
  for (const line of runtimeLines) {
    const copyMatch = line.match(/^\s*COPY\b(.*)$/);
    if (!copyMatch) continue;
    const rest = copyMatch[1] ?? "";
    const pathTokens = rest.split(/\s+/).filter((token) => token.length > 0 && !token.startsWith("--"));
    if (pathTokens.some((token) => token === "test" || token === "./test" || token.startsWith("test/") || token.startsWith("./test/"))) {
      runtimeCopiesTest = true;
    }
    if (pathTokens.includes(".")) {
      runtimeCopiesDot = true;
    }
  }
  if (runtimeCopiesTest) problems.push("Dockerfile: the runtime stage copies test");
  if (runtimeCopiesDot) problems.push("Dockerfile: the runtime stage copies .");

  const hasUserNode = runtimeLines.some((line) => /^\s*USER\s+node\s*$/.test(line));
  if (!hasUserNode) problems.push("Dockerfile: the runtime user is root");

  const cmdExpected = 'CMD ["node", "src/main.ts"]';
  const hasCmd = runtimeLines.some((line) => line.trim() === cmdExpected);
  if (!hasCmd) problems.push('Dockerfile: the runtime CMD is not ["node", "src/main.ts"]');

  const depsInstallLines = depsLines.filter((line) => /pnpm install/.test(line));
  let missingFrozen = false;
  let missingProd = false;
  for (const line of depsInstallLines) {
    if (!line.includes("--frozen-lockfile")) missingFrozen = true;
    if (!line.includes("--prod")) missingProd = true;
  }
  if (depsInstallLines.length > 0) {
    if (missingFrozen) problems.push("Dockerfile: pnpm install without --frozen-lockfile");
    if (missingProd) problems.push("Dockerfile: the deps stage installs development dependencies");
  }

  const ignoreLines = dockerignore.split("\n").map((line) => line.trim());
  for (const line of ignoreLines) {
    if (line.startsWith("!")) {
      problems.push(`.dockerignore: ${line} re-includes a path`);
    }
  }
  for (const required of REQUIRED_IGNORE_LINES) {
    if (!ignoreLines.includes(required)) {
      problems.push(`.dockerignore: ${required} is not excluded`);
    }
  }

  return problems;
}

export function buildContext(dockerignore: string, paths: readonly string[]): string[] {
  const patterns = dockerignore
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"))
    .map((line) => {
      const neg = line.startsWith("!");
      const pat = neg ? line.slice(1).trim() : line;
      return { neg, pat };
    });

  function globToRegex(pattern: string): RegExp {
    const s = pattern.replace(/\*\*\//g, "\u0000");
    let re = "";
    for (let i = 0; i < s.length; i += 1) {
      const c = s[i] as string;
      if (c === "*") {
        if (s[i + 1] === "*") {
          re += ".*";
          i += 1;
        } else {
          re += "[^/]*";
        }
      } else if (c === "?") {
        re += "[^/]";
      } else if (/[.+^${}()|[\]\\]/.test(c)) {
        re += "\\" + c;
      } else {
        re += c;
      }
    }
    return new RegExp("^" + re.replaceAll("\u0000", "(.*/)?") + "$");
  }

  const compiled = patterns.map(({ neg, pat }) => {
    const dirOnly = pat.endsWith("/");
    const base = dirOnly ? pat.slice(0, -1) : pat;
    const stripped = base.startsWith("/") ? base.slice(1) : base;
    return { neg, dirOnly, re: globToRegex(stripped) };
  });

  function patternMatches(path: string, entry: { dirOnly: boolean; re: RegExp }): boolean {
    const candidates: string[] = [path];
    const parts = path.split("/");
    for (let i = 1; i < parts.length; i += 1) {
      candidates.push(parts.slice(0, i).join("/"));
    }
    for (const candidate of candidates) {
      if (entry.dirOnly && candidate === path) continue;
      if (entry.re.test(candidate)) return true;
    }
    return false;
  }

  const kept: string[] = [];
  for (const path of paths) {
    let ignored = false;
    for (const entry of compiled) {
      if (patternMatches(path, entry)) {
        ignored = !entry.neg;
      }
    }
    if (!ignored) kept.push(path);
  }
  return kept;
}
