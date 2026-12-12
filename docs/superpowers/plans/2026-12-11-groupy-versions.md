# Groupy Plan 2, part 2: Versions, Comparison, Restore and README, Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Editors save named versions of a file. Everyone can compare any two versions, or a version with the current text, in red and green. Editors can restore an old version without ever losing work. The README then tells the project's story.

**Architecture:**
- **Storage:** a new `versions` table guarded by RLS. A row holds the plain text used for comparing. For documents it also holds the ProseMirror JSON used for restoring. Rows are never changed or deleted from the website.
- **Comparison:** runs in the browser with jsdiff on plain text. The editor is hidden, not unmounted, while the comparison shows.
- **Restore:** runs in the restoring editor's browser. It saves the current text as an automatic version, then applies only the differences to the live Yjs document in one transaction. Everyone else receives it like typing.
- **Live list:** uses the `comments-changed` ping that already exists, so the sync server doesn't change.

**Tech Stack:** as in part 1, plus `diff` (jsdiff) `^9.0.0` in `packages/shared`.

**Spec:** `docs/superpowers/specs/2026-12-09-groupy-plan2-design.md` (part 2 = section 8 item 2). It builds on `web/DESIGN.md` and the part 1 code.

## Global Constraints

**Commits and Git:**
- No `Co-Authored-By: Claude` or "Generated with Claude Code" lines in commits or PR text.
- Never touch the GitHub org COMP6905F26.
- Work on branch `plan2-versions`.

**Secrets and database:**
- Never print `.env*` values. The service-role key never goes into browser code. Claude never types keys or passwords.
- Aksh runs `supabase link` and `supabase db push --remote` personally, **dev first** (`zfmvasxbidzwrbvjlble`). The CLI is linked to **prod** right now.
- The migration is named `20261211000000_versions.sql`. It must sort after `20261210000000_comments.sql`, or `db push` refuses it.
- A pushed migration is never edited. A later fix is a new migration.

**Accessible names:**
- Existing names stay exactly as they are; e2e depends on them.
- New names: "Name this version" (field), "Save version", "Compare", "Restore", "Cancel", "Compare with" (select), "Back to editing".

**Look (`web/DESIGN.md`):**
- Violet only ever means *you*. A selected version row uses a `line-strong` border and ring, like an active thread card, not violet.
- The diff tokens are used only by the comparison. Comments and code highlighting never use them.
- Shadows only on things that float.

**Version rules:**
- Members (viewers included) read. Editors and the owner insert. Nobody updates or deletes.
- Typed names are 1–100 characters, checked by the existing `validateName`. The database allows 120, because an automatic name wraps another name: `Before restoring "<name>"`, with the inner name clipped to 100.
- `plain_text` is at most 1 MB (1,048,576 bytes) and `content` at most 2 MB (2,097,152 bytes).
- `author_name` is stored at save time. `created_by` is `on delete set null`.
- Former members show a grey dot, through the existing `authorColor`.

