import type { Env } from "./config.ts";
import { ConfigError } from "./errors.ts";

const NAME = "URSITOARE_AUTHOR_MODEL_ALIAS";

export function loadAuthorConfig(env: Env): { modelAlias: string } | undefined {
  const value = env[NAME];
  if (value === undefined || value.length === 0) return undefined;
  if (!/^[a-z][a-z0-9_-]{0,63}$/.test(value)) {
    throw new ConfigError("CONFIG_INVALID", NAME, "must match ^[a-z][a-z0-9_-]{0,63}$");
  }
  return { modelAlias: value };
}
