import type { FastifyInstance } from "fastify";

import { buildServer, installPep, registerGrantRoutes } from "../../../src/api/index.ts";
import { registerAuthorRoutes } from "../../../src/api/author-routes.ts";
import type { KeyMaterial } from "../../../src/audit/index.ts";
import type { BlockDef } from "../../../src/authoring/index.ts";
import { Secret } from "../../../src/config/index.ts";
import type { Clock } from "../../../src/core/index.ts";
import { sequentialIds } from "../../../src/core/index.ts";
import { createGateway, createVaultWriter, mintkeyTenantId } from "../../../src/gateway/index.ts";
import { createPolicyRuntime, deployPolicySet } from "../../../src/grants/index.ts";
import type { PolicyRuntime } from "../../../src/grants/index.ts";
import { createTestSession } from "../api-session.ts";
import {
  aliasGrantSources,
  createAliasGrantTx,
  createModelAliasTx,
  createProfileVersionTx,
  defaultAdapters,
  getLlmProvider,
  moveProfileAliasTx,
  profileCatalogueExtension,
  registerLlmProviderTx,
} from "../../../src/llm/index.ts";
import type { LlmCallDeps } from "../../../src/llm/index.ts";
import { createLogger, noopTracer } from "../../../src/observability/index.ts";
import { defaultSrcDir } from "../../../src/pdp/index.ts";
import {
  composeCatalogueExtensions,
  contextCatalogueExtension,
  createFlow,
  importCatalogue,
  loadRegistryCatalogue,
  registerContextSourceTx,
  saveFlowVersion,
  validateVersion,
} from "../../../src/registry/index.ts";
import type { TenantContext } from "../../../src/tenancy/index.ts";
import { withTenantTx } from "../../../src/tenancy/index.ts";
import { readCatalogueDocument } from "../catalogue/document.ts";
import type { FakeEgress } from "../fake-egress/index.ts";
import { startFakeEgress } from "../fake-egress/index.ts";
import type { FakeLlm } from "../fake-llm/index.ts";
import { startFakeLlm } from "../fake-llm/index.ts";
import { seedFlowActors } from "../flow-actors.ts";
import type { TestDatabase } from "../pg.ts";
import { withTestDatabase } from "../pg.ts";
import { seedTwoTenants } from "../tenants.ts";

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

const BASE_URL = "http://127.0.0.1:8080";
const T0 = "2026-12-04T10:00:00.000Z";
const KEY: KeyMaterial = { reveal: () => "k".repeat(64) };
const SERVICE = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e11";
const ORIGIN = "https://llm.fake.test";
const FLOW = "ap-limit-check";
const SOURCE_URI = "resource://policies/ap-limits";
const SOURCE_TEXT = "AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.";
const FALLBACK_USAGE = { input: 1200, output: 150 };
const MAX_IMPORT = 200;
const PEOPLE = ["alice", "bob", "carol", "dave"] as const;
const HUMAN = [
  'ursitoare: "0.1"',
  `flow: ${FLOW}`,
  "version: 1.0.0",
  "inputs: { type: object }",
  "start: done",
  "nodes:",
  "  done: { kind: end, status: completed }",
  "",
].join("\n");

interface Session {
  cookie: string;
  userId: string;
  csrfToken: string;
}

function silentLogger() {
  return createLogger({ level: "silent", destination: { write(_line: string): void {} } });
}

function generatedBlocks(total: number, props: number): Record<string, BlockDef> {
  const out: Record<string, BlockDef> = {};
  const generated = Math.max(0, total - 20);
  for (let n = 0; n < generated; n += 1) {
    const id = String(n).padStart(3, "0");
    const properties: Record<string, { type: "string" }> = {};
    const required: string[] = [];
    for (let p = 1; p <= props; p += 1) {
      const name = `p${String(p).padStart(3, "0")}`;
      properties[name] = { type: "string" };
      required.push(name);
    }
    out[`gen.b${id}@1`] = {
      effect: "read",
      description: n === 0 ? "x".repeat(300) : `Generated block ${id}.`,
      input: { type: "object", properties, required },
      output: { type: "object" },
    };
  }
  return out;
}

// The grants route takes `scope` and `args`; the rig accepts the shorthand `{ subject: { kind, id }, tool }`.
function grantBody(body: unknown): unknown {
  if (typeof body !== "object" || body === null || "scope" in body) return body;
  const given = body as { subject?: { kind?: string; id?: string }; tool?: unknown };
  const subject = given.subject;
  if (subject === undefined || typeof subject.id !== "string") return body;
  return {
    subject: subject.kind === "user" ? { kind: "user", userId: subject.id } : { kind: "role", role: subject.id },
    tool: given.tool,
    scope: { kind: "any_step" },
    args: [],
  };
}

