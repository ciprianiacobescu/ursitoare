import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";

import type { OverlayUser } from "./project.ts";
import { startStackControl } from "./control.ts";

type Outcome<T> = { value: T } | { thrown: unknown };

async function attempt<T>(call: () => Promise<T>): Promise<Outcome<T>> {
  try {
    return { value: await call() };
  } catch (error) {
    return { thrown: error };
  }
}

function valueOf<T>(outcome: Outcome<T>): T {
  if (!("value" in outcome)) {
    const detail =
      outcome.thrown instanceof Error
        ? `${outcome.thrown.name}: ${outcome.thrown.message}`
        : String(outcome.thrown);
    assert.fail(`expected the call to resolve, but it threw ${detail}`);
  }
  return outcome.value;
}

async function capturing<T>(run: () => Promise<T>): Promise<{ outcome: Outcome<T>; output: string }> {
  const chunks: string[] = [];
  const originalOut = process.stdout.write;
  const originalErr = process.stderr.write;
  // Binary chunks are the test runner's own serialized events: pass them on, so no result is lost.
  const sinkFor = (
    stream: NodeJS.WriteStream,
    original: typeof process.stdout.write,
  ): typeof process.stdout.write =>
    ((
      chunk: string | Uint8Array,
      encoding?: BufferEncoding | ((error?: Error | null) => void),
      callback?: (error?: Error | null) => void,
    ): boolean => {
      if (typeof chunk !== "string") {
        return (original as (...args: unknown[]) => boolean).call(stream, chunk, encoding, callback);
      }
      chunks.push(chunk);
      const done = typeof encoding === "function" ? encoding : callback;
      if (typeof done === "function") done();
      return true;
    }) as unknown as typeof process.stdout.write;
  process.stdout.write = sinkFor(process.stdout, originalOut);
  process.stderr.write = sinkFor(process.stderr, originalErr);
  try {
    const outcome = await attempt(run);
    return { outcome, output: chunks.join("") };
  } finally {
    process.stdout.write = originalOut;
    process.stderr.write = originalErr;
  }
}

// The test runner may write its own event chunks while output is captured: check only the server's text.
function assertNoServerText(output: string): void {
  for (const text of ["hunter2", "STACK_", "stack reset", "secret-a", "secret-c", "NOT_FOUND"]) {
    assert.equal(output.includes(text), false, `the server wrote ${text} to stdout or stderr`);
  }
}

function userCut(user: OverlayUser): Record<string, unknown> {
  return {
    username: user.username,
    password: user.password,
    displayName: user.displayName,
    tenantName: user.tenantName,
    capabilities: [...user.capabilities],
  };
}

test("C-2da4ce8c: the control server serialises resets and sanitises failures", async (t) => {
  assert.equal(typeof startStackControl, "function");

  const records: string[] = [];
  let resetCalls = 0;
  const reset = async (): Promise<void> => {
    const n = ++resetCalls;
    if (n <= 2) {
      records.push(`start${n}`);
      await delay(30);
      records.push(`end${n}`);
      return;
    }
    if (n === 3) {
      const error = new Error("password=hunter2 failed");
      (error as Error & { step?: string }).step = "health";
      throw error;
    }
    if (n === 4) {
      throw new Error("boom hunter2");
    }
    if (n === 5) {
      const error = new Error("x");
      (error as Error & { step?: string }).step = "POST /api/v1/teams";
      throw error;
    }
    const error = new Error("y");
    (error as Error & { step?: string }).step = "s".repeat(65);
    throw error;
  };

  const alice = {
    username: "alice",
    password: "secret-a",
    displayName: "Alice Example",
    tenantName: "E2E tenant",
    organization: "org-a",
    groups: ["ursitoare-authors"],
    capabilities: ["test_flow"],
  } as OverlayUser;
  const users = (): Readonly<Record<string, OverlayUser>> => ({ alice });

  const run = await capturing(async () => {
    const control = await startStackControl({ port: 0, reset, users });
    const url = control.url;
    assert.match(url, /^http:\/\/127\.0\.0\.1:/);

    const firstTwo = await Promise.all([
      fetch(`${url}/reset`, { method: "POST" }),
      fetch(`${url}/reset`, { method: "POST" }),
    ]);
    assert.equal(firstTwo[0]?.status, 204);
    assert.equal(firstTwo[1]?.status, 204);
    assert.deepEqual(records, ["start1", "end1", "start2", "end2"]);

    const expectedSteps = ["health", "unknown", "POST /api/v1/teams", "unknown"];
    for (let index = 0; index < expectedSteps.length; index += 1) {
      const response = await fetch(`${url}/reset`, { method: "POST" });
      const text = await response.text();
      const step = expectedSteps[index] as string;
      assert.equal(response.status, 500, `reset ${index} answers 500`);
      assert.deepEqual(JSON.parse(text), {
        error: {
          code: "STACK_RESET_FAILED",
          message: `The stack reset failed at step ${step}`,
          details: { step },
        },
      });
      assert.equal(text.includes("hunter2"), false, "no response body holds hunter2");
    }

    return control;
  });

  const control = valueOf(run.outcome);
  t.after(async () => {
    await control.close().catch(() => undefined);
  });
  assertNoServerText(run.output);
});

