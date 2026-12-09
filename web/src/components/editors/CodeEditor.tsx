"use client";

import { memo, useEffect, useRef } from "react";
import { basicSetup } from "codemirror";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";
import { python } from "@codemirror/lang-python";
import { javascript } from "@codemirror/lang-javascript";
import { java } from "@codemirror/lang-java";
import { cpp } from "@codemirror/lang-cpp";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { sql } from "@codemirror/lang-sql";
import { markdown } from "@codemirror/lang-markdown";
import { yCollab } from "y-codemirror.next";
import type * as Y from "yjs";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import type { Language } from "@groupy/shared";

const LANGUAGE: Record<Language, () => Extension> = {
  python: () => python(),
  javascript: () => javascript(),
  typescript: () => javascript({ typescript: true }),
  java: () => java(),
  c: () => cpp(),
  cpp: () => cpp(),
  html: () => html(),
  css: () => css(),
  sql: () => sql(),
  markdown: () => markdown(),
  plain: () => [],
};

// Groupy's code colours. No red or green: those are saved for Plan 2's added/removed diff.
const groupyHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword, t.definitionKeyword], color: "#6b4aee", fontWeight: "600" },
  { tag: [t.string, t.special(t.string), t.regexp], color: "#8a5a00" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "#1f6fb2" },
  { tag: [t.comment, t.lineComment, t.blockComment, t.docComment], color: "#7a76a0", fontStyle: "italic" },
  { tag: [t.function(t.variableName), t.function(t.definition(t.variableName))], color: "#1d1a33", fontWeight: "600" },
  { tag: [t.typeName, t.className, t.namespace], color: "#0e7490" },
  { tag: [t.propertyName, t.attributeName], color: "#3d3a6b" },
  { tag: [t.tagName], color: "#6b4aee" },
  { tag: [t.operator, t.punctuation, t.bracket], color: "#4a4670" },
  { tag: [t.meta, t.processingInstruction], color: "#6a6690" },
  { tag: t.heading, fontWeight: "700", color: "#1d1a33" },
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strong, fontWeight: "700" },
  { tag: t.link, color: "#6b4aee", textDecoration: "underline" },
  { tag: t.invalid, color: "#1d1a33", textDecoration: "underline wavy #c4322b" },
]);

type Props = { doc: Y.Doc; provider: HocuspocusProvider; language: Language; readOnly: boolean; label: string };

export const CodeEditor = memo(function CodeEditor({ doc, provider, language, readOnly, label }: Props) {
  const parent = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const editable = useRef(new Compartment());

  useEffect(() => {
    const text = doc.getText("code");
    view.current = new EditorView({
      parent: parent.current!,
      state: EditorState.create({
        doc: text.toString(),
        extensions: [
          basicSetup,
          LANGUAGE[language](),
          syntaxHighlighting(groupyHighlight),
          yCollab(text, provider.awareness),
          editable.current.of(EditorState.readOnly.of(readOnly)),
          EditorView.contentAttributes.of({ "aria-label": label }),
        ],
      }),
    });
    return () => view.current?.destroy();
    // readOnly changes are handled below without rebuilding the editor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, provider, language, label]);

  useEffect(() => {
    view.current?.dispatch({ effects: editable.current.reconfigure(EditorState.readOnly.of(readOnly)) });
  }, [readOnly]);

  return <div ref={parent} className="code-surface flex-1" />;
});
