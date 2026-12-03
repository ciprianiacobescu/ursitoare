// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Api } from "../admin/shared.ts";
import type { ApiRequestError } from "../api/client.ts";

export function isRecord(_v: unknown): _v is Record<string, unknown> {
  throw new Error("not implemented");
}

export function member(_s: Record<string, unknown>, _k: string): unknown {
  throw new Error("not implemented");
}

export function str(_v: unknown, _min: number, _max: number): string | null {
  throw new Error("not implemented");
}

export function int(_v: unknown, _min: number, _max?: number): number | null {
  throw new Error("not implemented");
}

export function invalid(_what: string): ApiRequestError {
  throw new Error("not implemented");
}

export async function loadAll<T>(
  _api: Api<"get">,
  _path: string,
  _parse: (raw: unknown) => T | null,
  _what: string,
  _signal?: AbortSignal,
): Promise<readonly T[]> {
  throw new Error("not implemented");
}

export function checkKey(_key: string): void {
  throw new Error("not implemented");
}