function withDefaultUsage(fake: FakeLlm): FakeLlm {
  return {
    get origin(): string {
      return fake.origin;
    },
    calls: (filter) => fake.calls(filter),
    addRule: (rule) => {
      const fill = (reply: (typeof rule)["reply"]): (typeof rule)["reply"] =>
        Array.isArray(reply)
          ? (reply as readonly object[]).map((r) => ({ usage: FALLBACK_USAGE, ...r })) as unknown as typeof reply
          : ({ usage: FALLBACK_USAGE, ...(reply as object) } as unknown as typeof reply);
      fake.addRule({ ...rule, reply: fill(rule.reply) });
    },
    setDefaults: (d) => fake.setDefaults(d),
    reset: () => fake.reset(),
    close: () => fake.close(),
  };
}

export async function startAuthorRig(
  opts: { llm?: boolean; authorAlias?: string | null; blockCount?: number; blockProps?: number } = {},
): Promise<AuthorRig> {
  const db = await withTestDatabase();
  let rawFake: FakeLlm | undefined;
  let egress: FakeEgress | undefined;
  let server: FastifyInstance | undefined;
  try {
    let t = Date.parse(T0);
    const clock: Clock = { now: () => new Date(t) };
    const { a } = await seedTwoTenants(db);
    const ids = await seedFlowActors(
      db,
      a,
      [
        { subject: "alice", roles: ["author"], teams: ["finance"] },
        { subject: "bob", roles: ["approver"], teams: ["finance"] },
        { subject: "carol", roles: ["tenant_admin"], teams: [] },
        { subject: "dave", roles: ["author"], teams: ["ops"] },
      ],
      clock,
    );
    const sessions: Record<string, Session> = {};
    for (const who of PEOPLE) sessions[who] = await createTestSession(db, a, who, clock);
    const userOf = (who: (typeof PEOPLE)[number]): string => ids[who] ?? (sessions[who] as Session).userId;
    const users = {
      alice: userOf("alice"),
      bob: userOf("bob"),
      carol: userOf("carol"),
      dave: userOf("dave"),
    };
    const carol = { kind: "user", id: users.carol } as const;
    const aliasName = opts.authorAlias === undefined || opts.authorAlias === null ? "haiku-fast" : opts.authorAlias;
    const withAlias = opts.authorAlias !== null;

    const doc = readCatalogueDocument();
    const blocks: Record<string, BlockDef> = { ...doc.blocks, ...generatedBlocks(opts.blockCount ?? 20, opts.blockProps ?? 1) };
    const refs = Object.keys(blocks);
    for (let i = 0; i < refs.length; i += MAX_IMPORT) {
      const chunk: Record<string, BlockDef> = {};
      for (const ref of refs.slice(i, i + MAX_IMPORT)) chunk[ref] = blocks[ref] as BlockDef;
      await importCatalogue(db.appPool, a, chunk, { kind: "system", id: "operator:test" }, { clock });
    }

    await withTenantTx(db.appPool, a, async (tx) => {
      await registerLlmProviderTx(
        tx,
        a,
        { id: "claude", kind: "anthropic", origin: ORIGIN, region: "eu" },
        carol,
        { clock },
      );
      if (withAlias) {
        await createModelAliasTx(
          tx,
          a,
          aliasName,
          {
            providerId: "claude",
            model: "claude-haiku",
            snapshot: "haiku-2026-12-01",
            price: { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" },
          },
          carol,
          { clock },
        );
        await createProfileVersionTx(tx, a, "default", { modelAlias: aliasName }, carol, { clock });
        await moveProfileAliasTx(tx, a, "default", "production", 1, carol, { clock });
      }
      await registerContextSourceTx(
        tx,
        a,
        { uri: SOURCE_URI, title: "AP approval limits", ownerTeam: "finance", dataClass: "private", text: SOURCE_TEXT },
        carol,
        { clock, ids: sequentialIds(0) },
      );
    });

    const catalogueFor = (ctx: TenantContext) =>
      loadRegistryCatalogue(
        db.appPool,
        ctx,
        composeCatalogueExtensions(profileCatalogueExtension, contextCatalogueExtension),
      );
    await withTenantTx(db.appPool, a, async (tx) => {
      await createFlow(tx, a, { name: FLOW, ownerTeam: "finance" }, { kind: "user", userId: users.alice }, { clock });
      const saved = await saveFlowVersion(
        tx,
        a,
        { flowId: FLOW, format: "yaml", text: HUMAN },
        { kind: "user", userId: users.alice },
        { clock },
      );
      await validateVersion(
        tx,
        a,
        { flowId: FLOW, hash: saved.version.hash, catalogue: await catalogueFor(a) },
        { kind: "user", userId: users.alice },
        { clock },
      );
    });

    const runtime: PolicyRuntime = await createPolicyRuntime({
      pool: db.appPool,
      srcDir: defaultSrcDir(),
      clock,
      ids: sequentialIds(5000),
      logger: silentLogger(),
      extraSources: aliasGrantSources(),
    });
    let deploys = 0;
    const deploy = async (cedar = ""): Promise<void> => {
      deploys += 1;
      // A deployed policy needs an id annotation; a statement given bare gets one.
      let n = 0;
      const source = cedar.replace(/^(permit|forbid)\b/gm, (head) => {
        n += 1;
        return `@id("rig-${deploys}-${n}") ${head}`;
      });
      await deployPolicySet(runtime, db.appPool, a, source, carol, { clock });
    };
    if (withAlias) {
      await withTenantTx(db.appPool, a, (tx) =>
        createAliasGrantTx(tx, a, { subject: { kind: "role", role: "author" }, modelAlias: aliasName }, carol, {
          clock,
          ids: sequentialIds(0),
        }),
      );
    }
    await deploy();

    rawFake = await startFakeLlm({ fallback: { text: "", usage: FALLBACK_USAGE } });
    const fake = withDefaultUsage(rawFake);
    let llm: LlmCallDeps | null = null;
    if (opts.llm !== false) {
      egress = await startFakeEgress({ now: () => clock.now() });
      egress.addUpstream("llm.fake.test", rawFake.origin);
      const writer = createVaultWriter(
        {
          url: egress.vaultUrl,
          identity: egress.vaultAdmin.identity,
          token: new Secret(egress.vaultAdmin.token),
        },
        { logger: silentLogger() },
      );
      await writer.putCredential({
        tenantId: mintkeyTenantId(a.tenantId),
        serviceId: SERVICE,
        authScheme: "API_KEY_HEADER",
        value: new TextEncoder().encode("kv-" + "anthropic-" + "7c" + "1d"),
        headerName: "x-api-key",
        callerActorId: users.carol,
        targetUrl: ORIGIN,
      });
      const gateway = createGateway(
        {
          brokerUrl: egress.brokerUrl,
          proxyUrl: egress.proxyUrl,
          brokerToken: new Secret(egress.brokerServiceToken),
          agentId: "ursitoare-engine",
          vault: null,
        },
        { clock, logger: silentLogger() },
      );
      llm = {
        pool: db.appPool,
        policy: runtime.engine,
        gateway,
        adapters: defaultAdapters(),
        services: { resolveProvider: async () => ({ serviceId: SERVICE, origin: ORIGIN }) },
        providers: { get: (ctx, id) => getLlmProvider(db.appPool, ctx, id) },
        clock,
      };
    }

    server = await buildServer({
      version: "0.0.0",
      ids: sequentialIds(100),
      logger: silentLogger(),
      tracer: noopTracer,
    });
    installPep(server, { pool: db.appPool, engine: runtime.engine, clock, publicBaseUrl: BASE_URL });
    registerGrantRoutes(server, { pool: db.appPool, clock, ids: sequentialIds(0), engineKey: KEY });
    registerAuthorRoutes(server, {
      pool: db.appPool,
      clock,
      ids: sequentialIds(0),
      engineKey: KEY,
      policy: runtime.engine,
      llm,
      catalogueFor,
      authorAlias: opts.authorAlias === null ? "haiku-fast" : aliasName,
    });
    const app = server;
    const fakeToClose = rawFake;
    const egressToClose = egress;

    return {
      db,
      a,
      fake,
      users,
      post: async (who, url, body, headers = {}) => {
        const session = sessions[who];
        if (session === undefined) throw new Error(`no session for ${who}`);
        // A grant is revoked by `DELETE /api/v1/grants/:id`; the rig takes `POST .../revoke` as its shorthand.
        const revoke = /^(\/api\/v1\/grants\/[^/]+)\/revoke$/.exec(url);
        const sent = {
          headers: { cookie: session.cookie, "x-csrf-token": session.csrfToken, ...headers },
        };
        const res =
          revoke === null
            ? await app.inject({
                method: "POST",
                url,
                ...sent,
                payload: (url === "/api/v1/grants" ? grantBody(body) : body) as object,
              })
            : await app.inject({ method: "DELETE", url: revoke[1] as string, ...sent });
        const out: Record<string, string> = {};
        for (const [name, value] of Object.entries(res.headers)) {
          out[name] = Array.isArray(value) ? value.join(", ") : String(value);
        }
        let parsed: unknown;
        try {
          parsed = res.json();
        } catch {
          parsed = res.body;
        }
        return { status: res.statusCode, headers: out, body: parsed };
      },
      deploy,
      advance: (ms) => {
        t += ms;
      },
      close: async () => {
        await app.close().catch(() => undefined);
        await fakeToClose.close().catch(() => undefined);
        await egressToClose?.close().catch(() => undefined);
        await db.close();
      },
    };
  } catch (error) {
    await server?.close().catch(() => undefined);
    await rawFake?.close().catch(() => undefined);
    await egress?.close().catch(() => undefined);
    await db.close().catch(() => undefined);
    throw error;
  }
}