**Calls made in this plan (Claude's; Aksh can veto):**
1. **Choosing what to compare:** Compare on a row always puts that version on the left. A "Compare with" select above the comparison picks the right side: Current text, or any newer version. Every pair is reachable and always reads older → newer.
2. **Restore asks once** in the row: "Restore this version? The current text is saved first." It changes the text for the whole group, so a stray tap shouldn't trigger it.
3. **Restore refuses if the text changed while the safety copy was saving.** Nobody's typing is overwritten; the message says to try again.
4. **Bold, italic and links aren't compared.** When only formatting differs, the comparison says so.

## Review Focus

1. **A teammate types while a restore is saving its safety copy.** Their words are neither overwritten nor missing from history: the restore stops and says why. Tested in Task 6.
2. **A version saved from an empty document.** Restoring it leaves an empty, typeable page, not a broken editor. Tested in Task 6.
3. **Code where one emoji is swapped for another.** The two emoji share half their encoding, so a careless edit produces "�". Tested in Tasks 2 and 6.
4. **Compare on a phone.** The panel covers the page there, so it must close, or Compare appears to do nothing. Tested in Task 5.
5. **Saving before the file has loaded.** The page is briefly empty, so saving then would store an empty version. Save stays disabled until the first sync. Tested in Task 4.

---

### Task 1: Versions table and its rules

**Files:**
- Create: `supabase/migrations/20261211000000_versions.sql`
- Test: `tests/rls/versions.test.ts`

**Interfaces:**
- Consumes: `public.role_in(uuid)`, `public.files(kind, workspace_id)`, `public.profiles(display_name)`.
- Produces: table `public.versions (id, file_id, name, created_by, author_name, created_at, is_automatic, content jsonb, plain_text text)`. The browser inserts only `file_id, name, is_automatic, content, plain_text`. Constraint names: `versions_name_check`, `versions_size_check`.

- [ ] **Step 1: Write the failing tests** in `tests/rls/versions.test.ts`, with the same `beforeAll` users and workspace as `tests/rls/comments.test.ts`, plus one doc file and one code file. `docVersion` is `{ name: "Draft 1", content: { type: "doc", content: [] }, plain_text: "" }`.

| Test name | Assertions |
|---|---|
| `editor saves a version; author and name come from the login` | insert with `created_by: owner.id, author_name: "Fake"` succeeds; row has `created_by = editor.id`, `author_name = "Test editor"` |
| `viewer reads versions but can't save one` | select returns the row; insert returns an error |
| `outsider can't read or save` | select returns `[]`; insert returns an error |
| `nobody can change or delete a version, not even the owner` | owner's `update({ name: "x" })` and `delete()` both return an error; an admin read still shows the original row |
| `names are 1 to 120 characters, trimmed` | `""`, `"  "`, `" x"` and `"a".repeat(121)` fail; `"a".repeat(120)` succeeds |
| `a save over the size limit is refused` | code file with `plain_text: "a".repeat(1_048_577)` fails and the error message contains `versions_size_check`; `"a".repeat(1_048_576)` succeeds |
| `a document needs its content; code doesn't have any` | doc with `content: null` fails; code with `content: null` succeeds; code with a content object fails |
| `deleting the file deletes its versions` | after the owner deletes the file, an admin select returns `[]` |
| `history outlives its author` | a throwaway editor saves a version, then is deleted with `deleteTestUser`; an admin read shows `created_by` null and `author_name` unchanged |

- [ ] **Step 2: Write the migration.** Decisions:
  - `file_id` references `files on delete cascade`; `created_by` references `auth.users on delete set null`; `created_at` defaults to `now()` and isn't insertable; index on `(file_id, created_at desc)`.
  - `versions_name_check`: `char_length(name) between 1 and 120`, and `name` equals its `btrim` with the same blank list as `is_clean_name` (copy that expression from `20261209120000_name_and_language_rules.sql`).
  - `versions_size_check`: `octet_length(plain_text) <= 1048576 and (content is null or octet_length(content::text) <= 2097152)`.
  - A before-insert trigger like `comments_before_insert` (security definer, `search_path = ''`) raises 'Sign in to save a version' without a login, stamps `created_by` and `author_name`, and raises 'Invalid version' when `(file kind = 'doc') <> (content is not null)`.
  - `revoke all` from `anon, authenticated`; grant `select`; grant `insert (file_id, name, created_by, author_name, is_automatic, content, plain_text)`. No update or delete grant.
  - RLS: select when `role_in(...) is not null`; insert when `role_in(...) in ('owner', 'editor') and created_by = auth.uid()`.
  - Don't add the table to the Realtime publication.

- [ ] **Step 3: Commit** `feat(db): versions table and rules`. The task review happens now, before the push, because the SQL can't be edited afterwards.

- [ ] **Step 4: STOP for Aksh.** Run in `D:\LinkedIN Projects\groupy`: `npx supabase link --project-ref zfmvasxbidzwrbvjlble`, then `npx supabase db push --remote`. The output must name **groupy-dev**.

- [ ] **Step 5: Run** `npm run test:rls`. Expected: all files pass, `versions.test.ts` 9/9.

---

### Task 2: Plain text, comparison and changed span

**Files:**
- Create: `packages/shared/src/versions.ts`, `packages/shared/src/compare.ts`
- Modify: `packages/shared/src/index.ts`, `packages/shared/package.json` (`"dependencies": { "diff": "^9.0.0" }`, then `npm install` at the root)
- Test: `packages/shared/test/versions.test.ts`, `packages/shared/test/compare.test.ts`

**Interfaces (produces):**

```ts
// versions.ts
export type DocNode = { type: string; text?: string; attrs?: Record<string, unknown>; content?: DocNode[]; marks?: unknown[] };
export type VersionRow = { id: string; name: string; created_by: string | null; author_name: string; is_automatic: boolean; created_at: string };
export function automaticName(name: string): string;
export function docToPlainText(doc: DocNode): string;

// compare.ts
export type DiffRow = { kind: "same" | "del" | "add"; oldNo?: number; newNo?: number; parts: { text: string; changed: boolean }[] };
export type DiffBlock = { folded: boolean; rows: DiffRow[] };
export function compareTexts(older: string, newer: string): { blocks: DiffBlock[]; added: number; removed: number };
export function changedSpan(from: string, to: string): { index: number; remove: number; insert: string };
```

- [ ] **Step 1: Write failing tests for `versions.ts`.**
  - `automaticName("Draft 1")` is `Before restoring "Draft 1"`.
  - `[...automaticName("😀".repeat(120))].length` is at most 120, and the result ends with `…"`.
  - `docToPlainText`, one test per row:

| Node | Lines |
|---|---|
| heading level 2 "Method" | `## Method` |
| paragraph "Hi"; empty paragraph | `Hi`; an empty line |
| paragraph with a hard break between "a" and "b" | `a`, `b` |
| bullet list "one", with a nested bullet "sub" | `- one`, `  - sub` |
| ordered list starting at 3 with two items | `3. x`, `4. y` |
| code block, language `python`, two lines | an opening fence with `python`, both lines, a closing fence |
| blockquote holding a paragraph "q" | `> q` |
| horizontal rule | `---` |
| image with alt `tray.jpg`; image without alt | `[image: tray.jpg]`; `[image]` |
| bold and link text | the text only |
| an unknown node type holding a paragraph "x" | `x` |

- [ ] **Step 2: Write failing tests for `compare.ts`.**
  - **Word marks:** "We surveyed 100 students" → "We surveyed 120 students" gives one `del` and one `add` row. The only `changed` part in each is `100` and `120`.
  - **No shared words:** "alpha" → "omega" gives a `del` and an `add` row with no `changed` parts, because the whole line is the change.
  - **Folding:** a run of 3 unchanged lines has `folded: false`; a run of 4 has `folded: true` and still contains its 4 rows.
  - **Counts and numbers:** "a\nb\nc" → "a\nx\ny\nc" gives `added: 2`, `removed: 1`, and the last row has `oldNo: 3, newNo: 4`.
  - **Identical texts:** `added` and `removed` are both 0.
  - **Empty text has no lines:** "" → "a" gives `added: 1, removed: 0`.
  - **Final newline:** "a" → "a\n" gives `added: 1, removed: 0`.
  - **Very different large texts:** 20,000 lines that are all different finish within 5 seconds with `added` and `removed` both 20,000.
  - **`changedSpan`:** applying it to `from` always gives `to`, for: "abc" → "abXc", "aaa" → "aa", "" → "x", "x" → "", and equal strings (`remove: 0, insert: ""`).
  - **`changedSpan` and emoji:** "a😀b" → "a😁b" gives `{ index: 1, remove: 2, insert: "😁" }` (shared first half). "😀" → "🈀" (`\ud83d\ude00` → `\ud83c\ude00`, shared second half) gives `{ index: 0, remove: 2, insert: "🈀" }`.

- [ ] **Step 3: Run** `npm test -w packages/shared`. Expected: FAIL, functions not defined.

- [ ] **Step 4: Implement.** Decisions:
  - Split lines on `"\n"` and use `diffArrays` with `{ timeout: 1000 }`. When it returns `undefined`, treat every old line as removed and every new line as added (a `shortcut:` comment says so).
  - Pair the nth removed line with the nth added line of a neighbouring run. Mark words with `diffWordsWithSpace` and `{ maxEditLength: 400 }`; `undefined` means no marks.
  - `changedSpan` trims the common start and end, then steps back one unit wherever a cut would fall inside a surrogate pair.

- [ ] **Step 5: Run** `npm test -w packages/shared` and `npm run typecheck --workspaces --if-present`. Expected: PASS.

- [ ] **Step 6: Commit** `feat(shared): plain text and comparison for versions`.

---

### Task 3: Reading and restoring the live file

**Files:**
- Create: `web/src/components/editors/doc-extensions.ts`, `web/src/lib/collab/snapshot.ts`, `web/src/components/versions/useVersions.ts`
- Modify: `web/src/components/editors/DocEditor.tsx` (use the shared extension list)

**Interfaces:**
- Consumes: `docToPlainText`, `automaticName`, `changedSpan`, `VersionRow`, `validateName`, `COMMENTS_CHANGED` from `@groupy/shared`.
- Produces:

```ts
// doc-extensions.ts: the one list of what a document can contain
export const docExtensions = [StarterKit.configure({ undoRedo: false }), Image];

// snapshot.ts
export type FileKind = "doc" | "code";
export type Snapshot = { content: DocNode | null; plain_text: string };
export function takeSnapshot(doc: Y.Doc, kind: FileKind): Snapshot;
export function applySnapshot(doc: Y.Doc, kind: FileKind, snapshot: Snapshot): void;

// useVersions.ts
export function useVersions(file: { id: string; kind: FileKind }, doc: Y.Doc | undefined, provider: HocuspocusProvider | undefined, synced: number): {
  list: VersionRow[]; // newest first
  loading: boolean;
  error: string | null;
  save: (name: string) => Promise<boolean>;
  load: (id: string) => Promise<Snapshot>; // throws when it can't be read; cached, since versions never change
  restore: (version: VersionRow) => Promise<boolean>;
};
```

- [ ] **Step 1: `snapshot.ts`.** Decisions:
  - **Document, taking:** `yDocToProsemirrorJSON(doc, "content")` from `@tiptap/y-tiptap`. It only reads. Don't use `yXmlFragmentToProseMirrorRootNode`, which deletes nodes it can't parse from the live document. When `content` is empty, use one empty paragraph.
  - **Document, applying:** build the node with `Node.fromJSON(getSchema(docExtensions), content)` and call `.check()` **before** touching the live document, so bad data throws with nothing changed. Then, inside one `doc.transact(..., ySyncPluginKey)`, call `prosemirrorToYXmlFragment(node, doc.getXmlFragment("content"))`. It updates only what differs. That origin also lets the person who restored a document undo it.
  - **Code:** `content` is null. Applying uses `changedSpan(current, snapshot.plain_text)` and one transaction with `text.delete` then `text.insert` on `doc.getText("code")`.

- [ ] **Step 2: `useVersions.ts`.** Follow `useComments.ts` for the read counter, the re-read on mount, on `synced` and on the ping (same 150 ms delay), and for errors as plain words. Decisions:
  - The list selects only `id, name, created_by, author_name, is_automatic, created_at`. `load` fetches `content, plain_text` for one id.
  - After a successful save or restore: re-read, then send `COMMENTS_CHANGED` in its own `try/catch`.
  - `save` refuses unless `synced > 0`.
  - `restore(version)`, in this order:
    1. Load the version.
    2. Refuse unless `provider.synced` is true: "You're not connected. Restore works again once you're back online."
    3. Take a snapshot and insert it with `is_automatic: true` and `automaticName(version.name)`. If that fails: "Couldn't save the current text first, so nothing was restored."
    4. Take a second snapshot. If it differs from the first (compare as JSON), or `provider.synced` is now false, stop: "The text changed while it was being saved, so nothing was restored. Try again in a moment."
    5. Apply in the same tick, with no `await` between steps 4 and 5.
  - Messages: size-check failure → "This file is too big to save as a version. The limit is 1 MB of text."; other save failures → "Couldn't save the version."; a version that can't be applied → "Couldn't restore this version."; list failure → "Couldn't load versions. Try again in a moment."

- [ ] **Step 3: Run** `npm run typecheck -w web && npm run lint -w web` and `npm run e2e -w web -- collab.spec.ts`. Expected: clean, and 7/7. These files are used for real in Tasks 4–6, whose e2e tests prove them.

- [ ] **Step 4: Commit** `feat(web): snapshots and versions data hook`.

---

### Task 4: Versions tab

**Files:**
- Create: `web/src/components/versions/VersionsTab.tsx`
- Modify: `web/src/components/comments/FilePanel.tsx` (render `children` for either tab; drop the placeholder line), `web/src/components/editors/LiveFile.tsx`
- Test: create `web/e2e/versions.spec.ts`

**Interfaces:**
- Consumes: `useVersions`, `authorColor`, `ago`, `useSend` (from `ThreadCard.tsx`), `btn`, `input`.
- Produces: `VersionsTab` with props `{ api, viewer: { meId, memberIds }, canEdit, ready, comparing: string[], onCompare: (id: string) => void, onRestored: () => void }`. `ready` means synced at least once. `comparing` holds the version ids on screen. Until Task 5, `onCompare` does nothing.

- [ ] **Step 1: Write the failing tests** in `versions.spec.ts`. Copy the setup of `comments.spec.ts` (sync server on 1234, alice owner, bob editor, viewer). `row(page, name)` is the panel's `listitem` containing that name.
  - `alice saves a version; bob sees it without reloading`: alice types, opens Versions, fills "Name this version" with "Draft 1" and presses Enter. Bob, on his Versions tab, sees a row with "Draft 1" and "Test alice". Alice's field is empty again.
  - `a viewer sees Compare but not Save or Restore`: the row has a "Compare" button; "Save version", "Name this version" and "Restore" have count 0.
  - `saving waits until the file has loaded`: with the sync server stopped, alice opens the file and Versions. "Save version" is disabled even with a name filled in. After the sync server starts, it becomes enabled.
  - `a blank name can't be saved`: with `"   "` in the field, "Save version" is disabled.

- [ ] **Step 2: Run** `npm run e2e -w web -- versions.spec.ts`. Expected: FAIL.

- [ ] **Step 3: Build the tab** to match `.superpowers/brainstorm/770-1796827387/content/versions-compare.html`, option A.
  - **Editors only:** the name field (placeholder "Name this version", `maxLength` 100) and **Save version**.
  - **List** (`<ul>`): a fixed **Current text** row tagged "live", then each version with its name, colour dot, author ("You" for your own), `ago()` time and an "automatic" tag when it is one.
  - **Buttons:** Compare for everyone, Restore for editors. Restore is disabled until Task 6.
  - **Rows in `comparing`** get the `line-strong` border and ring and a neutral "comparing" tag.
  - **Empty:** "No saved versions yet." and, for editors, "Save one before a big change."
  - Errors use `role="alert"` at the top, as in `CommentsTab`.

- [ ] **Step 4: Run** `npm run e2e -w web -- versions.spec.ts comments.spec.ts`. Expected: PASS, 4/4 and 9/9.

- [ ] **Step 5: Commit** `feat(web): versions tab`.

---

### Task 5: Comparison in place

**Files:**
- Create: `web/src/components/versions/Comparison.tsx`
- Modify: `web/src/components/editors/LiveFile.tsx`, `web/src/app/globals.css` (tokens)
- Test: `web/e2e/versions.spec.ts`

**Interfaces:**
- Consumes: `compareTexts`, `takeSnapshot`, `useVersions().load` and `.list`.
- Produces: `Comparison` with props `{ doc, kind, list, load, left: string, right: string | null, onRight: (id: string | null) => void, onClose: () => void }`; `right: null` means Current text. `LiveFile` holds `comparison: { left: string; right: string | null } | null`.

- [ ] **Step 1: Write the failing tests.** Rows carry `data-diff="same" | "del" | "add"`; the comparison is `getByRole("region", { name: "Comparison" })`.
  - `a version compared with the current text shows red and green lines`: save "We surveyed 100 students", change 100 to 120, press Compare. One `del` row contains "100" with a `mark` around only `100`, and one `add` row marks `120`. The bar shows "+1" and "−1". The document editor is hidden. "Back to editing" brings it back with "120".
  - `the comparison follows live edits`: while alice compares with Current text, bob types a new line. An `add` row with his text appears.
  - `any version can be compared with any newer one`: save V1, V2 and V3 with different text. Compare on V1, then choose V2 in "Compare with". The rows show V1 → V2 and nothing from V3. Compare on V3 then returns the right side to "Current text".
  - `long unchanged stretches fold and open`: six unchanged lines show "⋯ 6 unchanged lines (show)". Clicking it shows them.
  - `formatting-only changes say so`: save, make the text bold, compare. It shows "The text is the same. Formatting like bold and links isn't compared."
  - `code compares too, keeping its indentation`: in a Python file, the changed line's text still starts with four spaces.
  - `on a phone, Compare closes the panel so the comparison shows`: at 390×844, after Compare the panel is hidden and the comparison is visible.
  - `the diff colours stay out of the code highlight palette`: no page needed. Read `globals.css` and `CodeEditor.tsx` with `node:fs`; none of the `--color-diff-*` values appears in `CodeEditor.tsx`.

- [ ] **Step 2: Run** them. Expected: FAIL.

- [ ] **Step 3: Implement.** Decisions:
  - **Tokens:** `diff-del #fdecea`, `diff-del-word #f6c2bd`, `diff-del-text #a92921`, `diff-add #e3f6ea`, `diff-add-word #b7e6c6`, `diff-add-text #1a6b3b`. Text on them must reach 4.5:1.
  - **The editor stays mounted:** wrap it in a `div` with `hidden` while comparing. Unmounting would lose the undo history.
  - **Current text** is re-read 300 ms after the last Yjs `update`.
  - **Compare on a row:** `left` becomes that version. `right` is kept only if it is newer than `left`; otherwise it becomes `null`. Below `lg`, also close the panel.
  - **Choosing a thread** ends the comparison, because its highlight is in the hidden editor.
  - **Bar:** older name → "Compare with" select, "+N" and "−N", then **Back to editing**. It is sticky like the toolbar and wraps on phones.
  - **Rows:** 13px text with 1.6 line height for every file type; `font-mono` for code; `whitespace-pre-wrap`; two line-number columns from `sm` up. Each changed row has a − or + and an `sr-only` "Removed:" or "Added:", so colour is never the only signal.
  - A late answer for a comparison that has since changed is dropped. A failed load shows "Couldn't load this version. Try again in a moment."

- [ ] **Step 4: Run** `npm run e2e -w web -- versions.spec.ts comments.spec.ts`. Expected: PASS, 12/12 and 9/9.

- [ ] **Step 5: Look** at 1440×900 and 390×844 screenshots against the mockup, and fix what is off.

- [ ] **Step 6: Commit** `feat(web): red and green comparison in place`.

---

### Task 6: Restore

**Files:**
- Modify: `web/src/components/versions/VersionsTab.tsx`, `web/src/components/editors/LiveFile.tsx`
- Test: `web/e2e/versions.spec.ts`

**Interfaces:**
- Consumes: `useVersions().restore`, the connection `status` from `useCollab`.
- Produces: `VersionsTab` gains the prop `connected: boolean` (`status === "connected"` and synced).

- [ ] **Step 1: Write the failing tests.**
  - `restoring brings the old text back for everyone and keeps the current text as a version`: save "Old text" as "Draft 1", change it to "New text", then Restore and confirm. Alice and bob both see "Old text". Both lists show `Before restoring "Draft 1"` tagged "automatic". Restoring that one brings "New text" back.
  - `a comment on unchanged text survives a restore`: two paragraphs, with a comment on the first. Save, change the second, restore. The highlight is still on the first paragraph and "text was deleted" is absent.
  - `restoring keeps formatting and images`: a heading, bold text and an image come back after everything is deleted and the version restored.
  - `code restores exactly, emoji included`: "print('😀')" → "print('😁')" → restore gives "print('😀')".
  - `an empty version restores to an empty page you can type in`: save the empty document, type, restore, then type "again". The page shows only "again" for both people.
  - `if a teammate types while the current text is being saved, nothing is overwritten`: use `page.route` to hold alice's `POST **/rest/v1/versions*`, let bob type "wait", wait until alice's editor shows it, then release. The alert contains "nothing was restored", and "wait" is still there for both.
  - `if the current text can't be saved, nothing is restored`: `page.route` answers that POST with a 500. The alert contains "nothing was restored" and the text is unchanged.
  - `Restore is off while disconnected`: after the sync server stops, every Restore button is disabled; it is enabled again after a restart.

- [ ] **Step 2: Run** them. Expected: FAIL.

- [ ] **Step 3: Implement.** Restore opens the one-time question inside its row: "Restore this version? The current text is saved first.", with **Restore** and **Cancel**, and focus moves to Cancel. Use `useSend` so a double click restores once. Restore is enabled only when `connected`. On success, close the comparison and show `role="status"` "Restored “<name>”."

- [ ] **Step 4: Run** `npm run e2e -w web`. Expected: every spec passes, `versions.spec.ts` 20/20.

- [ ] **Step 5: Commit** `feat(web): restore a version without losing work`.

---

### Task 7: DESIGN.md and README

**Files:**
- Modify: `web/DESIGN.md`, `web/.impeccable/design.json`, `README.md`
- Create: `docs/images/document.png`, `docs/images/comparison.png`

- [ ] **Step 1: DESIGN.md.** Add the six diff tokens, a `### Versions` and a `### Comparison` section, both written from the shipped code. Reword the Diff Reservation Rule and the two "guidance for Plan 2, not yet in code" bullets, since they are now in code. Remove the File Panel's placeholder sentence. Mirror the tokens and components in `design.json`.

- [ ] **Step 2: Screenshots.** Use a throwaway Playwright script (not committed) with two test users whose `profiles.display_name` is set to "Maya" and "Jordan". `document.png` shows both people, a comment thread and a highlight; `comparison.png` shows the red and green comparison. Both are 1440×900, with no real names or emails and no Next.js dev badge.

- [ ] **Step 3: README**, in the style of `../fraud-detector/README.md`, with these sections in order:
  1. Title, one-line pitch, CI badge, `document.png`, live link
  2. Why I built it
  3. Features (with `comparison.png`)
  4. How it works: a Mermaid diagram (browser ↔ sync server ↔ Supabase, and browser → Supabase for comments and versions), and the CRDT idea in plain words
  5. How comments stay attached
  6. How restore never loses work
  7. Limits
  8. Run it locally (keep the current steps, with `db push --remote`)
  9. Tests
  10. Tech stack
  11. What I learned
  12. Built with AI assistance

  **Limits to state:**
  - The free sync server sleeps when idle.
  - Google sign-in is in testing mode, so only invited Google accounts can use it; GitHub works for anyone.
  - Restoring a heavily restructured document can detach comments.
  - Pressing Backspace at the start of a commented paragraph can show "text was deleted" while the text is still there.
  - Versions hold up to 1 MB of text and 2 MB of document data.
  - Bold, italic and links aren't compared.
  - Versions can't be renamed or deleted.

  "Why I built it" and "What I learned" are in Aksh's voice, so they are drafts for Aksh to edit. Don't invent user numbers, results or personal history.

- [ ] **Step 4: Check** every command and claim in the README against the code, and run the design detector (0 anti-patterns).

- [ ] **Step 5: Commit** `docs: README and design notes for versions`.

---

### Task 8: Ship

- [ ] **Step 1: Full run** on the final tree: `npm test`, `npm run test:rls`, `npm run e2e -w web`, `npm run typecheck --workspaces --if-present`, `npm run lint -w web`. Expected: all pass.
- [ ] **Step 2: Ask Aksh**, then push `plan2-versions` and open the PR "Versions, comparison and restore".
- [ ] **Step 3: STOP for Aksh,** once CI is green: `npx supabase link --project-ref mozqhthcnjitsybkytvb`, then `npx supabase db push --remote` (must name **groupy-prod**), **then** merge. Merging first would show "Couldn't load versions" on the live site.
- [ ] **Step 4: Check the live site** with two accounts: save, compare, restore, and a viewer. The sync server's own code doesn't change, so this part needs no Render redeploy of its own.
