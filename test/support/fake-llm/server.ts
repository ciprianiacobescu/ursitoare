import { createHash } from "node:crypto";
import http from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Socket } from "node:net";

import type { FakeLlmCall, FakeLlmOptions, FakeLlmReply, FakeLlmRule, LlmShape } from "./index.ts";
import { FAKE_LLM_HOST, SHAPE_PATHS } from "./index.ts";
import { cassetteKey, replayCassette, type Cassette, type CassetteEntry } from "./cassette.ts";
import {
  anthropicBuffered,
  anthropicStream,
  chatBuffered,
  chatStream,
  errorBody,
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
  addRule(rule: FakeLlmRule): void;
  setDefaults(defaults: { headerDelayMs?: number; cadenceMs?: number }): void;
  reset(): void;
  close(): Promise<void>;
}

interface WriteKnobs {
  headerDelayMs: number;
  cadenceMs: number;
  dropAfterEvents: number | undefined;
}

interface RuleState {
  id: string;
  when: FakeLlmRule["when"];
  reply: FakeLlmRule["reply"];
  times: number | undefined;
  matches: number;
}

const RULE_ID_PATTERN = /^[a-z][a-z0-9_-]{0,63}$/;

function invalidRule(message: string): RangeError {
  return new RangeError(message);
}

function checkRuleId(id: unknown): asserts id is string {
  if (typeof id !== "string" || !RULE_ID_PATTERN.test(id)) {
    throw invalidRule(`rule id ${JSON.stringify(id)} is not a valid id`);
  }
}

