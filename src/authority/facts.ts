import { createHash } from "node:crypto";

import type { Catalogue, Flow } from "../authoring/index.ts";
import { augmentedSuccessors, hookPlacements, stableStringify, valueFields } from "../authoring/index.ts";
import type { AuthorityFacts, FactResolvers, GuardFact, LlmNodeView, Residency } from "./types.ts";

type EffectName = AuthorityFacts["effects"][number];

const LLM_KINDS = ["llm.extract", "llm.generate", "llm.decide", "agent"] as const;
const TUNED_KINDS: readonly unknown[] = LLM_KINDS;
const EFFECT_NAMES: readonly unknown[] = ["read", "write", "send", "pay"];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function byCodeUnit(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function sortedUnique(values: Iterable<string>): string[] {
  return [...new Set(values)].sort(byCodeUnit);
}

export function authorityFactsOf(
  flow: Flow,
  catalogue: Catalogue,
  resolvers: FactResolvers,
): AuthorityFacts {
  const nodes: unknown = isObject(flow) ? (flow as unknown as Record<string, unknown>).nodes : undefined;
  const entries: [string, Record<string, unknown>][] = [];
  if (isObject(nodes)) {
    for (const [id, node] of Object.entries(nodes)) {
      if (isObject(node)) entries.push([id, node]);
    }
  }

  const tools = new Set<string>();
  const blockNodes: [string, string][] = [];
  const tokens = new Set<string>();
  const views: LlmNodeView[] = [];

  for (const [id, node] of entries) {
    if (node.kind === "block" && typeof node.uses === "string") {
      tools.add(node.uses);
      blockNodes.push([id, node.uses]);
    }
    const placements = hookPlacements(flow, id, catalogue);
    for (const placement of [...placements.pre, ...placements.post]) {
      const hook = placement.hook as unknown as Record<string, unknown>;
      if (hook.kind === "block" && typeof hook.uses === "string") tools.add(hook.uses);
    }
    if (node.kind === "agent" && Array.isArray(node.tools)) {
      for (const tool of node.tools) if (typeof tool === "string") tools.add(tool);
    }
    if (TUNED_KINDS.includes(node.kind)) {
      if (Array.isArray(node.skills)) {
        for (const skill of node.skills) if (typeof skill === "string") tokens.add(`skill:${skill}`);
      }
      if (Array.isArray(node.context)) {
        for (const entry of node.context) {
          if (isObject(entry) && typeof entry.source === "string") tokens.add(`context:${entry.source}`);
        }
      }
      views.push({
        nodeId: id,
        kind: node.kind as LlmNodeView["kind"],
        profile: typeof node.profile === "string" ? node.profile : null,
        modelProfile: typeof node.model_profile === "string" ? node.model_profile : null,
      });
    }
  }

  const toolList = [...tools].sort(byCodeUnit);
  const effectOf = new Map<string, EffectName>();
  const effects = new Set<EffectName>();
  for (const tool of toolList) {
    const effect: unknown = catalogue.block(tool)?.effect;
    if (EFFECT_NAMES.includes(effect)) {
      effectOf.set(tool, effect as EffectName);
      effects.add(effect as EffectName);
    }
  }

  const consequentialNodes: string[] = [];
  for (const [id, uses] of blockNodes) {
    const effect = effectOf.get(uses);
    if (effect === "write" || effect === "send" || effect === "pay") consequentialNodes.push(id);
  }

  const hosts = new Set<string>();
  const credentials = new Set<string>();
  for (const tool of toolList) {
    for (const host of resolvers.egressHostsOf(tool)) if (typeof host === "string") hosts.add(host);
  }
  for (const tool of toolList) {
    const credential: unknown = resolvers.credentialOf(tool);
    if (typeof credential === "string" && credential !== "") credentials.add(credential);
  }

  const pairs = new Map<string, Residency>();
  for (const view of views) {
    const answer = resolvers.residencyOf({ ...view });
    if (answer === null || answer === undefined) continue;
    const key = JSON.stringify([answer.provider, answer.region]);
    if (!pairs.has(key)) pairs.set(key, { provider: answer.provider, region: answer.region });
  }
  const residency = [...pairs.values()].sort(
    (a, b) => byCodeUnit(a.provider, b.provider) || byCodeUnit(a.region, b.region),
  );

  const successors = augmentedSuccessors(flow, catalogue);
  const nodeById = new Map(entries);
  const reachesSendOrPay = (node: Record<string, unknown>): boolean => {
    if (!isObject(node.cases)) return false;
    const stack: string[] = [];
    for (const target of Object.values(node.cases)) {
      if (typeof target === "string" && nodeById.has(target)) stack.push(target);
    }
    const seen = new Set<string>();
    while (stack.length > 0) {
      const id = stack.pop() as string;
      if (seen.has(id)) continue;
      seen.add(id);
      const current = nodeById.get(id);
      if (current !== undefined && current.kind === "block" && typeof current.uses === "string") {
        const effect = effectOf.get(current.uses);
        if (effect === "send" || effect === "pay") return true;
      }
      for (const next of successors.get(id) ?? []) if (!seen.has(next)) stack.push(next);
    }
    return false;
  };
  const guards: GuardFact[] = [];
  for (const view of views) {
    const node = nodeById.get(view.nodeId);
    if (node === undefined || view.kind !== "llm.decide" || !reachesSendOrPay(node)) continue;
    const behaviour = resolvers.behaviourOf({ ...view });
    const digest = createHash("sha256")
      .update(
        stableStringify({
          instructions: node.instructions,
          outcomes: node.outcomes,
          cases: node.cases,
          input: valueFields(node),
          profile: view.profile,
          modelProfile: view.modelProfile,
          behaviour,
        }),
        "utf8",
      )
      .digest("hex");
    guards.push({ nodeId: view.nodeId, digest });
  }
  guards.sort((a, b) => byCodeUnit(a.nodeId, b.nodeId));

  return {
    tools: toolList,
    effects: [...effects].sort(byCodeUnit),
    consequentialNodes: sortedUnique(consequentialNodes),
    egressHosts: sortedUnique(hosts),
    credentials: sortedUnique(credentials),
    skillsAndContext: sortedUnique(tokens),
    residency,
    guards,
  };
}
