// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { TenantContext } from "../../../src/tenancy/index.ts";
import type { FakeLlm } from "../fake-llm/index.ts";
import type { TestDatabase } from "../pg.ts";

export interface AuthorRig {
  db: TestDatabase;
  a: TenantContext;
  fake: FakeLlm;
  users: Readonly<Record<"alice" | "bob" | "carol" | "dave", string>>;
  post(
    who: string,
    url: string,
    body: unknown,
    headers?: Record<string, string>,
  ): Promise<{ status: number; headers: Record<string, string>; body: unknown }>;
  deploy(cedar?: string): Promise<void>;
  advance(ms: number): void;
  close(): Promise<void>;
}

export function startAuthorRig(_opts?: {
  llm?: boolean;
  authorAlias?: string | null;
  blockCount?: number;
  blockProps?: number;
}): Promise<AuthorRig> {
  throw new Error("not implemented");
}
