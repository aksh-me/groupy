import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";

/** Everything a document can contain. The editor and restore share this list, so a saved version always fits the editor. */
export const docExtensions = [
  // Yjs keeps its own undo history, so the editor's built-in one is turned off.
  StarterKit.configure({ undoRedo: false }),
  Image,
];
