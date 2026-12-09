"use client";

import { memo, useEffect, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import type * as Y from "yjs";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import { ALLOWED_IMAGE_TYPES } from "@groupy/shared";
import { uploadImage } from "@/lib/images";
import { ViewOnly } from "./ViewOnly";
import type { CollabUser } from "@/lib/collab/useCollab";

type Props = {
  doc: Y.Doc;
  provider: HocuspocusProvider;
  user: CollabUser;
  readOnly: boolean;
  workspaceId: string;
  label: string;
};

export const DocEditor = memo(function DocEditor({ doc, provider, user, readOnly, workspaceId, label }: Props) {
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
      editorProps: { attributes: { "aria-label": label, class: "min-h-[55vh]" } },
    },
    [doc, provider],
  );

  useEffect(() => {
    editor?.setEditable(!readOnly);
  }, [editor, readOnly]);

  if (!editor) return null;
  return (
    <div className="flex flex-1 flex-col">
      {readOnly ? (
        <div className="sticky top-0 z-10 flex h-12 items-center border-b border-line bg-white px-4 sm:px-6">
          <ViewOnly />
        </div>
      ) : (
        <Toolbar editor={editor} workspaceId={workspaceId} />
      )}
      <div className="px-2 py-6 sm:px-6 sm:py-8">
        <article className="mx-auto w-full max-w-[760px] rounded border border-line bg-white px-6 py-10 sm:px-16 sm:py-14">
          <EditorContent editor={editor} />
        </article>
      </div>
    </div>
  );
});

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
    { label: "Bold", text: <span className="text-[15px] font-bold">B</span>, on: active.bold, run: () => editor.chain().focus().toggleBold().run() },
    { label: "Italic", text: <span className="font-serif text-base italic">I</span>, on: active.italic, run: () => editor.chain().focus().toggleItalic().run() },
    { label: "Heading 1", text: "H1", gap: true, on: active.h1, run: () => editor.chain().focus().toggleHeading({ level: 1 }).run() },
    { label: "Heading 2", text: "H2", on: active.h2, run: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
    { label: "Bulleted list", text: <BulletsIcon />, gap: true, on: active.bullets, run: () => editor.chain().focus().toggleBulletList().run() },
    { label: "Numbered list", text: <NumbersIcon />, on: active.numbers, run: () => editor.chain().focus().toggleOrderedList().run() },
    { label: "Code block", text: <CodeIcon />, gap: true, on: active.code, run: () => editor.chain().focus().toggleCodeBlock().run() },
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

  const tool =
    "grid h-8 min-w-8 place-items-center rounded-md px-2 text-sm font-semibold text-text-2 hover:bg-ground hover:text-text aria-pressed:bg-you-soft aria-pressed:text-you";
  return (
    <div className="sticky top-0 z-10 flex min-h-12 items-center gap-1 overflow-x-auto border-b border-line bg-white px-4 py-2 sm:flex-wrap sm:px-6">
      {buttons.map((b) => (
        <span key={b.label} className="contents">
          {b.gap && <span aria-hidden="true" className="mx-1 h-5 w-px bg-line" />}
          <button
            type="button"
            aria-label={b.label}
            title={b.label}
            aria-pressed={b.on}
            // Keep focus (and the selection) in the document, so typing right after a click lands in it.
            onMouseDown={(e) => e.preventDefault()}
            onClick={b.run}
            className={tool}
          >
            {b.text}
          </button>
        </span>
      ))}
      <span aria-hidden="true" className="mx-1 h-5 w-px bg-line" />
      <label className={`${tool} cursor-pointer grid-flow-col gap-2 has-focus-visible:outline-2 has-focus-visible:outline-you`}>
        <ImageIcon />
        <span className="sr-only sm:not-sr-only">Image</span>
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
        <p role="alert" className="ml-2 text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

const icon = { viewBox: "0 0 16 16", className: "size-4", "aria-hidden": true } as const;
const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function BulletsIcon() {
  return (
    <svg {...icon}>
      <path d="M6 4h8M6 8h8M6 12h8" {...stroke} />
      <circle cx="2.5" cy="4" r="1" fill="currentColor" />
      <circle cx="2.5" cy="8" r="1" fill="currentColor" />
      <circle cx="2.5" cy="12" r="1" fill="currentColor" />
    </svg>
  );
}

function NumbersIcon() {
  return (
    <svg {...icon}>
      <path d="M7 4h7M7 8h7M7 12h7" {...stroke} />
      <path d="M2 2.8 3 2.3v3.4M1.8 9.6c.2-.7 2.2-.8 2.2.3 0 .9-2.2 1.4-2.2 2.4h2.3" {...stroke} strokeWidth={1.1} />
    </svg>
  );
}

function CodeIcon() {
  return (
    <svg {...icon}>
      <path d="M6 4 2 8l4 4M10 4l4 4-4 4" {...stroke} />
    </svg>
  );
}

function ImageIcon() {
  return (
    <svg {...icon}>
      <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" {...stroke} strokeWidth={1.4} />
      <path d="m2.5 12 3.5-3.5 2.5 2.5 2-2 3 3" {...stroke} strokeWidth={1.3} />
      <circle cx="10.5" cy="6" r="1.1" fill="currentColor" />
    </svg>
  );
}
