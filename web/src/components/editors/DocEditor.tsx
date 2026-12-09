"use client";

import { useEffect, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import type * as Y from "yjs";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import { ALLOWED_IMAGE_TYPES } from "@groupy/shared";
import { uploadImage } from "@/lib/images";
import type { CollabUser } from "@/lib/collab/useCollab";

type Props = {
  doc: Y.Doc;
  provider: HocuspocusProvider;
  user: CollabUser;
  readOnly: boolean;
  workspaceId: string;
  label: string;
};

export function DocEditor({ doc, provider, user, readOnly, workspaceId, label }: Props) {
  const editor = useEditor(
    {
      immediatelyRender: false,
      editable: !readOnly,
      extensions: [
        // Yjs keeps its own undo history, so the editor's built-in one is turned off.
        StarterKit.configure({ undoRedo: false }),
        Image,
        Collaboration.configure({ document: doc, field: "content" }),
        CollaborationCaret.configure({ provider, user }),
      ],
      editorProps: { attributes: { "aria-label": label, class: "min-h-64 p-4 focus:outline-none" } },
    },
    [doc, provider],
  );

  useEffect(() => {
    editor?.setEditable(!readOnly);
  }, [editor, readOnly]);

  if (!editor) return null;
  return (
    <div className="rounded border border-neutral-300">
      {!readOnly && <Toolbar editor={editor} workspaceId={workspaceId} />}
      <EditorContent editor={editor} />
    </div>
  );
}

function Toolbar({ editor, workspaceId }: { editor: Editor; workspaceId: string }) {
  const [error, setError] = useState<string | null>(null);
  const active = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      h1: e.isActive("heading", { level: 1 }),
      h2: e.isActive("heading", { level: 2 }),
      bullets: e.isActive("bulletList"),
      numbers: e.isActive("orderedList"),
      code: e.isActive("codeBlock"),
    }),
  });

  const buttons = [
    { label: "Bold", text: "B", on: active.bold, run: () => editor.chain().focus().toggleBold().run() },
    { label: "Italic", text: "I", on: active.italic, run: () => editor.chain().focus().toggleItalic().run() },
    { label: "Heading 1", text: "H1", on: active.h1, run: () => editor.chain().focus().toggleHeading({ level: 1 }).run() },
    { label: "Heading 2", text: "H2", on: active.h2, run: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
    { label: "Bulleted list", text: "•", on: active.bullets, run: () => editor.chain().focus().toggleBulletList().run() },
    { label: "Numbered list", text: "1.", on: active.numbers, run: () => editor.chain().focus().toggleOrderedList().run() },
    { label: "Code block", text: "</>", on: active.code, run: () => editor.chain().focus().toggleCodeBlock().run() },
  ];

  async function insertImage(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const src = await uploadImage(workspaceId, file);
      editor.chain().focus().setImage({ src, alt: file.name }).run();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-neutral-200 p-2">
      {buttons.map((b) => (
        <button
          key={b.label}
          type="button"
          aria-label={b.label}
          aria-pressed={b.on}
          onClick={b.run}
          className="rounded px-2 py-1 text-sm hover:bg-neutral-100 aria-pressed:bg-neutral-200"
        >
          {b.text}
        </button>
      ))}
      <label className="cursor-pointer rounded px-2 py-1 text-sm hover:bg-neutral-100">
        Image
        <input
          type="file"
          aria-label="Insert image"
          accept={ALLOWED_IMAGE_TYPES.join(",")}
          className="sr-only"
          onChange={(e) => {
            void insertImage(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
