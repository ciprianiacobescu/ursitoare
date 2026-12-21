/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import type { CapabilityState } from "../kit/capabilities.ts";
import { createEditorPanelRegistry } from "./editor-panels.ts";
import type { EditorPanel, EditorPanelContext, SavedVersion } from "./editor-panels.ts";
import { editorDirty, heldCapabilities, loadIntoEditor } from "./panel-seam.ts";
import type { EditorIo } from "./panel-seam.ts";
import type { VersionRow } from "./versions.ts";
import { jumpLinks, splitPanels } from "./workspace.ts";
import type { WorkspacePanels } from "./workspace.ts";

const render = (): null => null;

type PanelWithCapability = EditorPanel & { capability?: string };

type SplitWithCapabilities = (
  panels: readonly EditorPanel[],
  capabilities?: ReadonlySet<string>,
) => WorkspacePanels;

const splitWithCapabilities: SplitWithCapabilities = splitPanels;

const CSRF_TOKEN = "cs" + "rf_" + "a".repeat(38);

const VERSION: VersionRow = {
  flowId: "ap-limit-check",
  number: 2,
  hash: `sha256:${"b".repeat(64)}`,
  state: "validated",
  surface: "yaml",
  author: "u_alice",
  requestedBy: "u_alice",
  createdAt: "2026-12-04T10:00:00.000000Z",
  validatedAt: "2026-12-04T10:00:01.000000Z",
  validationOk: true,
};

const SAVED: SavedVersion = {
  ...VERSION,
  canonical: { flow: "ap-limit-check" },
  result: { ok: true, errors: [], warnings: [], layers_run: ["L1", "L2", "L3"] },
};

function panel(
  id: string,
  title: string,
  placement?: EditorPanel["placement"],
  capability?: string,
): PanelWithCapability {
  const result: PanelWithCapability = { id, title, render };
  if (placement !== undefined) result.placement = placement;
  if (capability !== undefined) result.capability = capability;
  return result;
}

interface Calls {
  handle: string[];
  setText: string[];
  adopt: [string, SavedVersion][];
  resetVersions: number;
}

function recordingIo(withHandle: boolean): { io: EditorIo; calls: Calls } {
  const calls: Calls = { handle: [], setText: [], adopt: [], resetVersions: 0 };
  const io: EditorIo = {
    handle: withHandle
      ? {
          setText: (text: string): void => {
            calls.handle.push(text);
          },
        }
      : null,
    setText: (text: string): void => {
      calls.setText.push(text);
    },
    adopt: (text: string, saved: SavedVersion): void => {
      calls.adopt.push([text, saved]);
    },
    resetVersions: (): void => {
      calls.resetVersions += 1;
    },
  };
  return { io, calls };
}

function readySession(): CapabilityState {
  return {
    status: "ready",
    me: {
      user: { id: "u_alice", displayName: "Alice", email: null },
      tenant: { id: "t1", name: "T", reviewProfile: "solo" },
      capabilities: new Set(["read_flow", "author_flow"]),
      csrfToken: CSRF_TOKEN,
    },
  };
}

test("C-da056483 A panel's capability and the text seam are optional members", () => {
  assert.equal(typeof createEditorPanelRegistry, "function");
  assert.equal(typeof loadIntoEditor, "function");

  const registry = createEditorPanelRegistry();
  const describePanel = panel("describe", "Describe a flow", undefined, "author_flow");
  const plainPanel = panel("plain", "Plain");
  registry.register(describePanel);
  registry.register(plainPanel);
  const listed = registry.list();
  assert.deepEqual(
    listed.map((p) => p.id),
    ["describe", "plain"],
  );
  const first = listed[0] as PanelWithCapability | undefined;
  const second = listed[1] as PanelWithCapability | undefined;
  assert.equal(first?.capability, "author_flow");
  assert.equal(second?.capability, undefined);
  assert.equal(second !== undefined && "capability" in second, false);

  const context: EditorPanelContext = {
    flowId: "ap-limit-check",
    text: "a: 1",
    version: VERSION,
    canonical: { flow: "ap-limit-check" },
    result: { ok: true, errors: [], warnings: [], layers_run: ["L1", "L2", "L3"] },
  };
  assert.deepEqual(Object.keys(context).sort(), [
    "canonical",
    "flowId",
    "result",
    "text",
    "version",
  ]);

  const firstRun = recordingIo(true);
  assert.doesNotThrow(() => {
    loadIntoEditor(firstRun.io, "a: 1");
  });
  assert.deepEqual(firstRun.calls.handle, ["a: 1"]);
  assert.deepEqual(firstRun.calls.setText, ["a: 1"]);
  assert.deepEqual(firstRun.calls.adopt, []);
  assert.equal(firstRun.calls.resetVersions, 0);

  const secondRun = recordingIo(true);
  assert.doesNotThrow(() => {
    loadIntoEditor(secondRun.io, "b: 2", SAVED);
  });
  assert.deepEqual(secondRun.calls.handle, ["b: 2"]);
  assert.deepEqual(secondRun.calls.setText, ["b: 2"]);
  assert.deepEqual(secondRun.calls.adopt, [["b: 2", SAVED]]);
  assert.equal(secondRun.calls.resetVersions, 1);

  const nullHandle = recordingIo(false);
  assert.doesNotThrow(() => {
    loadIntoEditor(nullHandle.io, "c: 3");
  });
  assert.deepEqual(nullHandle.calls.handle, []);
  assert.deepEqual(nullHandle.calls.setText, ["c: 3"]);
  assert.deepEqual(nullHandle.calls.adopt, []);
  assert.equal(nullHandle.calls.resetVersions, 0);
});

