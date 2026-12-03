// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import { fileURLToPath } from "node:url";

import type { Env, MainIo } from "./conformance.ts";

export const REAL_PROVIDER_LEGS: readonly ("openai_chat" | "ollama" | "anthropic")[] = [
  "openai_chat",
  "ollama",
  "anthropic",
];

export interface LegConfig {
  origin: string;
  model: string;
  local?: boolean;
}

export interface RealProviderTarget {
  brokerUrl: string;
  proxyUrl: string;
  vaultUrl: string;
  brokerServiceToken: string;
  vaultAdmin: { identity: string; token: string };
}

export interface RealProviderDeps {
  target?: RealProviderTarget;
}

export function legProblems(_config: unknown): string[] {
  throw new Error("not implemented");
}

export async function realProviderMain(
  _argv: readonly string[],
  _env: Env,
  _io: MainIo,
  _deps?: RealProviderDeps,
): Promise<number> {
  throw new Error("not implemented");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const code = await realProviderMain(process.argv.slice(2), process.env, {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  });
  process.exit(code);
}
