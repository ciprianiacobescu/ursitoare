/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { ADMIN_PAGES } from "../admin/pages.ts";
import { CONTEXT_PAGES } from "../context/pages.ts";
import { FLOW_PAGES } from "../flows/pages.ts";
import { LLM_PAGES } from "../llm/pages.ts";
import { RUN_PAGES } from "../runs/pages.ts";
import { TOOL_PAGES } from "../tools/pages.ts";
import type { NavItem } from "./features.ts";
import { NAV_GROUP_LABELS, NAV_GROUP_OF, navGroups } from "./nav-groups.ts";

const EXPECTED: Record<string, string> = {
  home: "home",
  flows: "build",
  runs: "build",
  "admin-users": "admin",
  "admin-roles-teams": "admin",
  "admin-group-mappings": "admin",
  "admin-audit": "admin",
  "admin-tool-servers": "admin",
  "admin-grants": "admin",
  "admin-policies": "admin",
  "admin-models": "admin",
  "admin-context-sources": "admin",
};

const ADMIN_IDS = [
  "admin-users",
  "admin-roles-teams",
  "admin-group-mappings",
  "admin-audit",
  "admin-tool-servers",
  "admin-grants",
  "admin-policies",
];

function item(id: string): NavItem {
  return { id, path: "/" + id, label: id };
}

function shape(items: readonly NavItem[]): [string, string | null, string[]][] {
  return navGroups(items).map((group) => [group.id, group.label, group.items.map((i) => i.id)]);
}

test("C-e722bbf4 the map holds eleven ids and admin-models closes the admin group", () => {
  assert.deepEqual(Object.keys(NAV_GROUP_OF).sort(), Object.keys(EXPECTED).sort());
  for (const [id, group] of Object.entries(EXPECTED)) {
    assert.equal(NAV_GROUP_OF[id], group, `${id} is in the ${group} group`);
  }

  const tables: readonly (readonly { id: string; navLabel: string | null }[])[] = [
    ADMIN_PAGES,
    TOOL_PAGES,
    LLM_PAGES,
    CONTEXT_PAGES,
    FLOW_PAGES,
    RUN_PAGES,
  ];
  const gathered = [
    "home",
    ...tables.flatMap((table) =>
      table.filter((page) => page.navLabel !== null).map((page) => page.id),
    ),
  ];
  assert.deepEqual(gathered.sort(), Object.keys(NAV_GROUP_OF).sort());
  assert.equal(new Set(gathered).size, gathered.length, "each navigation id is gathered once");

  assert.deepEqual(NAV_GROUP_LABELS, { home: null, build: "Build", admin: "Admin", more: "More" });
  assert.equal(FLOW_PAGES.find((page) => page.id === "flow-editor")?.navLabel, null);
  assert.equal(RUN_PAGES.find((page) => page.id === "run")?.navLabel, null);
  assert.equal(Object.hasOwn(NAV_GROUP_OF, "flow-editor"), false);
  assert.equal(Object.hasOwn(NAV_GROUP_OF, "run"), false);

  assert.deepEqual(
    shape(
      ["home", ...ADMIN_IDS, "flows", "runs", "admin-models", "admin-context-sources"].map(item),
    ),
    [
      ["home", null, ["home"]],
      ["build", "Build", ["flows", "runs"]],
      ["admin", "Admin", [...ADMIN_IDS, "admin-models", "admin-context-sources"]],
    ],
  );
});