const WHEN_MEMBERS = new Set([
  "shape",
  "model",
  "systemIncludes",
  "userIncludes",
  "schemaHasKey",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkRange(value: unknown, member: string, min: number, max: number): void {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw invalidRule(`${member} must be an integer between ${min} and ${max}`);
  }
}

function validateReply(reply: FakeLlmReply): void {
  if (!isRecord(reply)) {
    throw invalidRule("reply must be an object");
  }
  if (reply.text !== undefined && reply.json !== undefined) {
    throw invalidRule("text cannot be combined with json");
  }
  if (reply.model === "") {
    throw invalidRule("model must not be empty");
  }
  if (reply.stop === "") {
    throw invalidRule("stop must not be empty");
  }
  if (reply.usage !== undefined) {
    if (!isRecord(reply.usage)) {
      throw invalidRule("usage must be an object");
    }
    checkRange(reply.usage.input, "usage", 0, 10000000);
    checkRange(reply.usage.output, "usage", 0, 10000000);
  }
  if (reply.chunks !== undefined) {
    checkRange(reply.chunks, "chunks", 1, 1000);
  }
  if (reply.cadenceMs !== undefined) {
    checkRange(reply.cadenceMs, "cadenceMs", 0, 10000);
  }
  if (reply.headerDelayMs !== undefined) {
    checkRange(reply.headerDelayMs, "headerDelayMs", 0, 120000);
  }
  if (reply.dropAfterEvents !== undefined) {
    checkRange(reply.dropAfterEvents, "dropAfterEvents", 0, 100000);
  }
  if (reply.status !== undefined) {
    checkRange(reply.status, "status", 400, 599);
  }
}

function validateWhen(when: FakeLlmRule["when"]): void {
  if (!isRecord(when)) {
    throw invalidRule("when must be an object");
  }
  for (const member of Object.keys(when)) {
    if (!WHEN_MEMBERS.has(member)) {
      throw invalidRule(`when member ${member} is unknown`);
    }
  }
  if (when.shape !== undefined && !(when.shape in SHAPE_PATHS)) {
    throw invalidRule("when shape is unknown");
  }
  for (const member of ["model", "systemIncludes", "userIncludes", "schemaHasKey"] as const) {
    const value = when[member];
    if (value !== undefined && typeof value !== "string") {
      throw invalidRule(`when member ${member} must be a string`);
    }
  }
}

function validateRule(rule: FakeLlmRule): void {
  checkRuleId(rule.id);
  validateWhen(rule.when);
  if (rule.times !== undefined) {
    checkRange(rule.times, "times", 1, 1000000);
  }
  const replies: readonly unknown[] = Array.isArray(rule.reply) ? rule.reply : [rule.reply];
  if (replies.length === 0) {
    throw invalidRule("reply list must not be empty");
  }
  for (const reply of replies) {
    validateReply(reply as FakeLlmReply);
  }
}

const CASSETTE_KEY = /^[0-9a-f]{64}$/;

function validateCassette(value: unknown): CassetteEntry[] {
  if (!isRecord(value) || value["version"] !== 1 || !Array.isArray(value["entries"])) {
    throw invalidRule("cassette must be { version: 1, entries: [...] }");
  }
  const entries = value["entries"] as readonly unknown[];
  const seen = new Set<string>();
  const copy: CassetteEntry[] = [];
  for (let index = 0; index < entries.length; index += 1) {
    const raw = entries[index];
    const member = `cassette.entries[${index}]`;
    if (!isRecord(raw)) {
      throw invalidRule(`${member} must be an object`);
    }
    const key = raw["key"];
    if (typeof key !== "string" || !CASSETTE_KEY.test(key)) {
      throw invalidRule(`${member} key is not 64 lowercase hex digits`);
    }
    const shape = raw["shape"];
    if (typeof shape !== "string" || !(shape in SHAPE_PATHS)) {
      throw invalidRule(`${member} shape is not an LlmShape`);
    }
    const model = raw["model"];
    if (typeof model !== "string" || model === "") {
      throw invalidRule(`${member} model is empty`);
    }
    const provenance = raw["provenance"];
    if (provenance !== "documented" && provenance !== "recorded") {
      throw invalidRule(`${member} provenance is neither documented nor recorded`);
    }
    const identity = `${shape}\u0000${key}`;
    if (seen.has(identity)) {
      throw invalidRule(`${member} repeats the shape and key of an earlier entry`);
    }
    seen.add(identity);
    try {
      validateReply(raw["reply"] as FakeLlmReply);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw invalidRule(`${member}.reply: ${message}`);
    }
    copy.push({
      key,
      shape: shape as LlmShape,
      model,
      reply: raw["reply"] as FakeLlmReply,
      provenance,
    });
  }
  return copy;
}

function ruleStateOf(rule: FakeLlmRule): RuleState {
  validateRule(rule);
  return {
    id: rule.id,
    when: rule.when,
    reply: rule.reply,
    times: rule.times,
    matches: 0,
  };
}

function ruleStateList(rules: readonly FakeLlmRule[]): RuleState[] {
  const states = rules.map(ruleStateOf);
  const ids = new Set<string>();
  for (const state of states) {
    if (ids.has(state.id)) {
      throw invalidRule(`rule id ${state.id} is already live`);
    }
    ids.add(state.id);
  }
  return states;
}

interface PromptText {
  system: string;
  user: string;
}

function ruleMatches(
  rule: RuleState,
  shape: LlmShape,
  model: string,
  prompt: PromptText,
  schemaKeys: readonly string[],
): boolean {
  if (rule.times !== undefined && rule.matches >= rule.times) {
    return false;
  }
  const when = rule.when;
  if (when.shape !== undefined && when.shape !== shape) {
    return false;
  }
  if (when.model !== undefined && when.model !== model) {
    return false;
  }
  if (when.systemIncludes !== undefined && !prompt.system.includes(when.systemIncludes)) {
    return false;
  }
  if (when.userIncludes !== undefined && !prompt.user.includes(when.userIncludes)) {
    return false;
  }
  if (when.schemaHasKey !== undefined && !schemaKeys.includes(when.schemaHasKey)) {
    return false;
  }
  return true;
}

function replyForMatch(rule: RuleState): FakeLlmReply {
  const reply = rule.reply;
  if (!Array.isArray(reply)) {
    return reply as FakeLlmReply;
  }
  const index = Math.min(rule.matches, reply.length - 1);
  return (reply[index] ?? {}) as FakeLlmReply;
}

function selectRule(
  rules: readonly RuleState[],
  shape: LlmShape,
  model: string,
  prompt: PromptText,
  schemaKeys: readonly string[],
): { id: string; reply: FakeLlmReply } | null {
  for (const rule of rules) {
    if (ruleMatches(rule, shape, model, prompt, schemaKeys)) {
      const reply = replyForMatch(rule);
      rule.matches += 1;
      return { id: rule.id, reply };
    }
  }
  return null;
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

function eventText(event: FakeLlmEvent, mode: "sse" | "ndjson"): string {
  if (mode === "ndjson") {
    return `${JSON.stringify(event.data)}\n`;
  }
  const eventLine = event.event === null ? "" : `event: ${event.event}\n`;
  const data = typeof event.data === "string" ? event.data : JSON.stringify(event.data);
  return `${eventLine}data: ${data}\n\n`;
}

function writeFlushed(res: ServerResponse, text: string): Promise<void> {
  return new Promise((resolve) => {
    if (res.destroyed) {
      resolve();
      return;
    }
    const settle = (): void => {
      res.off("close", settle);
      res.off("error", settle);
      resolve();
    };
    res.once("close", settle);
    res.once("error", settle);
    res.write(text, settle);
  });
}

async function writeEvents(
  res: ServerResponse,
  events: readonly FakeLlmEvent[],
  mode: "sse" | "ndjson",
  headers: Record<string, string>,
  knobs: WriteKnobs,
  pause: (ms: number) => Promise<boolean>,
): Promise<void> {
  if (knobs.headerDelayMs > 0 && !(await pause(knobs.headerDelayMs))) {
    return;
  }
  if (res.destroyed || res.writableEnded) {
    return;
  }
  if (knobs.dropAfterEvents === 0 && events.length > 0) {
    res.destroy();
    return;
  }
  res.writeHead(200, {
    "content-type":
      mode === "sse" ? "text/event-stream" : "application/x-ndjson; charset=utf-8",
    ...(mode === "sse" ? { "cache-control": "no-cache" } : {}),
    ...headers,
  });
  for (let index = 0; index < events.length; index += 1) {
    if (index > 0 && knobs.cadenceMs > 0 && !(await pause(knobs.cadenceMs))) {
      return;
    }
    if (res.destroyed) {
      return;
    }
    const text = eventText(events[index] as FakeLlmEvent, mode);
    if (knobs.dropAfterEvents === index + 1 && events.length > index + 1) {
      await writeFlushed(res, text);
      res.destroy();
      return;
    }
    res.write(text);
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
  const startRules = ruleStateList(opts.rules ?? []);
  if (opts.fallback !== undefined && opts.fallback !== null) {
    validateReply(opts.fallback);
  }
  const cassetteEntries = opts.cassette === undefined ? [] : validateCassette(opts.cassette);
  if (opts.cassetteOnly !== undefined && typeof opts.cassetteOnly !== "boolean") {
    throw invalidRule("cassetteOnly must be a boolean");
  }
  const cassetteOnly = opts.cassetteOnly ?? false;
  const cassette: Cassette = { version: 1, entries: cassetteEntries };
  let rules = startRules.map((state) => ({ ...state }));
  const defaults: { headerDelayMs: number | undefined; cadenceMs: number | undefined } = {
    headerDelayMs: undefined,
    cadenceMs: undefined,
  };
  let port = 0;
  let nextSeq = 0;
  const records: FakeLlmCall[] = [];
  const sockets = new Set<Socket>();
  const waiting = new Set<() => void>();
  let closed = false;

  function wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const state: { timer: NodeJS.Timeout | undefined } = { timer: undefined };
      const wake = (): void => {
        if (state.timer !== undefined) {
          clearTimeout(state.timer);
        }
        waiting.delete(wake);
        resolve();
      };
      state.timer = setTimeout(wake, ms);
      waiting.add(wake);
    });
  }

  async function pause(ms: number): Promise<boolean> {
    if (ms > 0) {
      await wait(ms);
    }
    return !closed;
  }

  function liveRuleIds(): Set<string> {
    return new Set(rules.map((rule) => rule.id));
  }

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const diagnostics = diagnosticHeaders(req);
    const host = (rawHeader(req, "host") ?? "").toLowerCase();
    if (host !== FAKE_LLM_HOST && host !== `127.0.0.1:${port}`) {
      req.resume();
      respond(res, 421, { error: "misdirected_request" }, diagnostics);
      return;
    }

    const path = pathOf(req.url ?? "/");
    let lookup = path;
    if (opts.basePath !== undefined) {
      const prefix = `${opts.basePath}/`;
      if (!path.startsWith(prefix)) {
        req.resume();
        respond(res, 404, { error: "not_found" }, diagnostics);
        return;
      }
      lookup = path.slice(opts.basePath.length);
    }
    const shape = shapeForPath(lookup);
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

    const hit = replayCassette(cassette, shape, read.body);
    let replySource: FakeLlmReply;
    if (hit !== null) {
      replySource = hit.reply;
    } else {
      if (cassetteOnly) {
        let key: string | null;
        try {
          key = cassetteKey(shape, read.body);
        } catch {
          key = null;
        }
        record(409);
        respond(res, 409, { error: "cassette_miss", key }, diagnostics);
        return;
      }
      const selected = selectRule(rules, shape, call.model, prompt, call.schemaKeys);
      if (selected !== null) {
        call.ruleId = selected.id;
        replySource = selected.reply;
      } else {
        const fallback = opts.fallback;
        if (fallback === undefined || fallback === null) {
          record(404);
          respond(res, 404, { error: "fake_llm_no_rule" }, diagnostics);
          return;
        }
        replySource = fallback;
      }
    }

    const reply = resolveReply(shape, body, replySource);
    const knobs: WriteKnobs = {
      headerDelayMs: replySource.headerDelayMs ?? defaults.headerDelayMs ?? 0,
      cadenceMs: replySource.cadenceMs ?? defaults.cadenceMs ?? 0,
      dropAfterEvents: replySource.dropAfterEvents,
    };
    const status = replySource.status;
    if (status !== undefined) {
      record(status);
      if (knobs.headerDelayMs > 0 && !(await pause(knobs.headerDelayMs))) {
        return;
      }
      respond(res, status, errorBody(shape, status), diagnostics);
      return;
    }
    record(200);
    if (shape === "anthropic_messages") {
      if (body.stream === true) {
        await writeEvents(res, anthropicStream(seq, reply), "sse", diagnostics, knobs, pause);
      } else {
        if (knobs.headerDelayMs > 0 && !(await pause(knobs.headerDelayMs))) {
          return;
        }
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
        await writeEvents(res, chatStream(seq, reply, includeUsage), "sse", diagnostics, knobs, pause);
      } else {
        if (knobs.headerDelayMs > 0 && !(await pause(knobs.headerDelayMs))) {
          return;
        }
        respond(res, 200, chatBuffered(seq, reply), diagnostics);
      }
      return;
    }
    if (shape === "openai_responses") {
      if (body.stream === true) {
        await writeEvents(res, responsesStream(seq, reply), "sse", diagnostics, knobs, pause);
      } else {
        if (knobs.headerDelayMs > 0 && !(await pause(knobs.headerDelayMs))) {
          return;
        }
        respond(res, 200, responsesBuffered(seq, reply), diagnostics);
      }
      return;
    }
    if (shape === "ollama_chat") {
      if (body.stream === false) {
        if (knobs.headerDelayMs > 0 && !(await pause(knobs.headerDelayMs))) {
          return;
        }
        respond(res, 200, ollamaBuffered(reply), diagnostics);
      } else {
        await writeEvents(res, ollamaStream(reply), "ndjson", diagnostics, knobs, pause);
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
    addRule(rule: FakeLlmRule): void {
      const state = ruleStateOf(rule);
      if (liveRuleIds().has(state.id)) {
        throw invalidRule(`rule id ${state.id} is already live`);
      }
      rules.push(state);
    },
    setDefaults(value: { headerDelayMs?: number; cadenceMs?: number }): void {
      if (value.headerDelayMs !== undefined) {
        checkRange(value.headerDelayMs, "headerDelayMs", 0, 120000);
      }
      if (value.cadenceMs !== undefined) {
        checkRange(value.cadenceMs, "cadenceMs", 0, 10000);
      }
      if (value.headerDelayMs !== undefined) {
        defaults.headerDelayMs = value.headerDelayMs;
      }
      if (value.cadenceMs !== undefined) {
        defaults.cadenceMs = value.cadenceMs;
      }
    },
    reset(): void {
      records.length = 0;
      nextSeq = 0;
      rules = startRules.map((state) => ({ ...state }));
      defaults.headerDelayMs = undefined;
      defaults.cadenceMs = undefined;
    },
    close(): Promise<void> {
      closing ??= new Promise<void>((resolve) => {
        closed = true;
        for (const wake of Array.from(waiting)) {
          wake();
        }
        server.close(() => resolve());
        for (const socket of sockets) {
          socket.destroy();
        }
      });
      return closing;
    },
  };
}
