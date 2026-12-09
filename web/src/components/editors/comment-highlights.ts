import { Extension } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration as PMDecoration, DecorationSet as PMDecorationSet } from "@tiptap/pm/view";
import { StateEffect, StateField, type Extension as CMExtension } from "@codemirror/state";
import { Decoration, EditorView, type DecorationSet } from "@codemirror/view";
import type { Range } from "@/lib/collab/anchors";

export type Highlight = Range & { threadId: string; color: string; active: boolean };

// Decorations only: highlights never touch the Yjs document, so they are not synced or versioned.
const attrs = (h: Highlight) => ({
  style: `background: ${h.color}${h.active ? "66" : "33"}; border-bottom: 2px solid ${h.color}`,
  "data-thread": h.threadId,
});

const threadAt = (target: EventTarget | null) =>
  target instanceof Element ? target.closest<HTMLElement>("[data-thread]")?.dataset.thread : undefined;

const valid = (h: Highlight, size: number) => h.from < h.to && h.from >= 0 && h.to <= size;

/* ---------- Documents (TipTap) ---------- */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    commentHighlights: { setCommentHighlights: (highlights: Highlight[]) => ReturnType };
  }
}

const docKey = new PluginKey<PMDecorationSet>("commentHighlights");

export const CommentHighlights = Extension.create<{ onOpen: (threadId: string) => void }>({
  name: "commentHighlights",

  addOptions() {
    return { onOpen: () => {} };
  },

  addCommands() {
    return {
      setCommentHighlights:
        (highlights) =>
        ({ tr, dispatch }) => {
          // No addToHistory meta: y-tiptap would stopCapturing() and split the user's undo steps.
          if (dispatch) tr.setMeta(docKey, highlights);
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    const { onOpen } = this.options;
    return [
      new Plugin<PMDecorationSet>({
        key: docKey,
        state: {
          init: () => PMDecorationSet.empty,
          apply(tr, set) {
            const highlights = tr.getMeta(docKey) as Highlight[] | undefined;
            if (!highlights) return set.map(tr.mapping, tr.doc);
            const size = tr.doc.content.size;
            return PMDecorationSet.create(
              tr.doc,
              highlights.filter((h) => valid(h, size)).map((h) => PMDecoration.inline(h.from, h.to, attrs(h))),
            );
          },
        },
        props: {
          decorations: (state) => docKey.getState(state),
          handleClick(_view, _pos, event) {
            const id = threadAt(event.target);
            if (id) onOpen(id);
            return false; // still place the caret
          },
        },
      }),
    ];
  },
});

/* ---------- Code (CodeMirror) ---------- */

export const setCommentHighlights = StateEffect.define<Highlight[]>();

export function commentHighlights(onOpen: (threadId: string) => void): CMExtension {
  const field = StateField.define<DecorationSet>({
    create: () => Decoration.none,
    update(set, tr) {
      set = set.map(tr.changes);
      for (const effect of tr.effects) {
        if (!effect.is(setCommentHighlights)) continue;
        const size = tr.state.doc.length;
        set = Decoration.set(
          effect.value
            .filter((h) => valid(h, size))
            .map((h) => Decoration.mark({ attributes: attrs(h) }).range(h.from, h.to)),
          true,
        );
      }
      return set;
    },
    provide: (f) => EditorView.decorations.from(f),
  });
  return [
    field,
    EditorView.domEventHandlers({
      click(event) {
        const id = threadAt(event.target);
        if (id) onOpen(id);
      },
    }),
  ];
}
