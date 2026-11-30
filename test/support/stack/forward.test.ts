// The forwarders and the runner entry (criterion C-4a0ba6fa).
import assert from "node:assert/strict";
import net from "node:net";
import type { AddressInfo } from "node:net";
import { test } from "node:test";

import { stackForwards, startForwarders } from "./forward.ts";
import type { ForwardRule } from "./forward.ts";
import { runnerMain } from "./runner-main.ts";

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: unknown };

function attempt<T>(call: () => T): Attempt<T> {
  try {
    return { ok: true, value: call() };
  } catch (error) {
    return { ok: false, thrown: error };
  }
}

async function attemptAsync<T>(call: () => Promise<T>): Promise<Attempt<T>> {
  try {
    return { ok: true, value: await call() };
  } catch (error) {
    return { ok: false, thrown: error };
  }
}

function valueOf<T>(result: Attempt<T>): T {
  if (!result.ok) {
    assert.fail(`the call threw: ${String(result.thrown)}`);
  }
  return result.value;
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

function exchange(port: number, text: string): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const socket = net.connect(port, "127.0.0.1", () => {
      socket.write(text);
    });
    socket.on("data", (chunk: Buffer) => {
      socket.destroy();
      resolve(chunk.toString("utf8"));
    });
    socket.on("error", reject);
  });
}

function readToClose(port: number): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    const socket = net.connect(port, "127.0.0.1");
    socket.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
    });
    socket.on("close", () => {
      resolve(Buffer.concat(chunks).toString("utf8"));
    });
    socket.on("error", reject);
  });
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

function portAt(ports: readonly number[], index: number): number {
  const port = ports[index];
  if (port === undefined) {
    assert.fail(`the forwarders answered no port at index ${index}`);
  }
  return port;
}

test("C-4a0ba6fa forwarders carry bytes and", async (t) => {
  assert.equal(typeof stackForwards, "function");
  assert.equal(typeof startForwarders, "function");
  assert.equal(typeof runnerMain, "function");

  const upper = net.createServer((socket) => {
    socket.on("data", (chunk: Buffer) => {
      socket.write(Buffer.from(chunk.toString("utf8").toUpperCase()));
    });
  });
  const upperPort = await listen(upper);
  t.after(async () => {
    await closeServer(upper);
  });

  const firstRule: ForwardRule = {
    listenHost: "127.0.0.1",
    listenPort: 0,
    targetHost: "127.0.0.1",
    targetPort: upperPort,
  };
  const first = valueOf(await attemptAsync(() => startForwarders([firstRule])));
  t.after(async () => {
    await first.close().catch(() => undefined);
  });
  assert.equal(first.ports.length, 1, "one rule answers one bound port");
  const firstPort = portAt(first.ports, 0);

  assert.equal(await exchange(firstPort, "ping"), "PING", "the first forwarder passes bytes both ways");

  const second = valueOf(
    await attemptAsync(() =>
      startForwarders([
        {
          listenHost: "127.0.0.1",
          listenPort: 0,
          targetHost: "127.0.0.1",
          targetPort: 1,
        },
      ]),
    ),
  );
  t.after(async () => {
    await second.close();
  });
  assert.equal(second.ports.length, 1, "the second rule answers one bound port");
  const secondPort = portAt(second.ports, 0);
  assert.equal(await readToClose(secondPort), "", "a closed target closes the client without data");

  const free = await closedPort();
  const third = await attemptAsync(() =>
    startForwarders([
      {
        listenHost: "127.0.0.1",
        listenPort: free,
        targetHost: "127.0.0.1",
        targetPort: upperPort,
      },
      {
        listenHost: "127.0.0.1",
        listenPort: firstPort,
        targetHost: "127.0.0.1",
        targetPort: upperPort,
      },
    ]),
  );
  assert.equal(third.ok, false, "a busy port rejects");
  assert.equal((third.thrown as NodeJS.ErrnoException).code, "EADDRINUSE");
  assert.equal(await connectCode(free), "ECONNREFUSED", "a listen failure closes every listener already open");

  assert.deepEqual(
    valueOf(attempt(() => stackForwards())),
    [
      { listenHost: "127.0.0.1", listenPort: 8080, targetHost: "ursitoare", targetPort: 8080 },
      { listenHost: "127.0.0.1", listenPort: 8180, targetHost: "keycloak", targetPort: 8080 },
    ],
    "the hobbyist URLs are forwarded",
  );

  assert.equal(
    valueOf(await attemptAsync(() => runnerMain(["node", "-e", "process.exit(7)"], { forwards: [] }))),
    7,
    "the child exit code is answered",
  );
  assert.equal(
    valueOf(await attemptAsync(() => runnerMain(["node", "-e", "0"], { forwards: [] }))),
    0,
    "a zero exit is answered",
  );
  assert.equal(
    valueOf(await attemptAsync(() => runnerMain(["nope-cmd"], { forwards: [] }))),
    127,
    "a command that cannot start answers 127",
  );
  assert.equal(
    valueOf(await attemptAsync(() => runnerMain([], { forwards: [] }))),
    64,
    "an empty argv answers 64",
  );

  await first.close();
  assert.equal(await connectCode(firstPort), "ECONNREFUSED", "after close a connection is refused");
});
