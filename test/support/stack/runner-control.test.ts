import assert from "node:assert/strict";
import { existsSync, rmSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import net from "node:net";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { readFileSync } from "node:fs";

import { startStackControl } from "./control.ts";
import type { StackControlOptions } from "./control.ts";
import { runnerMain } from "./runner-main.ts";

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: unknown };

async function attemptAsync<T>(call: () => Promise<T>): Promise<Attempt<T>> {
  try {
    return { ok: true, value: await call() };
  } catch (error) {
    return { ok: false, thrown: error };
  }
}

function listen(server: net.Server): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      server.off("error", reject);
      resolve((server.address() as AddressInfo).port);
    });
  });
}

function closeServer(server: net.Server): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

async function closedPort(): Promise<number> {
  const server = net.createServer();
  const port = await listen(server);
  await closeServer(server);
  return port;
}

function connectCode(port: number): Promise<string> {
  return new Promise<string>((resolve) => {
    const socket = net.connect(port, "127.0.0.1");
    socket.on("connect", () => {
      socket.destroy();
      resolve("connected");
    });
    socket.on("error", (error: NodeJS.ErrnoException) => {
      resolve(error.code ?? "error");
    });
  });
}

async function captureStderr(run: () => Promise<unknown>): Promise<{ result: unknown; stderr: string }> {
  const chunks: string[] = [];
  const original = process.stderr.write;
  const sink = (chunk: string | Uint8Array, encoding?: BufferEncoding | ((error?: Error | null) => void), callback?: (error?: Error | null) => void): boolean => {
    if (typeof chunk === "string") chunks.push(chunk);
    const done = typeof encoding === "function" ? encoding : callback;
    if (typeof done === "function") done();
    return true;
  };
  process.stderr.write = sink as unknown as typeof process.stderr.write;
  let result: unknown;
  let thrown: unknown;
  try {
    result = await run();
  } catch (error) {
    thrown = error;
  } finally {
    process.stderr.write = original;
  }
  if (thrown !== undefined) throw thrown;
  return { result, stderr: chunks.join("") };
}

test("C-991f47b8: control on, off and on a busy port", async (t) => {
  assert.equal(typeof runnerMain, "function");
  assert.equal(typeof startStackControl, "function");

  const controlOpts = (port: number): StackControlOptions => ({
    port,
    reset: async () => undefined,
    users: () => ({}),
  });

  // Case 1: control on a free port; child fetches /seed and exits 0 on 200.
  const port1 = await closedPort();
  const r1 = await attemptAsync(() =>
    runnerMain(
      ["node", "-e", `fetch('http://127.0.0.1:${port1}/seed').then(r=>process.exit(r.status===200?0:1)).catch(()=>process.exit(1))`],
      { forwards: [], control: controlOpts(port1) } as unknown as Parameters<typeof runnerMain>[1],
    ),
  );
  assert.equal(r1.ok, true);
  if (r1.ok) assert.equal(r1.value, 0, "case 1 exit");
  assert.equal(await connectCode(port1), "ECONNREFUSED", "port refused afterwards");

  // Case 2: without control; child exits 0 only when the fetch is refused.
  const port2 = await closedPort();
  const r2 = await attemptAsync(() =>
    runnerMain(
      ["node", "-e", `fetch('http://127.0.0.1:${port2}/seed').then(()=>process.exit(1)).catch(()=>process.exit(0))`],
      { forwards: [] },
    ),
  );
  assert.equal(r2.ok, true);
  if (r2.ok) assert.equal(r2.value, 0, "case 2 exit");

  // Case 3: control on a port another listener holds; child would write a marker.
  const holder = net.createServer();
  const busyPort = await listen(holder);
  t.after(async () => {
    await closeServer(holder).catch(() => undefined);
  });
  const dir = mkdtempSync(join(tmpdir(), "runner-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const marker = join(dir, "marker");
  const { result: r3, stderr } = await captureStderr(() =>
    runnerMain(
      ["node", "-e", `require('fs').writeFileSync(${JSON.stringify(marker)},'x'); process.exit(0)`],
      { forwards: [], control: controlOpts(busyPort) } as unknown as Parameters<typeof runnerMain>[1],
    ),
  );
  assert.equal(r3, 1, "case 3 exit");
  assert.ok(stderr.includes("runner: the stack control server could not start (EADDRINUSE)"), `stderr was: ${stderr}`);
  assert.equal(existsSync(marker), false, "no marker file");

  // Case 4: child exits 7.
  const r4 = await attemptAsync(() => runnerMain(["node", "-e", "process.exit(7)"], { forwards: [] }));
  assert.equal(r4.ok, true);
  if (r4.ok) assert.equal(r4.value, 7, "case 4 exit");

  const source = readFileSync(new URL("./runner-main.ts", import.meta.url), "utf8");
  assert.ok(source.includes("stackControlOptions("), "runner-main holds stackControlOptions(");
  assert.ok(source.includes("process.env.STACK_DIR"), "runner-main holds process.env.STACK_DIR");
});