test("C-4660e7aa: the control server seeds, rejects unknown routes and closes after a reset", async () => {
  assert.equal(typeof startStackControl, "function");

  const alice = {
    username: "alice",
    password: "secret-a",
    displayName: "Alice Example",
    tenantName: "E2E tenant",
    organization: "org-a",
    groups: ["ursitoare-authors"],
    capabilities: ["test_flow", "read_registry"],
  } as OverlayUser;
  const carol = {
    username: "carol",
    password: "secret-c",
    displayName: "Carol Example",
    tenantName: "E2E tenant",
    organization: "org-a",
    groups: ["ursitoare-admins"],
    capabilities: ["manage_users_roles"],
  } as OverlayUser;

  let throwUsers = false;
  const users = (): Readonly<Record<string, OverlayUser>> => {
    if (throwUsers) throw new Error("users exploded");
    return { alice, carol };
  };

  let gateResolve: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    gateResolve = resolve;
  });
  let startedResolve: (() => void) | undefined;
  const started = new Promise<void>((resolve) => {
    startedResolve = resolve;
  });
  let endedResolve: (() => void) | undefined;
  const ended = new Promise<void>((resolve) => {
    endedResolve = resolve;
  });
  const reset = async (): Promise<void> => {
    startedResolve?.();
    await gate;
    endedResolve?.();
  };

  const run = await capturing(async () => {
    const control = await startStackControl({ port: 0, reset, users });
    const url = control.url;

    const seedResponse = await fetch(`${url}/seed`);
    const seedText = await seedResponse.text();
    assert.equal(seedResponse.status, 200);
    assert.equal(seedResponse.headers.get("cache-control"), "no-store");
    assert.deepEqual(JSON.parse(seedText), {
      users: {
        alice: userCut(alice),
        carol: userCut(carol),
      },
    });

    for (const request of [
      { method: "POST", path: "/faults" },
      { method: "DELETE", path: "/faults" },
      { method: "GET", path: "/reset" },
      { method: "GET", path: "/" },
      { method: "PUT", path: "/seed" },
    ]) {
      const response = await fetch(`${url}${request.path}`, { method: request.method });
      const text = await response.text();
      assert.equal(response.status, 404, `${request.method} ${request.path} is not found`);
      assert.deepEqual(JSON.parse(text), {
        error: { code: "NOT_FOUND", message: "Not found" },
      });
    }

    throwUsers = true;
    const failedSeed = await fetch(`${url}/seed`);
    const failedSeedText = await failedSeed.text();
    assert.equal(failedSeed.status, 500);
    assert.equal((JSON.parse(failedSeedText) as { error: { code: string } }).error.code, "STACK_SEED_FAILED");

    const resetResponsePromise = fetch(`${url}/reset`, { method: "POST" });
    await started;
    const closePromise = control.close();
    await delay(20);
    gateResolve?.();
    await ended;
    const resetResponse = await resetResponsePromise;
    assert.equal(resetResponse.status, 204);
    await closePromise;

    await assert.rejects(fetch(`${url}/reset`, { method: "POST" }));
    return null;
  });

  assertNoServerText(run.output);
  if (run.outcome && "thrown" in run.outcome) {
    const detail =
      run.outcome.thrown instanceof Error
        ? `${run.outcome.thrown.name}: ${run.outcome.thrown.message}`
        : String(run.outcome.thrown);
    assert.fail(`expected the control scenario to resolve, but it threw ${detail}`);
  }
});
