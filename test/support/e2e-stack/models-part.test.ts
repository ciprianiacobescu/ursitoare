import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { databasePart } from "./database-part.ts";
import { PARTS_DIR, discoverParts } from "./discover.ts";
import { egressPart } from "./egress-part.ts";
import { llmPart } from "./llm-part.ts";
import { MODELS_SEED, modelsApi, modelsPart } from "./models-part.ts";
import { E2eStackError } from "./part.ts";
import type { E2eStackPart, PartContext, PartHandle } from "./part.ts";
import { toolsPart } from "./tools-part.ts";

const tempRoots: string[] = [];

after(() => {
  for (const dir of tempRoots) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function tempRoot(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "e2e-models-part-"));
  tempRoots.push(dir);
  return dir;
}

function ctxOf(name: string, dataDir: string, handles: ReadonlyMap<string, PartHandle>): PartContext {
  return {
    name,
    dataDir,
    engineOrigin: "http://127.0.0.1:39080",
    controlOrigin: "http://127.0.0.1:39081",
    env: {},
    handles: new Map(handles),
  };
}

interface Dependencies {
  readonly root: string;
  readonly handles: Map<string, PartHandle>;
  close(): Promise<void>;
}

async function startDependencies(): Promise<Dependencies> {
  const root = tempRoot();
  const handles = new Map<string, PartHandle>();
  const started: PartHandle[] = [];
  const parts: ReadonlyArray<readonly [string, E2eStackPart]> = [
    ["database", databasePart],
    ["egress", egressPart],
    ["tools", toolsPart],
    ["llm", llmPart],
  ];
  const closeStarted = async (): Promise<void> => {
    for (const handle of [...started].reverse()) {
      await handle.close().catch(() => undefined);
    }
  };
  try {
    for (const [name, part] of parts) {
      const dataDir = path.join(root, name);
      mkdirSync(dataDir, { recursive: true });
      const handle = await part.start(ctxOf(name, dataDir, handles));
      started.push(handle);
      handles.set(name, handle);
    }
  } catch (error) {
    await closeStarted();
    throw error;
  }
  return { root, handles, close: closeStarted };
}

test("C-7f74b022 P1 P2 P3 P4 start refuses without database egress tools and llm in order", async () => {
  assert.equal(typeof modelsPart.start, "function");
  assert.equal(modelsPart.name, "models");

  let deps: Dependencies | undefined;
  try {
    deps = await startDependencies();
    const { handles, root } = deps;
    const cases: ReadonlyArray<{ readonly present: readonly string[]; readonly part: string }> = [
      { present: [], part: "database" },
      { present: ["database"], part: "egress" },
      { present: ["database", "egress"], part: "tools" },
      { present: ["database", "egress", "tools"], part: "llm" },
    ];
    for (const { present, part } of cases) {
      const subset = new Map<string, PartHandle>();
      for (const name of present) {
        const handle = handles.get(name);
        assert.ok(handle !== undefined);
        subset.set(name, handle);
      }
      await assert.rejects(
        modelsPart.start(ctxOf("models", path.join(root, "models"), subset)),
        (error: unknown) => {
          assert.ok(error instanceof E2eStackError, `expected an E2eStackError, got ${String(error)}`);
          assert.equal(error.code, "STACK_PART_MISSING");
          assert.deepEqual(error.details, { part });
          return true;
        },
      );
    }
  } finally {
    await deps?.close();
  }
});

test("C-7f74b022 P5 modelsApi names the missing part and returns the seed", async () => {
  assert.equal(typeof modelsApi, "function");
  assert.throws(
    () => modelsApi(new Map<string, PartHandle>()),
    (error: unknown) => {
      assert.ok(error instanceof E2eStackError, `expected an E2eStackError, got ${String(error)}`);
      assert.equal(error.code, "STACK_PART_MISSING");
      assert.deepEqual(error.details, { part: "database" });
      return true;
    },
  );

  let deps: Dependencies | undefined;
  try {
    deps = await startDependencies();
    const { handles } = deps;
    let answer: unknown;
    await assert.doesNotThrow(() => {
      answer = modelsApi(handles);
    });
    assert.deepEqual(answer, MODELS_SEED);
    assert.deepEqual(answer, {
      providerId: "fake_llm",
      modelAlias: "haiku-fast",
      profiles: ["default", "fast", "careful"],
      region: "eu",
    });
  } finally {
    await deps?.close();
  }
});

test("C-7f74b022 P6 the models part starts with an empty env and closes", async () => {
  let deps: Dependencies | undefined;
  try {
    deps = await startDependencies();
    const { handles, root } = deps;
    let handle: PartHandle | undefined;
    await assert.doesNotReject(async () => {
      handle = await modelsPart.start(ctxOf("models", path.join(root, "models"), handles));
    });
    assert.ok(handle !== undefined);
    const started = handle;
    assert.deepEqual(started.env, {});
    await assert.doesNotReject(async () => {
      await started.close();
    });
  } finally {
    await deps?.close();
  }
});

test("C-e8010153 D1 D2 D3 discovery puts models between llm and internal with its one line file", async () => {
  const names = (await discoverParts()).map((part) => part.name);
  assert.ok(names.includes("llm"), "llm is discovered");
  assert.ok(names.includes("models"), "models is discovered");
  assert.ok(names.includes("internal"), "internal is discovered");
  assert.ok(names.indexOf("llm") < names.indexOf("models"), "llm comes before models");
  assert.ok(names.indexOf("models") < names.indexOf("internal"), "models comes before internal");

  const file = path.join(PARTS_DIR, "66-models.ts");
  assert.ok(existsSync(file), "the part file exists");
  assert.equal(
    readFileSync(file, "utf8").trim(),
    'export { modelsPart as part } from "../models-part.ts";',
  );

  assert.deepEqual(MODELS_SEED, {
    providerId: "fake_llm",
    modelAlias: "haiku-fast",
    profiles: ["default", "fast", "careful"],
    region: "eu",
  });
});
