import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import type { Flow } from "../authoring/index.ts";
import {
  FLOW_ERROR_CODES,
  FLOW_RESERVED_CODES,
  FLOW_WARNING_CODES,
} from "../authoring/index.ts";
import { loadTestFlow } from "../../test/support/catalogue/flows.ts";
import type { LintFinding, LintInput, LintTargets } from "./lint.ts";

type Attempt<T> = T | { threw: string };

function attempt<T>(call: () => T): Attempt<T> {
  try {
    return call();
  } catch (error) {
    return { threw: error instanceof Error ? error.message : String(error) };
  }
}

interface Surface {
  readonly LINT_CODES?: readonly string[];
  readonly lintFlow?: (flow: Flow, input: LintInput) => LintFinding[];
  readonly lintTargets?: (flow: Flow) => LintTargets;
}

async function loadSurface(): Promise<Surface> {
  try {
    const specifier = "./index.ts";
    const mod: unknown = await import(specifier);
    return mod as Surface;
  } catch {
    return {};
  }
}

function readSource(specifier: string): string {
  try {
    return readFileSync(new URL(specifier, import.meta.url), "utf8");
  } catch {
    return "";
  }
}

function specifiers(source: string): string[] {
  const found = new Set<string>();
  const re = /(?:from\s+|\bimport\s*\(\s*|\bimport\s+)["']([^"']+)["']/g;
  for (const match of source.matchAll(re)) {
    if (match[1] !== undefined) found.add(match[1]);
  }
  return [...found].sort();
}

function flowOf(nodes: Record<string, unknown>): Flow {
  return { nodes } as unknown as Flow;
}

function blk(uses: unknown): Record<string, unknown> {
  return { kind: "block", uses, with: {} };
}

function ng(node: string, uses: string): LintFinding {
  return {
    code: "LINT_NO_GRANT",
    node,
    path: `/nodes/${node}/uses`,
    message: `block "${uses}" has no grant for your roles or your user; ask an administrator for a grant`,
  };
}

type Path = (string | number)[];

function collectPaths(value: unknown, prefix: Path, out: Path[]): void {
  if (value === null || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    const path = [...prefix, Array.isArray(value) ? Number(key) : key];
    out.push(path);
    collectPaths(child, path, out);
  }
}

function xorshift(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s >>>= 0;
    s ^= s << 5;
    s >>>= 0;
    return s;
  };
}

function mutate(root: unknown, next: () => number): void {
  const paths: Path[] = [];
  collectPaths(root, [], paths);
  const path = paths[next() % paths.length];
  if (path === undefined) return;
  let parent = root as Record<string | number, unknown>;
  for (const key of path.slice(0, -1)) {
    parent = parent[key] as Record<string | number, unknown>;
  }
  const last = path[path.length - 1] as string | number;
  const choices: unknown[] = [undefined, null, 0, "", {}, [], "${{", "__proto__"];
  const pick = choices[next() % choices.length];
  if (pick === undefined) {
    if (Array.isArray(parent)) parent.splice(Number(last), 1);
    else Reflect.deleteProperty(parent, last);
  } else {
    parent[last] = pick;
  }
}

function lockMap<K, V>(entries: readonly (readonly [K, V])[]): Map<K, V> {
  const map = new Map<K, V>(entries);
  for (const name of ["set", "delete", "clear"] as const) {
    Object.defineProperty(map, name, {
      value: () => {
        throw new Error(`${name} on an unwritable collection`);
      },
    });
  }
  return map;
}

function lockSet<V>(values: readonly V[]): Set<V> {
  const set = new Set<V>(values);
  for (const name of ["add", "delete", "clear"] as const) {
    Object.defineProperty(set, name, {
      value: () => {
        throw new Error(`${name} on an unwritable collection`);
      },
    });
  }
  return set;
}

function deepFreeze(value: unknown): void {
  if (value === null || typeof value !== "object") return;
  if (value instanceof Map || value instanceof Set) return;
  for (const child of Object.values(value)) deepFreeze(child);
  Object.freeze(value);
}

function summary(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return (value as LintFinding[]).map((f) => `${f.code} ${f.path}`);
}

test("C-7e4a3910 The lint codes are a frozen list apart from the validator codes", async () => {
  const surface = await loadSurface();

  assert.deepEqual(
    attempt(() => [...(surface.LINT_CODES ?? [])]),
    ["LINT_NO_GRANT", "LINT_LLM_DENIED"],
    "X1 LINT_CODES",
  );
  assert.ok(surface.LINT_CODES !== undefined, "X1 LINT_CODES present");
  assert.equal(Object.isFrozen(surface.LINT_CODES), true, "X1 frozen");

  for (const code of ["LINT_NO_GRANT", "LINT_LLM_DENIED"] as const) {
    assert.ok(!FLOW_ERROR_CODES.includes(code), `X1 not an error code: ${code}`);
    assert.ok(!FLOW_WARNING_CODES.includes(code), `X1 not a warning code: ${code}`);
    assert.ok(!FLOW_RESERVED_CODES.includes(code), `X1 not a reserved code: ${code}`);
  }

  const flow = flowOf({ pay: blk("erp.create_payment@1") });
  const input: LintInput = {
    userId: "u1",
    roles: [],
    grants: [],
    aliases: new Map<string, string | null>(),
    invokable: new Set<string>(),
  };
  const findings = attempt(() => surface.lintFlow?.(flow, input));
  assert.deepEqual(findings, [ng("pay", "erp.create_payment@1")], "X1 finding");
  if (Array.isArray(findings) && findings.length > 0) {
    const first = findings[0];
    if (first !== undefined) {
      assert.deepEqual(
        Object.keys(first),
        ["code", "node", "path", "message"],
        "X1 key order",
      );
    }
  }
});

