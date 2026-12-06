import { readFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import type net from "node:net";
import { fileURLToPath } from "node:url";

import { startFakeTools } from "../fake-tools/index.ts";
import { startFakeMcp } from "../fake-mcp/index.ts";
import { startEchoUpstream } from "../fake-egress/echo.ts";
import { startFakeLlm } from "../fake-llm/index.ts";
import { STACK_LLM_FALLBACK, STACK_LLM_RULES } from "../fake-llm/stack-rules.ts";

export function fakeRoute(host: string | undefined): "tools" | "mcp" | "echo" | "llm" | null {
  if (host === undefined) {
    return null;
  }
  const match = /^([A-Za-z0-9-]+)\.fake\.test(?::(\d+))?$/i.exec(host);
  if (match === null) {
    return null;
  }
  const name = (match[1] as string).toLowerCase();
  if (name !== "tools" && name !== "mcp" && name !== "echo" && name !== "llm") {
    return null;
  }
  return name as "tools" | "mcp" | "echo" | "llm";
}

export async function startStackFakes(opts: {
  certFile: string;
  keyFile: string;
  port?: number;
  upstreams?: Partial<Record<"tools" | "mcp" | "echo" | "llm", string>>;
}): Promise<{ port: number; close(): Promise<void> }> {
  const cert = readFileSync(opts.certFile);
  const key = readFileSync(opts.keyFile);

  const started: { close(): Promise<void> }[] = [];
  const origins: Record<"tools" | "mcp" | "echo" | "llm", string> = {
    llm: "",
    tools: "",
    mcp: "",
    echo: "",
  };

  if (opts.upstreams?.tools !== undefined) {
    origins.tools = opts.upstreams.tools;
  } else {
    const fake = await startFakeTools();
    origins.tools = fake.origin;
    started.push(fake);
  }

  if (opts.upstreams?.mcp !== undefined) {
    origins.mcp = opts.upstreams.mcp;
  } else {
    const fake = await startFakeMcp({ era: "dual" });
    origins.mcp = fake.origin;
    started.push(fake);
  }

  if (opts.upstreams?.echo !== undefined) {
    origins.echo = opts.upstreams.echo;
  } else {
    const fake = await startEchoUpstream();
    origins.echo = fake.origin;
    started.push(fake);
  }

  if (opts.upstreams?.llm !== undefined) {
    origins.llm = opts.upstreams.llm;
  } else {
    const fake = await startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK });
    origins.llm = fake.origin;
    started.push(fake);
  }

  const sockets = new Set<net.Socket>();
  const server = https.createServer({ cert, key }, (req, res) => {
    const hostHeader = req.headers.host;
    let routeName = fakeRoute(typeof hostHeader === "string" ? hostHeader : undefined);
    if (routeName === null) {
      const sni = (req.socket as { servername?: string }).servername;
      routeName = fakeRoute(sni);
    }
    if (routeName === null) {
      req.resume();
      res.writeHead(421, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "misdirected_request" }));
      return;
    }

    const origin = origins[routeName];
    let target: URL;
    try {
      target = new URL(origin);
    } catch {
      req.resume();
      res.writeHead(502, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "bad_gateway" }));
      return;
    }

    const module = target.protocol === "https:" ? https : http;
    const headers: Record<string, string | string[] | undefined> = { ...req.headers };
    delete headers.host;
    headers.host = `${routeName}.fake.test`;

    const upstreamReq = module.request(
      {
        protocol: target.protocol,
        hostname: target.hostname,
        port: target.port === "" ? (target.protocol === "https:" ? 443 : 80) : Number(target.port),
        method: req.method,
        path: req.url,
        headers,
        rejectUnauthorized: false,
      },
      (upstreamRes) => {
        res.writeHead(upstreamRes.statusCode ?? 502, upstreamRes.headers);
        upstreamRes.pipe(res);
      },
    );

    upstreamReq.on("error", () => {
      if (!res.headersSent) {
        res.writeHead(502, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "bad_gateway" }));
      } else {
        res.destroy();
      }
    });

    req.pipe(upstreamReq);
  });

  server.on("connection", (socket: net.Socket) => {
    sockets.add(socket);
    socket.on("close", () => {
      sockets.delete(socket);
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(opts.port ?? 443, () => resolve());
  });

  const address = server.address();
  if (address === null || typeof address === "string") {
    server.close();
    throw new Error("stack fakes listener has no port");
  }
  const port = address.port;

  let closing: Promise<void> | undefined;
  return {
    port,
    close(): Promise<void> {
      closing ??= (async () => {
        await new Promise<void>((resolve) => {
          server.close(() => resolve());
          for (const socket of sockets) {
            socket.destroy();
          }
        });
        await Promise.all(started.map((fake) => fake.close()));
      })();
      return closing;
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { join } = await import("node:path");
  const dir = process.env.STACK_TLS_DIR ?? "/run/stack-tls";
  const fakes = await startStackFakes({
    certFile: join(dir, "cert.pem"),
    keyFile: join(dir, "key.pem"),
  });
  const shutdown = async (): Promise<void> => {
    await fakes.close();
    process.exit(0);
  };
  process.on("SIGTERM", () => {
    void shutdown();
  });
  process.on("SIGINT", () => {
    void shutdown();
  });
}
