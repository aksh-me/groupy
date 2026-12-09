import * as Y from "yjs";
import type { EditorState } from "@tiptap/pm/state";
import {
  absolutePositionToRelativePosition,
  relativePositionToAbsolutePosition,
  ySyncPluginKey,
} from "@tiptap/y-tiptap";

export type Range = { from: number; to: number };
/** Two base64-encoded Yjs relative positions, so a comment follows its text while people edit. */
export type Anchor = { start: string; end: string };

const encode = (pos: Y.RelativePosition) => btoa(String.fromCharCode(...Y.encodeRelativePosition(pos)));
const decode = (b64: string) => Y.decodeRelativePosition(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));

// Anchors come back from the database; a malformed or emptied one resolves to null instead of throwing.
function resolve(anchor: Anchor, toAbs: (pos: Y.RelativePosition) => number | null): Range | null {
  try {
    const from = toAbs(decode(anchor.start));
    const to = toAbs(decode(anchor.end));
    return from !== null && to !== null && from < to ? { from, to } : null;
  } catch {
    return null;
  }
}

/** Document anchor for a ProseMirror range (needs the Collaboration extension's sync plugin). */
export function docAnchor(state: EditorState, range: Range): Anchor {
  const sync = ySyncPluginKey.getState(state);
  if (!sync) throw new Error("docAnchor needs the Yjs sync plugin");
  const { type, binding } = sync;
  return {
    start: encode(absolutePositionToRelativePosition(range.from, type, binding.mapping)),
    end: encode(absolutePositionToRelativePosition(range.to, type, binding.mapping)),
  };
}

/** Current ProseMirror range of a document anchor, or null when its text is gone. */
export function docRange(state: EditorState, anchor: Anchor): Range | null {
  const sync = ySyncPluginKey.getState(state);
  if (!sync) return null;
  return resolve(anchor, (pos) => relativePositionToAbsolutePosition(sync.doc, sync.type, pos, sync.binding.mapping));
}

/** Code anchor for a range of the shared text. The end sticks to the character before it, so typing after the range stays outside. */
export function codeAnchor(text: Y.Text, range: Range): Anchor {
  return {
    start: encode(Y.createRelativePositionFromTypeIndex(text, range.from)),
    end: encode(Y.createRelativePositionFromTypeIndex(text, range.to, -1)),
  };
}

/** Current range of a code anchor, or null when its text is gone. */
export function codeRange(doc: Y.Doc, anchor: Anchor): Range | null {
  return resolve(anchor, (pos) => Y.createAbsolutePositionFromRelativePosition(pos, doc)?.index ?? null);
}
