import { createServer } from "node:http";
import type { ServerResponse } from "node:http";

import { STACK_CONTROL_PORT } from "./project.ts";
import type { OverlayUser } from "./project.ts";

export interface StackControlOptions {
  port?: number;
  reset: () => Promise<void>;
  users: () => Readonly<Record<string, OverlayUser>>;
}

const STEP_SHAPE = /^[A-Za-z0-9][A-Za-z0-9 ._:/-]{0,63}$/;

function stepOf(error: unknown): string {
  const step = (error as { step?: unknown } | null)?.step;
  return typeof step === "string" && STEP_SHAPE.test(step) ? step : "unknown";
}

function send(res: ServerResponse, status: number, body?: unknown): void {
  if (body === undefined) {
    res.writeHead(status, { "cache-control": "no-store" });
    res.end();
    return;
  }
  const text = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json",
    "cache-control": "no-store",
    "content-length": Buffer.byteLength(text),
  });
  res.end(text);
}

export async function startStackControl(
  opts: StackControlOptions,
): Promise<{ url: string; close(): Promise<void> }> {
  let chain: Promise<unknown> = Promise.resolve();

  const server = createServer((req, res) => {
    const path = (req.url ?? "").split("?")[0];
    if (req.method === "POST" && path === "/reset") {
      const run = chain.then(() => opts.reset());
      chain = run.catch(() => undefined);
      run.then(
        () => send(res, 204),
        (error: unknown) => {
          const step = stepOf(error);
          send(res, 500, {
            error: {
              code: "STACK_RESET_FAILED",
              message: `The stack reset failed at step ${step}`,
              details: { step },
            },
          });
        },
      );
      req.resume();
      return;
    }
    if (req.method === "GET" && path === "/seed") {
      try {
        const users: Record<string, unknown> = {};
        for (const [name, user] of Object.entries(opts.users())) {
          users[name] = {
            username: user.username,
            password: user.password,
            displayName: user.displayName,
            tenantName: user.tenantName,
            capabilities: [...user.capabilities],
          };
        }
        send(res, 200, { users });
      } catch {
        send(res, 500, {
          error: { code: "STACK_SEED_FAILED", message: "The stack seed could not be read" },
        });
      }
      req.resume();
      return;
    }
    req.resume();
    send(res, 404, { error: { code: "NOT_FOUND", message: "Not found" } });
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(opts.port ?? STACK_CONTROL_PORT, "127.0.0.1", () => {
      server.off("error", reject);
      resolve();
    });
  });
  const address = server.address();
  const port = typeof address === "object" && address !== null ? address.port : 0;

  return {
    url: `http://127.0.0.1:${port}`,
    async close(): Promise<void> {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeIdleConnections();
      });
      await chain;
    },
  };
}
