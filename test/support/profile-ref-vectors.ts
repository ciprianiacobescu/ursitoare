// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { ProfileRefCopy } from "../../src/llm/profile-ref.ts";

const N64 = "a" + "b".repeat(63);
const N65 = "a" + "b".repeat(64);
const A32 = "p" + "q".repeat(31);
const A33 = "p" + "q".repeat(32);

export const PROFILE_REF_VECTORS: readonly {
  field: "profile" | "model_profile";
  text: string;
  parsed: ProfileRefCopy | null;
  key: string | null;
}[] = [
  {
    field: "profile",
    text: "invoice-extract@production",
    parsed: { kind: "profile_alias", name: "invoice-extract", alias: "production" },
    key: "invoice-extract@production",
  },
  {
    field: "model_profile",
    text: "fast",
    parsed: { kind: "model_profile", name: "fast" },
    key: "fast@production",
  },
  {
    field: "profile",
    text: "a@b",
    parsed: { kind: "profile_alias", name: "a", alias: "b" },
    key: "a@b",
  },
  {
    field: "profile",
    text: "a_b-c@x_y-z",
    parsed: { kind: "profile_alias", name: "a_b-c", alias: "x_y-z" },
    key: "a_b-c@x_y-z",
  },
  {
    field: "profile",
    text: `${N64}@${A32}`,
    parsed: { kind: "profile_alias", name: N64, alias: A32 },
    key: `${N64}@${A32}`,
  },
  {
    field: "model_profile",
    text: N64,
    parsed: { kind: "model_profile", name: N64 },
    key: `${N64}@production`,
  },
  { field: "profile", text: "fast", parsed: null, key: null },
  { field: "profile", text: "A@b", parsed: null, key: null },
  { field: "profile", text: "a@b@c", parsed: null, key: null },
  { field: "profile", text: "a@1", parsed: null, key: null },
  { field: "profile", text: "-a@b", parsed: null, key: null },
  { field: "profile", text: "a@b\n", parsed: null, key: null },
  { field: "profile", text: " a@b", parsed: null, key: null },
  { field: "profile", text: "é@b", parsed: null, key: null },
  { field: "profile", text: "", parsed: null, key: null },
  { field: "profile", text: `${N65}@b`, parsed: null, key: null },
  { field: "profile", text: `a@${A33}`, parsed: null, key: null },
  { field: "model_profile", text: "fast@production", parsed: null, key: null },
  { field: "model_profile", text: "Fast", parsed: null, key: null },
  { field: "model_profile", text: N65, parsed: null, key: null },
  { field: "model_profile", text: "", parsed: null, key: null },
];

export const EFFECTIVE_VECTORS: readonly {
  node: { profile?: unknown; model_profile?: unknown };
  field: "profile" | "model_profile";
  text: string;
  key: string;
}[] = [
  { node: { profile: "x@y" }, field: "profile", text: "x@y", key: "x@y" },
  {
    node: { model_profile: "fast" },
    field: "model_profile",
    text: "fast",
    key: "fast@production",
  },
  { node: {}, field: "profile", text: "default@production", key: "default@production" },
  {
    node: { profile: "x@y", model_profile: "fast" },
    field: "profile",
    text: "x@y",
    key: "x@y",
  },
  {
    node: { profile: 5, model_profile: "fast" },
    field: "model_profile",
    text: "fast",
    key: "fast@production",
  },
  {
    node: { profile: null, model_profile: null },
    field: "profile",
    text: "default@production",
    key: "default@production",
  },
  {
    node: { model_profile: "default" },
    field: "model_profile",
    text: "default",
    key: "default@production",
  },
  { node: { profile: "fast" }, field: "profile", text: "fast", key: "fast" },
  {
    node: { model_profile: "Bad Name" },
    field: "model_profile",
    text: "Bad Name",
    key: "Bad Name",
  },
];