test("C-0724d96f A gated panel and its jump link leave when the capability is not held", () => {
  assert.equal(typeof splitPanels, "function");
  assert.equal(typeof jumpLinks, "function");

  const input: EditorPanel[] = [
    panel("describe", "Describe a flow", "side", "author_flow"),
    panel("graph", "Graph", "side"),
    panel("dry-run", "Dry run", undefined, "dry_run_flow"),
  ];

  const ungated = splitWithCapabilities(input);
  assert.deepEqual(
    ungated.side.map((p) => p.id),
    ["describe", "graph"],
  );
  assert.deepEqual(
    ungated.below.map((p) => p.id),
    ["dry-run"],
  );

  const readFlow = splitWithCapabilities(input, new Set(["read_flow"]));
  assert.deepEqual(
    readFlow.side.map((p) => p.id),
    ["graph"],
  );
  assert.deepEqual(readFlow.below.map((p) => p.id), []);

  const authorFlow = splitWithCapabilities(input, new Set(["author_flow"]));
  assert.deepEqual(
    authorFlow.side.map((p) => p.id),
    ["describe", "graph"],
  );
  assert.deepEqual(authorFlow.below.map((p) => p.id), []);

  const empty = splitWithCapabilities(input, new Set<string>());
  assert.deepEqual(
    empty.side.map((p) => p.id),
    ["graph"],
  );
  assert.deepEqual(empty.below.map((p) => p.id), []);

  assert.deepEqual(
    jumpLinks(readFlow).map((l) => l.label),
    ["Editor", "Diagnostics", "Graph", "Versions"],
  );

  const authorLinks = jumpLinks(authorFlow);
  assert.deepEqual(
    authorLinks.map((l) => l.label),
    ["Editor", "Diagnostics", "Describe a flow", "Graph", "Versions"],
  );
  assert.equal(
    authorLinks.find((l) => l.label === "Describe a flow")?.href,
    "#flow-panel-describe",
  );

  assert.equal(input.length, 3);
});

test("C-1b7c1bc6 The page gates panels by the session and gives them the text seam", () => {
  assert.equal(typeof heldCapabilities, "function");
  assert.equal(typeof editorDirty, "function");

  const ready = readySession();
  assert.doesNotThrow(() => {
    assert.deepEqual(heldCapabilities(null), new Set<string>());
    assert.deepEqual(heldCapabilities({ status: "signed_out" }), new Set<string>());
    assert.deepEqual(heldCapabilities({ status: "failed", code: "UNKNOWN_ERROR" }), new Set<string>());
    assert.deepEqual(heldCapabilities(ready), new Set(["read_flow", "author_flow"]));
  });

  assert.doesNotThrow(() => {
    assert.equal(editorDirty(null, "S", "S"), false);
    assert.equal(editorDirty(null, "S", "T"), true);
    assert.equal(editorDirty({ text: "T", version: VERSION }, "S", "T"), false);
    assert.equal(editorDirty({ text: "T", version: VERSION }, "S", "U"), true);
  });

  const source = readFileSync(new URL("./FlowEditorPage.tsx", import.meta.url), "utf8");
  for (const needle of ["heldCapabilities(", "editorDirty(", "loadIntoEditor(", "refreshVersions"]) {
    assert.ok(source.includes(needle), `FlowEditorPage.tsx holds ${needle}`);
  }
  const pageAt = source.indexOf("function FlowEditorPage(");
  const sessionAt = source.indexOf("useSession(");
  assert.ok(pageAt >= 0, "FlowEditorPage is defined");
  assert.ok(sessionAt >= 0, "FlowEditorPage calls useSession");
  assert.ok(pageAt < sessionAt, "function FlowEditorPage precedes useSession");
});
