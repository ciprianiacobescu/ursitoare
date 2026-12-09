import type { Catalogue } from "../../src/authoring/index.ts";
import type { Clock } from "../../src/core/index.ts";
import { upsertUserFromClaims } from "../../src/identity/index.ts";
import type {
  ModelAliasInput,
  ProfileVersionInput,
} from "../../src/llm/index.ts";
import {
  addModelAliasVersionTx,
  createModelAliasTx,
  createProfileVersionTx,
  moveProfileAliasTx,
  registerLlmProviderTx,
} from "../../src/llm/index.ts";
import type { Price } from "../../src/llm/index.ts";
import type { FlowActor } from "../../src/registry/index.ts";
import { createFlow, saveFlowVersion, validateVersion } from "../../src/registry/index.ts";
import type { TenantContext } from "../../src/tenancy/index.ts";
import { withTenantTx } from "../../src/tenancy/index.ts";
import { loadTestCatalogue } from "./catalogue/loader.ts";
import { seedFlowActors } from "./flow-actors.ts";
import { seedMockRunFlows } from "./mock-run-seed.ts";
import type { TestDatabase } from "./pg.ts";

const P1: Price = { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" };
const P3: Price = { inputMicrosPerMtok: 1500000, outputMicrosPerMtok: 5000000, currency: "USD" };

const INPUTS = {
  type: "object",
  properties: { invoice_id: { type: "string" } },
  required: ["invoice_id"],
};

const SCHEMA = {
  type: "object",
  properties: { vendor_name: { type: "string" } },
  required: ["vendor_name"],
};

const PAYLOAD = { invoice_id: "${{ inputs.invoice_id }}" };

export function editingCatalogue(): Catalogue {
  const base = loadTestCatalogue();
  return {
    ...base,
    modelProfile(ref: string) {
      if (
        ref === "default@production" ||
        ref === "careful@production" ||
        ref === "fast@production"
      ) {
        return { ref };
      }
      return base.modelProfile(ref);
    },
  };
}

function triageReadsV1(): string {
  return JSON.stringify({
    ursitoare: "0.1",
    flow: "triage-reads",
    version: "1.0.0",
    inputs: INPUTS,
    start: "fetch",
    nodes: {
      fetch: { kind: "block", uses: "invoices.get@1", with: PAYLOAD, next: "triage" },
      triage: {
        kind: "llm.decide",
        profile: "default@production",
        input: { text: "${{ nodes.fetch.output.raw_text }}" },
        instructions: "Pick the queue for this invoice.",
        outcomes: ["fast", "slow"],
        cases: { fast: "done", slow: "done" },
      },
      done: { kind: "end", status: "completed" },
    },
  });
}

function triageReadsV2(): string {
  return JSON.stringify({
    ursitoare: "0.1",
    flow: "triage-reads",
    version: "2.0.0",
    inputs: INPUTS,
    start: "fetch",
    nodes: {
      fetch: { kind: "block", uses: "invoices.get@1", with: PAYLOAD, next: "done" },
      done: { kind: "end", status: "completed" },
    },
  });
}

function triageNamed(): string {
  return JSON.stringify({
    ursitoare: "0.1",
    flow: "triage-named",
    version: "1.0.0",
    inputs: INPUTS,
    start: "pull",
    nodes: {
      pull: { kind: "block", uses: "invoices.get@1", with: PAYLOAD, next: "read" },
      read: {
        kind: "llm.extract",
        model_profile: "fast",
        input: { text: "${{ nodes.pull.output.raw_text }}" },
        instructions: "Extract the vendor name.",
        output_schema: SCHEMA,
        next: "done",
      },
      done: { kind: "end", status: "completed" },
    },
  });
}

function draftOnly(): string {
  return JSON.stringify({
    ursitoare: "0.1",
    flow: "draft-only",
    version: "1.0.0",
    inputs: INPUTS,
    start: "read",
    nodes: {
      read: {
        kind: "llm.extract",
        model_profile: "default",
        input: { text: "${{ inputs.invoice_id }}" },
        instructions: "Extract the vendor name.",
        output_schema: SCHEMA,
        next: "done",
      },
      done: { kind: "end", status: "completed" },
    },
  });
}

const VERSIONS: readonly ModelAliasInput[] = [
  {
    providerId: "fake_llm",
    model: "fake-haiku",
    snapshot: "fake-haiku-2026-12-01",
    price: P1,
  },
  {
    providerId: "us_llm",
    model: "fake-haiku",
    snapshot: "us-haiku-2026-12-02",
    price: P1,
  },
  {
    providerId: "us_llm",
    model: "fake-haiku",
    snapshot: "us-haiku-2026-12-15",
    price: P3,
  },
  {
    providerId: "fake_llm",
    model: "fake-haiku",
    snapshot: "fake-haiku-2026-12-15",
    price: P3,
  },
  {
    providerId: "fake_llm",
    model: "fake-haiku-big",
    snapshot: "fake-haiku-big-2026-12-15",
    price: P3,
  },
];

const PROFILE_VERSIONS: readonly { name: string; input: ProfileVersionInput }[] = [
  { name: "default", input: { modelAlias: "haiku-fast" } },
  { name: "default", input: { modelAlias: "haiku-fast", params: { temperature: 0.2 } } },
  { name: "careful", input: { modelAlias: "haiku-fast" } },
  { name: "careful", input: { modelAlias: "haiku-fast", params: { max_tokens: 256 } } },
  { name: "fast", input: { modelAlias: "haiku-fast" } },
];

export async function seedEditingWorld(
  db: TestDatabase,
  ctx: TenantContext,
  clock: Clock,
): Promise<Readonly<Record<"carol" | "alice" | "bob" | "walt" | "ada", string>>> {
  const users = await seedFlowActors(
    db,
    ctx,
    [
      { subject: "carol", roles: ["tenant_admin"], teams: [] },
      { subject: "alice", roles: ["author"], teams: ["finance"] },
      { subject: "bob", roles: ["author"], teams: ["ops"] },
      { subject: "walt", roles: ["approver"], teams: [] },
      { subject: "ada", roles: ["auditor"], teams: [] },
    ],
    clock,
  );
  await seedMockRunFlows(db, ctx, clock);

  const carol = users["carol"] ?? "";
  const actor = { kind: "user", id: carol } as const;
  const catalogue = editingCatalogue();

  await withTenantTx(db.appPool, ctx, async (tx) => {
    const seeder = await upsertUserFromClaims(
      tx,
      ctx,
      { issuer: "https://seed.test", subject: "editing-seed", name: "editing-seed" },
      { clock },
    );
    const flowActor: FlowActor = { kind: "user", userId: seeder.userId };

    await createFlow(tx, ctx, { name: "triage-reads", ownerTeam: "finance" }, flowActor, { clock });
    await createFlow(tx, ctx, { name: "triage-named", ownerTeam: "finance" }, flowActor, { clock });
    await createFlow(tx, ctx, { name: "draft-only", ownerTeam: "finance" }, flowActor, { clock });

    const first = await saveFlowVersion(
      tx,
      ctx,
      { flowId: "triage-reads", format: "json", text: triageReadsV1() },
      flowActor,
      { clock },
    );
    await validateVersion(
      tx,
      ctx,
      { flowId: "triage-reads", hash: first.version.hash, catalogue },
      flowActor,
      { clock },
    );
    const second = await saveFlowVersion(
      tx,
      ctx,
      { flowId: "triage-reads", format: "json", text: triageReadsV2() },
      flowActor,
      { clock },
    );
    await validateVersion(
      tx,
      ctx,
      { flowId: "triage-reads", hash: second.version.hash, catalogue },
      flowActor,
      { clock },
    );

    const named = await saveFlowVersion(
      tx,
      ctx,
      { flowId: "triage-named", format: "json", text: triageNamed() },
      flowActor,
      { clock },
    );
    await validateVersion(
      tx,
      ctx,
      { flowId: "triage-named", hash: named.version.hash, catalogue },
      flowActor,
      { clock },
    );

    await saveFlowVersion(
      tx,
      ctx,
      { flowId: "draft-only", format: "json", text: draftOnly() },
      flowActor,
      { clock },
    );

    await registerLlmProviderTx(
      tx,
      ctx,
      { id: "fake_llm", kind: "anthropic", origin: "https://llm.fake.test", region: "eu" },
      actor,
      { clock },
    );
    await registerLlmProviderTx(
      tx,
      ctx,
      { id: "us_llm", kind: "openai_chat", origin: "https://us-llm.fake.test", region: "us" },
      actor,
      { clock },
    );

    for (const [index, input] of VERSIONS.entries()) {
      if (index === 0) {
        await createModelAliasTx(tx, ctx, "haiku-fast", input, actor, { clock });
      } else {
        await addModelAliasVersionTx(tx, ctx, "haiku-fast", input, actor, { clock });
      }
    }

    for (const { name, input } of PROFILE_VERSIONS) {
      await createProfileVersionTx(tx, ctx, name, input, actor, { clock });
    }
    await moveProfileAliasTx(tx, ctx, "default", "production", 1, actor, { clock });
    await moveProfileAliasTx(tx, ctx, "careful", "production", 1, actor, { clock });
  });

  return {
    carol,
    alice: users["alice"] ?? "",
    bob: users["bob"] ?? "",
    walt: users["walt"] ?? "",
    ada: users["ada"] ?? "",
  };
}
