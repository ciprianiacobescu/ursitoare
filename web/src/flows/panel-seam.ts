import type { CapabilityState } from "../kit/capabilities.ts";
import type { Baseline } from "./editor-model.ts";
import type { EditorHandle } from "./editor-mount.ts";
import type { SavedVersion } from "./editor-panels.ts";

export function heldCapabilities(session: CapabilityState | null): ReadonlySet<string> {
  if (session === null || session.status !== "ready") return new Set<string>();
  return session.me.capabilities;
}

export function editorDirty(
  baseline: Baseline | null,
  initialText: string,
  text: string,
): boolean {
  if (baseline === null) return text !== initialText;
  return text !== baseline.text;
}

export interface EditorIo {
  handle: Pick<EditorHandle, "setText"> | null;
  setText(text: string): void;
  adopt(text: string, saved: SavedVersion): void;
  resetVersions(): void;
}

export function loadIntoEditor(io: EditorIo, text: string, saved?: SavedVersion): void {
  io.handle?.setText(text);
  io.setText(text);
  if (saved !== undefined) {
    io.adopt(text, saved);
    io.resetVersions();
  }
}