test("C-2ab36cb5 The lint is total and pure over mutated flows", async () => {
  const surface = await loadSurface();
  const rf1 = loadTestFlow("rf-1-invoice-intake");

  const frozen = {
    userId: "u1",
    roles: ["author"],
    grants: [
      { id: "g1", subject: { kind: "role", role: "author" }, tool: "invoices.get@1" },
    ],
    aliases: lockMap<string, string | null>([
      ["extract", "haiku-fast"],
      ["classify", "opus-big"],
    ]),
    invokable: lockSet<string>(["haiku-fast"]),
  };
  deepFreeze(frozen);
  const FROZEN = frozen as unknown as LintInput;

  assert.deepEqual(
    summary(attempt(() => surface.lintFlow?.(rf1, FROZEN))),
    [
      "LINT_LLM_DENIED /nodes/classify",
      "LINT_NO_GRANT /nodes/lookup_vendor/uses",
      "LINT_NO_GRANT /nodes/notify_rejection/uses",
      "LINT_NO_GRANT /nodes/pay/uses",
    ],
    "X2",
  );

  const next = xorshift(2463534242);
  const base = JSON.stringify(rf1);
  let sawLLM = false;
  let sawGrant = false;
  for (let i = 0; i < 1000; i++) {
    const doc: unknown = JSON.parse(base);
    const edits = 1 + (next() % 3);
    for (let e = 0; e < edits; e++) mutate(doc, next);

    const json = JSON.stringify(doc);
    const findings = attempt(() => surface.lintFlow?.(doc as Flow, FROZEN));
    const targets = attempt(() => surface.lintTargets?.(doc as Flow));

    assert.ok(Array.isArray(findings), `X3 findings is an array (${i})`);
    assert.ok(
      typeof targets === "object" &&
        targets !== null &&
        !("threw" in targets) &&
        Array.isArray((targets as LintTargets).blocks),
      `X3 targets has a blocks array (${i})`,
    );
    assert.equal(JSON.stringify(doc), json, `X3 document unchanged (${i})`);
    assert.deepEqual(
      attempt(() => surface.lintFlow?.(doc as Flow, FROZEN)),
      findings,
      `X3 repeat (${i})`,
    );

    const list = findings as LintFinding[];
    const nodes = (doc as { nodes?: unknown }).nodes;
    if (typeof nodes === "object" && nodes !== null && !Array.isArray(nodes)) {
      for (const finding of list) {
        assert.ok(Object.hasOwn(nodes, finding.node), `X3 own node (${i})`);
      }
    }
    const seen = new Set<string>();
    for (const finding of list) {
      const key = `${finding.code}\u0000${finding.node}`;
      assert.ok(!seen.has(key), `X3 one finding per node and code (${i})`);
      seen.add(key);
    }
    for (let j = 1; j < list.length; j++) {
      const previous = list[j - 1];
      const current = list[j];
      if (previous !== undefined && current !== undefined) {
        assert.ok(
          !(current.path < previous.path),
          `X3 paths in code-unit order (${i})`,
        );
      }
    }
    if (list.some((f) => f.code === "LINT_LLM_DENIED")) sawLLM = true;
    if (list.some((f) => f.code === "LINT_NO_GRANT")) sawGrant = true;
  }
  assert.ok(sawLLM, "X3 saw LINT_LLM_DENIED");
  assert.ok(sawGrant, "X3 saw LINT_NO_GRANT");
});

test("C-70371d67 The lint file imports only authoring and the index exports the lint", () => {
  assert.deepEqual(
    specifiers(readSource("./lint.ts")),
    ["../authoring/index.ts"],
    "X4 lint specifiers",
  );

  const indexSource = readSource("./index.ts");
  const lintLines = indexSource
    .split("\n")
    .filter(
      (line) =>
        /from\s+["']\.\/lint\.ts["']/.test(line) && /\bexport\b/.test(line),
    );
  const valueLine = lintLines.find((line) => !/\bexport\s+type\b/.test(line));
  const typeLine = lintLines.find((line) => /\bexport\s+type\b/.test(line));

  assert.ok(valueLine !== undefined, "X4 value export line");
  assert.ok(typeLine !== undefined, "X4 type export line");
  for (const name of ["lintFlow", "lintTargets", "LINT_CODES"]) {
    assert.ok(
      valueLine !== undefined && valueLine.includes(name),
      `X4 value name ${name}`,
    );
  }
  for (const name of [
    "LintCode",
    "LintFinding",
    "LintGrant",
    "LintInput",
    "LintTargets",
  ]) {
    assert.ok(
      typeLine !== undefined && typeLine.includes(name),
      `X4 type name ${name}`,
    );
  }
});
