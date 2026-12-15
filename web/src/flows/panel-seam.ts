// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { CapabilityState } from "../kit/capabilities.ts";
import type { Baseline } from "./editor-model.ts";
import type { EditorHandle } from "./editor-mount.ts";
import type { SavedVersion } from "./editor-panels.ts";

export function heldCapabilities(_session: CapabilityState | null): ReadonlySet<string> {
  throw new Error("not implemented");
}

export function editorDirty(
  _baseline: Baseline | null,
  _initialText: string,
  _text: string,
): boolean {
  throw new Error("not implemented");
}

export interface EditorIo {
  handle: Pick<EditorHandle, "setText"> | null;
  setText(text: string): void;
  adopt(text: string, saved: SavedVersion): void;
  resetVersions(): void;
}

export function loadIntoEditor(_io: EditorIo, _text: string, _saved?: SavedVersion): void {
  throw new Error("not implemented");
}
