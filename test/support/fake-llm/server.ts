import { createHash } from "node:crypto";
import http from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Socket } from "node:net";

import type { FakeLlmCall, FakeLlmOptions, LlmShape } from "./index.ts";
import { FAKE_LLM_HOST, SHAPE_PATHS } from "./index.ts";
import {
  anthropicBuffered,
  anthropicStream,
  chatBuffered,
  chatStream,
  flattenPrompt,
  ollamaBuffered,
  ollamaStream,
  parseRequest,
  resolveReply,
  responsesBuffered,
  responsesStream,
  schemaKeysOf,
} from "./shapes.ts";
import type { FakeLlmEvent } from "./shapes.ts";

const MAX_BODY_BYTES = 1048576;

export interface FakeLlmServer {
  readonly origin: string;
  calls(filter?: { shape?: LlmShape; callHeader?: string }): FakeLlmCall[];
  close(): Promise<void>;
}

type AuthSeen = "x-api-key" | "authorization" | "none";

interface BodyRead {
  body: Buffer;
  tooLarge: boolean;
}

interface Refusal {
  status: number;
  body: { error: string };
}

function rawHeader(req: IncomingMessage, name: string): string | null {
  const value = req.headers[name];
  if (value === undefined) {
    return null;
  }
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function bodyDigest(body: Buffer): string {
  return createHash("sha256").update(body).digest("hex");
}

function pathOf(url: string): string {
  const query = url.indexOf("?");
  return query === -1 ? url : url.slice(0, query);
}

function shapeForPath(path: string): LlmShape | undefined {
  for (const shape of Object.keys(SHAPE_PATHS) as LlmShape[]) {
    if (SHAPE_PATHS[shape] === path) {
      return shape;
    }
  }
  return undefined;
}

function authSeenOf(req: IncomingMessage): AuthSeen {
  if (req.headers["x-api-key"] !== undefined) {
    return "x-api-key";
  }
  if (req.headers.authorization !== undefined) {
    return "authorization";
  }
  return "none";
}

function credentialRefusal(shape: LlmShape, req: IncomingMessage): Refusal | null {
  const apiKey = rawHeader(req, "x-api-key");
  const authorization = rawHeader(req, "authorization");
  if (apiKey !== null && authorization !== null) {
    return { status: 400, body: { error: "two_credentials" } };
  }
  if (shape === "anthropic_messages") {
    if (apiKey === null || apiKey === "") {
      return { status: 401, body: { error: "missing_credential" } };
    }
    const version = rawHeader(req, "anthropic-version");
    if (version === null || version === "") {
      return { status: 400, body: { error: "missing_anthropic_version" } };
    }
    return null;
  }
  if (shape === "openai_responses" || shape === "openai_chat") {
    if (authorization === null || !/^bearer\s+\S/i.test(authorization)) {
      return { status: 401, body: { error: "missing_credential" } };
    }
    return null;
  }
  return null;
}

function readBody(req: IncomingMessage): Promise<BodyRead | null> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let settled = false;
    const finish = (result: BodyRead | null): void => {
      if (settled) {
        return;
      }
      settled = true;
      resolve(result);
    };
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size <= MAX_BODY_BYTES) {
        chunks.push(chunk);
      }
    });
    req.on("end", () => {
      const tooLarge = size > MAX_BODY_BYTES;
      finish({ body: tooLarge ? Buffer.alloc(0) : Buffer.concat(chunks), tooLarge });
    });
    req.on("aborted", () => finish(null));
    req.on("error", () => finish(null));
    req.on("close", () => {
      if (!req.complete) {
        finish(null);
      }
    });
  });
}

function respond(
  res: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): void {
  if (res.destroyed || res.writableEnded) {
    return;
  }
  const text = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": String(Buffer.byteLength(text)),
    ...headers,
  });
  res.end(text);
}

function respondSse(
  res: ServerResponse,
  events: readonly FakeLlmEvent[],
  headers: Record<string, string>,
): void {
  if (res.destroyed || res.writableEnded) {
    return;
  }
  res.writeHead(200, {
    "content-type": "text/event-stream; charset=utf-8",
    "cache-control": "no-cache",
    ...headers,
  });
  for (const event of events) {
    const eventLine = event.event === null ? "" : `event: ${event.event}\n`;
    res.write(`${eventLine}data: ${JSON.stringify(event.data)}\n\n`);
  }
  res.end();
}

function respondNdjson(
  res: ServerResponse,
  events: readonly FakeLlmEvent[],
  headers: Record<string, string>,
): void {
  if (res.destroyed || res.writableEnded) {
    return;
  }
  res.writeHead(200, {
    "content-type": "application/x-ndjson; charset=utf-8",
    ...headers,
  });
  for (const event of events) {
    res.write(`${JSON.stringify(event.data)}\n`);
  }
  res.end();
}

function diagnosticHeaders(req: IncomingMessage): Record<string, string> {
  const headers: Record<string, string> = { "x-fake-llm-auth": authSeenOf(req) };
  const call = rawHeader(req, "x-ursitoare-call");
  if (call !== null) {
    headers["x-fake-llm-call"] = call;
  }
  return headers;
}

