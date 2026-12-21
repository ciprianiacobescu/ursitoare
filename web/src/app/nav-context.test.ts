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
  "admin-audit": "admin",
  "admin-context-sources": "admin",
  "admin-group-mappings": "admin",
  "admin-grants": "admin",
  "admin-models": "admin",
  "admin-policies": "admin",
  "admin-roles-teams": "admin",
  "admin-tool-servers": "admin",
  "admin-users": "admin",
  flows: "build",
  home: "home",
  runs: "build",
};

const ADMIN_IDS = [
  "admin-users",
  "admin-roles-teams",
  "admin-group-mappings",
  "admin-audit",
  "admin-tool-servers",
  "admin-grants",
  "admin-policies",
  "admin-models",
  "admin-context-sources",
];

function item(id: string): NavItem {
  return { id, path: "/" + id, label: id };
}

test("C-e722bbf4 the map holds twelve ids and admin-context-sources closes the admin group", () => {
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
  assert.equal(gathered.length, 12);

  assert.deepEqual(NAV_GROUP_LABELS, { home: null, build: "Build", admin: "Admin", more: "More" });
  assert.equal(Object.hasOwn(NAV_GROUP_OF, "flow-editor"), false);
  assert.equal(Object.hasOwn(NAV_GROUP_OF, "run"), false);

  const groups = navGroups(["home", "flows", "runs", ...ADMIN_IDS].map(item)).map((g) => [
    g.id,
    g.label,
    g.items.map((i) => i.id),
  ]);
  assert.deepEqual(groups, [
    ["home", null, ["home"]],
    ["build", "Build", ["flows", "runs"]],
    ["admin", "Admin", ADMIN_IDS],
  ]);
});