export async function startFakeServer(opts: FakeLlmOptions = {}): Promise<FakeLlmServer> {
  const strict = opts.strict ?? true;
  let port = 0;
  let nextSeq = 0;
  const records: FakeLlmCall[] = [];
  const sockets = new Set<Socket>();

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const diagnostics = diagnosticHeaders(req);
    const host = (rawHeader(req, "host") ?? "").toLowerCase();
    if (host !== FAKE_LLM_HOST && host !== `127.0.0.1:${port}`) {
      req.resume();
      respond(res, 421, { error: "misdirected_request" }, diagnostics);
      return;
    }

    const path = pathOf(req.url ?? "/");
    const shape = shapeForPath(path);
    if (shape === undefined) {
      req.resume();
      respond(res, 404, { error: "not_found" }, diagnostics);
      return;
    }

    if (req.method !== "POST") {
      req.resume();
      respond(res, 405, { error: "method_not_allowed" }, { ...diagnostics, allow: "POST" });
      return;
    }

    const read = await readBody(req);
    if (read === null) {
      return;
    }
    const seq = (nextSeq += 1);
    const call: FakeLlmCall = {
      seq,
      shape,
      path,
      host,
      model: "",
      stream: false,
      callHeader: rawHeader(req, "x-ursitoare-call"),
      authSeen: diagnostics["x-fake-llm-auth"] as AuthSeen,
      bodySha256: bodyDigest(read.body),
      system: "",
      user: "",
      schemaKeys: [],
      ruleId: null,
      status: 0,
    };
    const record = (status: number): void => {
      call.status = status;
      records.push({ ...call, schemaKeys: [...call.schemaKeys] });
    };

    const refusal = credentialRefusal(shape, req);
    if (refusal !== null) {
      record(refusal.status);
      respond(res, refusal.status, refusal.body, diagnostics);
      return;
    }

    if (read.tooLarge) {
      record(413);
      respond(res, 413, { error: "body_too_large" }, diagnostics);
      return;
    }

    const body = parseRequest(shape, read.body, strict);
    if (body === null) {
      record(400);
      respond(res, 400, { error: "invalid_body" }, diagnostics);
      return;
    }

    const prompt = flattenPrompt(shape, body);
    call.model = typeof body.model === "string" ? body.model : "";
    call.stream = body.stream === true || (shape === "ollama_chat" && body.stream !== false);
    call.system = prompt.system;
    call.user = prompt.user;
    call.schemaKeys = schemaKeysOf(shape, body);

    const fallback = opts.fallback;
    if (fallback === undefined || fallback === null) {
      record(404);
      respond(res, 404, { error: "fake_llm_no_rule" }, diagnostics);
      return;
    }

    const reply = resolveReply(shape, body, fallback);
    record(200);
    if (shape === "anthropic_messages") {
      if (body.stream === true) {
        respondSse(res, anthropicStream(seq, reply), diagnostics);
      } else {
        respond(res, 200, anthropicBuffered(seq, reply), diagnostics);
      }
      return;
    }
    if (shape === "openai_chat") {
      if (body.stream === true) {
        const streamOptions = body.stream_options;
        const includeUsage =
          typeof streamOptions === "object" &&
          streamOptions !== null &&
          !Array.isArray(streamOptions) &&
          (streamOptions as Record<string, unknown>).include_usage === true;
        respondSse(res, chatStream(seq, reply, includeUsage), diagnostics);
      } else {
        respond(res, 200, chatBuffered(seq, reply), diagnostics);
      }
      return;
    }
    if (shape === "openai_responses") {
      if (body.stream === true) {
        respondSse(res, responsesStream(seq, reply), diagnostics);
      } else {
        respond(res, 200, responsesBuffered(seq, reply), diagnostics);
      }
      return;
    }
    if (shape === "ollama_chat") {
      if (body.stream === false) {
        respond(res, 200, ollamaBuffered(reply), diagnostics);
      } else {
        respondNdjson(res, ollamaStream(reply), diagnostics);
      }
      return;
    }
    respond(res, 500, { error: "internal" }, diagnostics);
  }

  const server = http.createServer((req, res) => {
    handle(req, res).catch(() => {
      if (!res.headersSent) {
        respond(res, 500, { error: "internal" }, diagnosticHeaders(req));
      } else {
        res.destroy();
      }
    });
  });
  server.on("connection", (socket: Socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address();
  if (address === null || typeof address === "string") {
    server.close();
    throw new Error("fake llm listener has no port");
  }
  port = address.port;

  let closing: Promise<void> | undefined;
  return {
    origin: `http://127.0.0.1:${port}`,
    calls(filter?: { shape?: LlmShape; callHeader?: string }): FakeLlmCall[] {
      return records
        .filter((call) => filter?.shape === undefined || call.shape === filter.shape)
        .filter((call) => filter?.callHeader === undefined || call.callHeader === filter.callHeader)
        .map((call) => ({ ...call, schemaKeys: [...call.schemaKeys] }));
    },
    close(): Promise<void> {
      closing ??= new Promise<void>((resolve) => {
        server.close(() => resolve());
        for (const socket of sockets) {
          socket.destroy();
        }
      });
      return closing;
    },
  };
}
