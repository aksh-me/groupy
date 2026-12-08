# Groupy Foundation (Plan 1 of 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Signed-in groups share workspaces (via invite links, with owner/editor/viewer roles) containing documents and code files that several people edit live, with named cursors, deployed on free tiers.

**Architecture:** npm-workspaces monorepo. `web/` is a Next.js (App Router) site on Vercel that talks to Supabase (Auth, Postgres with Row-Level Security, Storage). `sync-server/` is a Hocuspocus (Yjs) WebSocket server on Render that checks every connection against Supabase and stores each file's Yjs state in Postgres. `packages/shared/` holds rules both sides must agree on (roles, names, languages).

**Tech Stack:** TypeScript (strict), Next.js, @supabase/supabase-js + @supabase/ssr, Supabase CLI (migrations via `npx supabase`), Yjs, @hocuspocus/server + @hocuspocus/provider, TipTap (StarterKit, Collaboration, collaboration caret/cursor, Image, Link), CodeMirror 6 + y-codemirror.next, Vitest, Playwright, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-08-groupy-design.md` (Plan 2 will cover spec goals 7–10: comments, versions, red/green comparison, restore, plus the final README).

## Global Constraints

- TypeScript `strict: true` everywhere; Node 22+ (dev machine has Node 24, Windows; CI uses Node 22).
- Free tiers only: Vercel Hobby, Supabase Free (2 projects: `groupy-dev` for development/tests/CI, `groupy-prod` for the live site), Render Free.
- RLS enabled on **every** table; no table readable or writable without a policy.
- The Supabase **service-role key** is used only in `sync-server/` and in test helpers, never in `web/` browser code, never committed. Secrets live in `.env*` files (gitignored) and GitHub/Vercel/Render secret settings.
- Sign-in on the live site: Google and GitHub only. Email+password sign-in is shown only when `NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN=true` (dev/test), and the Email provider is **disabled** in `groupy-prod`.
- Roles: `owner | editor | viewer`, exactly one owner per workspace; permissions table exactly as spec §2 goal 4.
- Invite links: random token, chosen role, expire 7 days after creation, revocable, reusable until expiry/revocation.
- Names (workspace, file): trimmed, 1–100 characters.
- Code languages by extension: `.py` python, `.js/.mjs/.cjs` javascript, `.ts/.tsx` typescript, `.java` java, `.c/.h` c, `.cpp/.cc/.hpp` cpp, `.html/.htm` html, `.css` css, `.sql` sql, `.md` markdown, anything else `plain`.
- Images in documents: max 5 MB, types png/jpeg/gif/webp, stored at `images/<workspace_id>/<uuid>.<ext>`, readable only by that workspace's members, never deleted.
- Git: one branch + pull request per task, CI green before merge, squash merge. **No `Co-Authored-By` or "Generated with" lines in commits or PRs.**
- Code is read by a beginner: one-line comments explain *why* wherever the code can't.

## Review Focus

1. **Sync server asleep (Render cold start, ~30–60 s).** The editor must show "Connecting… the server may be waking up" and must keep whatever the user typed meanwhile (Yjs buffers locally) → test in Task 8.
2. **Login token expires mid-session (~1 h).** The provider must reconnect with a fresh token, not lock the user out; an expired token must be refused by the server → tests in Tasks 6 and 8.
3. **Invite link opened while signed out.** After sign-in, the user must land back on the invite and join → test in Task 4.
4. **File deleted while someone has it open.** A pending save must not recreate it → test in Task 7.
5. **Empty, whitespace-only or 300-character names.** Rejected with a clear message, both in the UI and by the database → tests in Tasks 1 and 2.

---

## File Structure

```
groupy/
├─ package.json                 npm workspaces: web, sync-server, packages/*; scripts test, test:rls, e2e, lint
├─ .github/workflows/ci.yml     lint + unit + rls + sync tests (+ e2e) on every PR
├─ .env.example                 every variable name, no values
├─ packages/shared/src/
│   ├─ roles.ts                 Role, Action, can()
│   ├─ names.ts                 validateName()
│   ├─ languages.ts             Language, languageFromFilename()
│   ├─ images.ts                MAX_IMAGE_BYTES, ALLOWED_IMAGE_TYPES, validateImage()
│   └─ index.ts
├─ supabase/migrations/         SQL: schema, RLS, functions, storage policies
├─ tests/
│   ├─ helpers/users.ts         createTestUser(), deleteTestUser() (service role)
│   └─ rls/*.test.ts            database rules, run against groupy-dev
├─ sync-server/src/
│   ├─ index.ts                 reads env, calls createServer().listen()
│   ├─ server.ts                createServer(): Hocuspocus config
│   ├─ auth.ts                  authorize()
│   ├─ persistence.ts           loadState(), saveState()
│   └─ revocation.ts            watchMemberships(), recheckConnections()
├─ sync-server/test/*.test.ts
└─ web/
    ├─ src/lib/supabase/{client,server}.ts, src/middleware.ts
    ├─ src/lib/collab/useCollab.ts
    ├─ src/app/(auth)/sign-in, auth/callback, invite/[token]
    ├─ src/app/w/[workspaceId]/ (files list, members), f/[fileId]/ (editor)
    ├─ src/components/editors/{DocEditor,CodeEditor,Presence,ConnectionBanner}.tsx
    └─ e2e/*.spec.ts            Playwright, two-browser tests
```

---

### Task 1: Monorepo, shared rules, CI, GitHub repo

**Files:**
- Create: `package.json`, `tsconfig.base.json`, `.gitignore`, `.env.example`, `.github/workflows/ci.yml`, `packages/shared/{package.json,tsconfig.json,src/*.ts}`
- Test: `packages/shared/test/{roles,names,languages,images}.test.ts`

**Interfaces:**
- Produces (`@groupy/shared`):
  - `type Role = "owner" | "editor" | "viewer"`
  - `type Action = "read" | "comment" | "edit" | "manageFiles" | "manageMembers"`
  - `can(role: Role, action: Action): boolean`
  - `validateName(raw: string): string` returns the trimmed name; throws `Error("Name can't be empty")` / `Error("Name must be 100 characters or fewer")`
  - `type Language = "python" | "javascript" | "typescript" | "java" | "c" | "cpp" | "html" | "css" | "sql" | "markdown" | "plain"`
  - `languageFromFilename(name: string): Language` (case-insensitive extension)
  - `MAX_IMAGE_BYTES = 5 * 1024 * 1024`, `ALLOWED_IMAGE_TYPES = ["image/png","image/jpeg","image/gif","image/webp"]`
  - `validateImage(file: { size: number; type: string }): void` throws `Error("Images must be 5 MB or smaller")` / `Error("Only PNG, JPEG, GIF or WebP images")`

- [ ] **Step 1: Scaffold.** `git init` in `D:\LinkedIN Projects\groupy`; root `package.json` with `"workspaces": ["web", "sync-server", "packages/*"]` and Vitest as a root dev dependency; `.gitignore` covers `node_modules/`, `.env*` except `.env.example`, `.next/`, `dist/`, `playwright-report/`, `test-results/`, `.superpowers/`.
- [ ] **Step 2: Write the failing tests**

```ts
// roles.test.ts — the spec's permission table, row by row
expect(can("viewer", "read")).toBe(true);
expect(can("viewer", "comment")).toBe(true);
expect(can("viewer", "edit")).toBe(false);
expect(can("viewer", "manageFiles")).toBe(false);
expect(can("editor", "edit")).toBe(true);
expect(can("editor", "manageFiles")).toBe(true);
expect(can("editor", "manageMembers")).toBe(false);
expect(can("owner", "manageMembers")).toBe(true);

// names.test.ts
expect(validateName("  Report  ")).toBe("Report");
expect(() => validateName("   ")).toThrow("Name can't be empty");
expect(() => validateName("x".repeat(101))).toThrow("100 characters or fewer");
expect(validateName("x".repeat(100))).toHaveLength(100);

// languages.test.ts
expect(languageFromFilename("main.PY")).toBe("python");
expect(languageFromFilename("app.tsx")).toBe("typescript");
expect(languageFromFilename("x.hpp")).toBe("cpp");
expect(languageFromFilename("Makefile")).toBe("plain");
expect(languageFromFilename("notes.txt")).toBe("plain");

// images.test.ts
expect(() => validateImage({ size: MAX_IMAGE_BYTES + 1, type: "image/png" })).toThrow("5 MB");
expect(() => validateImage({ size: 10, type: "image/svg+xml" })).toThrow("PNG, JPEG, GIF or WebP");
expect(() => validateImage({ size: MAX_IMAGE_BYTES, type: "image/webp" })).not.toThrow();
```

- [ ] **Step 3: Run** `npm test -w packages/shared` → Expected: FAIL (modules not found).
- [ ] **Step 4: Implement** the four modules and `index.ts` re-exports. SVG is excluded on purpose (it can carry scripts).
- [ ] **Step 5: Run** `npm test -w packages/shared` → Expected: all pass.
- [ ] **Step 6: CI.** `ci.yml`: on pull_request and push to main; Node 22; `npm ci`; `npm run lint --if-present`; `npm test` (all workspaces). Later tasks add jobs.
- [ ] **Step 7: Commit and publish.** Commit spec + plan + this task. **Ask Aksh before creating the public repo**, then `gh repo create aksh-me/groupy --public --source . --push --description "Write documents and code together, live"`. Further tasks use branch → PR → green CI → squash merge.

---

### Task 2: Supabase projects, schema and Row-Level Security

**Files:**
- Create: `supabase/config.toml` (via `npx supabase init`), `supabase/migrations/<timestamp>_core.sql`, `tests/helpers/users.ts`, `tests/rls/{workspaces,memberships,invites,files}.test.ts`, root `vitest.rls.config.ts`
- Modify: `package.json` (script `test:rls`), `.env.example`, `ci.yml` (rls job using secrets `DEV_SUPABASE_URL`, `DEV_SUPABASE_ANON_KEY`, `DEV_SUPABASE_SERVICE_ROLE_KEY`)

**Interfaces:**
- Consumes: name and role rules from Task 1 (mirrored as SQL constraints).
- Produces (database):
  - Tables per spec §5 data model, minus `versions` and `comments` (Plan 2): `profiles(id uuid pk → auth.users, display_name text, avatar_url text)`, `workspaces(id, name, created_by, created_at)`, `memberships(workspace_id, user_id, role, created_at, pk(workspace_id,user_id))`, `invites(token text pk, workspace_id, role, created_by, created_at, expires_at default now()+7 days, revoked_at)`, `files(id, workspace_id, kind 'doc'|'code', name, language, created_by, created_at, updated_at)`, `file_content(file_id pk → files on delete cascade, yjs_state text /* base64 */, updated_at)`.
  - Checks: `char_length(btrim(name)) between 1 and 100` on workspaces and files; role in the three values; invite role in `editor|viewer`; unique partial index `memberships(workspace_id) where role = 'owner'`.
  - Triggers: new `auth.users` row → `profiles` row (name/avatar from provider metadata, fallback to email prefix); new `workspaces` row → owner membership for `created_by`.
  - Helper SQL functions (security definer, `search_path` pinned): `role_in(ws uuid) returns text` (caller's role or null).
  - RPC: `accept_invite(p_token text) returns uuid` → workspace id; errors `'Invite not found'`, `'Invite has expired'`, `'Invite was revoked'`; if already a member, returns the id without changing the role.
  - `file_content`: no policies for `authenticated` (only the service role, i.e. the sync server, touches it).
- Produces (tests): `createTestUser(label: string): Promise<{ id: string; email: string; password: string; client: SupabaseClient }>` (admin API, `email_confirm: true`, email `groupy-test-<random>@example.com`, returns a signed-in client); `deleteTestUser(id: string): Promise<void>`.

- [ ] **Step 1: Aksh's setup (STOP and ask).** Create Supabase projects `groupy-dev` and `groupy-prod` (region Canada if offered). In `groupy-dev`, keep the Email provider on and turn off "Confirm email". Put the dev URL, anon key and service-role key in `.env.test` (gitignored), and add them as GitHub Actions secrets. Claude never types keys or passwords.
- [ ] **Step 2: Write the failing RLS tests** (each file creates its own users in `beforeAll`, deletes them in `afterAll`):

```ts
// workspaces.test.ts
it("creator becomes owner", ...)                // insert workspace → memberships row role "owner"
it("outsider sees nothing", ...)                // outsider select workspaces/files/memberships → []
it("rejects blank and 101-char names", ...)     // insert "   " and "x".repeat(101) → error
it("only owner can rename or delete", ...)      // editor update/delete → 0 rows affected

// memberships.test.ts
it("owner changes a member's role", ...)        // owner: editor → viewer succeeds
it("nobody else can change roles", ...)         // editor tries to promote self → 0 rows
it("cannot create a second owner", ...)         // owner sets member role "owner" → error
it("member can leave, owner cannot", ...)       // delete own membership: editor ok, owner → 0 rows
it("owner can remove a member", ...)

// invites.test.ts
it("owner creates invite; editor cannot", ...)
it("accept joins with the invite's role", ...)  // rpc accept_invite → membership role "viewer"
it("expired invite is refused", ...)            // service role sets expires_at in the past → error "Invite has expired"
it("revoked invite is refused", ...)            // → "Invite was revoked"
it("invite can be used by several people", ...)
it("re-accepting keeps the existing role", ...)

// files.test.ts
it("editor creates, renames, deletes files", ...)
it("viewer can read but not create, rename or delete", ...)
it("nobody but the service role can read file_content", ...) // member select → []
```

- [ ] **Step 3: Run** `npm run test:rls` → Expected: FAIL (tables don't exist).
- [ ] **Step 4: Write the migration**; policies use `role_in(workspace_id)`: select = any role; files insert/update/delete = `owner|editor`; workspaces update/delete = owner; memberships update = owner, and not on the owner row; memberships delete = (own row and role ≠ owner) or (caller is owner and row ≠ owner); invites insert/update(revoke)/select = owner. Apply: `npx supabase link --project-ref <dev ref>` then `npx supabase db push`.
- [ ] **Step 5: Run** `npm run test:rls` → Expected: all pass.
- [ ] **Step 6: Commit, PR, merge.**

---

### Task 3: Web app shell and sign-in

**Files:**
- Create: `web/` via `npx create-next-app@latest web --ts --app --eslint --tailwind --src-dir --import-alias "@/*" --use-npm`; `web/src/lib/supabase/{client,server}.ts`, `web/src/middleware.ts`, `web/src/app/sign-in/page.tsx`, `web/src/app/auth/callback/route.ts`, `web/src/app/workspaces/page.tsx` (placeholder list), `web/playwright.config.ts`, `web/e2e/helpers.ts`, `web/e2e/auth.spec.ts`
- Modify: `ci.yml` (e2e job: build web, start it, run Playwright with dev secrets and `NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN=true`)

**Interfaces:**
- Consumes: `createTestUser` (Task 2).
- Produces: `createClient()` in `web/src/lib/supabase/client.ts` (browser) and `web/src/lib/supabase/server.ts` (server components/route handlers, cookie-based, `@supabase/ssr`); middleware refreshes the session and redirects signed-out users to `/sign-in?next=<path>` for everything except `/sign-in`, `/auth/*`, static files; `signInAs(page, user)` e2e helper (fills the password form).
- Sign-in page: "Continue with Google", "Continue with GitHub" (OAuth `redirectTo` = `/auth/callback?next=…`), and an email/password form only when the env flag is `"true"`. After sign-in → `next` or `/workspaces`. Header shows the profile name and a "Sign out" button.

- [ ] **Step 1: Aksh's setup (STOP and ask).** Create a GitHub OAuth app and a Google OAuth client with callback `https://<dev ref>.supabase.co/auth/v1/callback`; paste the client IDs/secrets into the Supabase dashboard (Auth → Providers). Add Site URL `http://localhost:3000` and the redirect URL `http://localhost:3000/auth/callback`.
- [ ] **Step 2: Write the failing e2e tests** (`auth.spec.ts`):
  - `signed-out visitor is sent to sign-in` → visit `/workspaces`, expect URL `/sign-in?next=%2Fworkspaces`.
  - `password sign-in lands on workspaces and shows the name` → `signInAs`, expect heading "Your workspaces" and the user's display name.
  - `sign out returns to sign-in`.
  - `OAuth buttons are present` → both buttons visible (not clicked; OAuth can't be automated).
- [ ] **Step 3: Run** `npm run e2e -w web` → Expected: FAIL.
- [ ] **Step 4: Implement** clients, middleware, pages.
- [ ] **Step 5: Run** → Expected: pass. Also sign in manually once with GitHub at `localhost:3000` (Aksh).
- [ ] **Step 6: Commit, PR, merge.**

---

### Task 4: Workspaces, members and invite links

**Files:**
- Create: `web/src/app/workspaces/page.tsx` (list + create form), `web/src/app/w/[workspaceId]/layout.tsx` (name, role badge, nav), `web/src/app/w/[workspaceId]/members/page.tsx`, `web/src/app/invite/[token]/page.tsx`, server actions in `web/src/app/w/[workspaceId]/actions.ts`
- Test: `web/e2e/workspaces.spec.ts`

**Interfaces:**
- Consumes: tables, RLS and `accept_invite` (Task 2); `can`, `validateName` (Task 1); `signInAs` (Task 3).
- Produces: routes `/workspaces`, `/w/[workspaceId]` (files, Task 5), `/w/[workspaceId]/members`, `/invite/[token]`.
- Members page (everyone sees the list; owner-only controls hidden for others via `can(role, "manageMembers")`): create invite (role select editor/viewer) → shows copyable link `<origin>/invite/<token>` and expiry date; list of active invites with "Revoke"; per member role select and "Remove"; "Leave workspace" for non-owners; "Delete workspace" for owner behind a confirm dialog that requires typing the workspace name.
- `/invite/[token]`: signed out → middleware sends to sign-in with `next` back here; signed in → calls `accept_invite`, redirects to `/w/<id>`; errors shown in plain words with a link to `/workspaces`.

- [ ] **Step 1: Write the failing e2e tests** (two browser contexts = two users):
  - `create workspace; creator is owner` (role badge "Owner").
  - `blank workspace name shows an error` (message "Name can't be empty").
  - `viewer invite: second user joins as viewer`.
  - `signed-out invitee signs in and lands in the workspace` (Review Focus 3).
  - `revoked invite shows "Invite was revoked"`.
  - `owner changes viewer to editor; member sees the new badge after reload`.
  - `member leaves; workspace disappears from their list`.
  - `non-owner sees no invite or role controls`.
  - `delete workspace requires typing its name`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → pass. **Step 5: Commit, PR, merge.**

---

### Task 5: Files list

**Files:**
- Create: `web/src/app/w/[workspaceId]/page.tsx` (file list), `web/src/app/w/[workspaceId]/f/[fileId]/page.tsx` (placeholder showing name/kind until Task 8), actions in the workspace `actions.ts`
- Test: `web/e2e/files.spec.ts`

**Interfaces:**
- Consumes: `languageFromFilename`, `validateName`, `can(role, "manageFiles")`.
- Produces: route `/w/[workspaceId]/f/[fileId]`; file rows with `kind` and (for code) `language` set from the name at creation and on rename.
- List shows name, kind icon (doc/code), language for code, last updated. "New document" / "New code file" (name input). Rename inline. Delete behind a confirm dialog ("This can't be undone"). Viewers see the list only.

- [ ] **Step 1: Failing e2e tests:** `editor creates a document and a code file "main.py" (shows "Python")`; `renaming main.py to app.ts changes language to TypeScript`; `delete asks for confirmation and removes the file`; `viewer sees files but no create/rename/delete controls`; `blank file name shows an error`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → pass. **Step 5: Commit, PR, merge.**

---

### Task 6: Sync server — who may connect

**Files:**
- Create: `sync-server/{package.json,tsconfig.json}`, `sync-server/src/{index.ts,server.ts,auth.ts}`, `sync-server/test/helpers.ts`, `sync-server/test/auth.test.ts`
- Modify: `ci.yml` (sync-server tests with dev secrets), `.env.example` (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PORT`)

**Interfaces:**
- Consumes: database (Task 2), `createTestUser` (Task 2), `can` (Task 1).
- Produces:
  - `authorize(token: string, fileId: string, admin: SupabaseClient): Promise<{ userId: string; role: Role } | null>`: verifies the token with `admin.auth.getUser(token)` (rejects expired/invalid), looks up the file's workspace and the user's membership; `null` when any step fails.
  - `createServer(opts: { port: number; supabaseUrl: string; serviceRoleKey: string; recheckMs?: number }): Hocuspocus` (Hocuspocus document name = file id). `onAuthenticate` throws for `null`; sets `connection.readOnly = !can(role, "edit")`; stores `{ userId, role, workspaceId, token }` in the connection context.
  - Test helper `connect(port, fileId, token): Promise<{ doc: Y.Doc; provider: HocuspocusProvider; status: "authenticated" | "denied" }>` (uses `ws` as the WebSocket polyfill).

- [ ] **Step 1: Failing tests** (server started on a random port per file):
  - `outsider is denied`.
  - `garbage token is denied`; `expired token is denied` (Review Focus 2: use a token signed with a past `exp`, or a session revoked via `admin.auth.admin.signOut`).
  - `unknown file id is denied`.
  - `editor connects read-write`.
  - `viewer connects but their edits are not applied` (viewer inserts text; a second editor connection never receives it).
  - `two editors converge` (both insert into the same `Y.Text`; after sync both strings are equal and contain both insertions).
- [ ] **Step 2: Run** `npm test -w sync-server` → FAIL. **Step 3: Implement.** **Step 4: Run** → pass. **Step 5: Commit, PR, merge.**

---

### Task 7: Sync server — saving, loading and losing access

**Files:**
- Create: `sync-server/src/{persistence.ts,revocation.ts}`, `sync-server/test/{persistence,revocation}.test.ts`
- Modify: `sync-server/src/server.ts`

**Interfaces:**
- Consumes: Task 6 server and helpers.
- Produces:
  - `loadState(admin, fileId): Promise<Uint8Array | null>`; `saveState(admin, fileId, state: Uint8Array): Promise<void>` (upsert into `file_content`, base64; a foreign-key error because the file was deleted is logged and swallowed, never retried). Wired via Hocuspocus's Database extension (`fetch`/`store`) with `debounce: 2000`, `maxDebounce: 10000`; the last client leaving triggers a store.
  - `recheckConnections(server, admin): Promise<void>`: for each open connection, re-runs `authorize` with the stored token; denied → close the connection; role changed → update `readOnly`; file gone → close all connections for that document.
  - `watchMemberships(server, admin): () => void`: Supabase Realtime subscription on `memberships` and `files` (service role) that calls `recheckConnections` for the affected workspace immediately; plus an interval every `recheckMs` (default 60 000) for token expiry. Returns an unsubscribe function.

- [ ] **Step 1: Failing tests:**
  - `text survives a server restart` (edit, close all, stop server, start new server, reconnect → same text).
  - `deleted file is not recreated by a pending save` (Review Focus 4: edit, delete the `files` row before the debounce fires, wait 3 s → no `file_content` row, no crash).
  - `removed member is disconnected within 5 seconds`.
  - `editor demoted to viewer can no longer change the text within 5 seconds`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → pass. **Step 5: Commit, PR, merge.**

---

### Task 8: Live editors in the browser

**Files:**
- Create: `web/src/lib/collab/useCollab.ts`, `web/src/components/editors/{DocEditor,CodeEditor,Presence,ConnectionBanner}.tsx`, `web/src/lib/images.ts` (upload), `supabase/migrations/<timestamp>_images_bucket.sql`
- Modify: `web/src/app/w/[workspaceId]/f/[fileId]/page.tsx`, `.env.example` (`NEXT_PUBLIC_SYNC_URL`)
- Test: `web/e2e/collab.spec.ts`, `tests/rls/images.test.ts`

**Interfaces:**
- Consumes: sync server (Tasks 6–7), `validateImage`, `MAX_IMAGE_BYTES`, `languageFromFilename`.
- Produces:
  - `useCollab(fileId: string, user: { name: string; color: string }): { doc: Y.Doc; provider: HocuspocusProvider; status: "connecting" | "connected" | "disconnected"; readOnly: boolean }`. The provider's `token` is a **function** returning the current Supabase access token (so reconnects use a fresh token, per Review Focus 2). Colour picked deterministically from the user id.
  - Documents use `doc.getXmlFragment("content")`; code uses `doc.getText("code")`. (Plan 2's versions rely on these exact names.)
  - `DocEditor`: TipTap StarterKit (headings, bold, italic, lists, code blocks), Link, Image, Collaboration, collaboration caret with names/colours; toolbar; image button → `validateImage` → upload to bucket `images` at `<workspace_id>/<uuid>.<ext>` → insert. `editable = !readOnly`.
  - `CodeEditor`: CodeMirror 6 with the language extension for the file's `Language`, line numbers, `yCollab(ytext, provider.awareness)`; read-only via `EditorState.readOnly` when `readOnly`.
  - `Presence`: avatars/names of everyone in the file (from awareness).
  - `ConnectionBanner`: while `status !== "connected"`, shows "Connecting… the server may be waking up (up to a minute)"; text typed meanwhile stays in the editor and syncs on connect.
  - Storage policies: read and insert allowed only when the first path segment is a workspace where `role_in` is not null (insert: owner|editor); no update/delete policies.

- [ ] **Step 1: Failing tests:**
  - e2e `two people type in the same document and both see both edits`.
  - e2e `each sees the other's named cursor` (caret label with the other user's name).
  - e2e `two people edit the same code file; Python highlighting is on`.
  - e2e `viewer's editor is read-only` (typing changes nothing; banner/badge says "View only").
  - e2e `typing while the sync server is unreachable is kept and syncs after it starts` (start the page with the sync server stopped, type, start the server, second user sees the text) (Review Focus 1).
  - e2e `image over 5 MB shows "Images must be 5 MB or smaller"`.
  - rls `outsider cannot read another workspace's image`; `viewer cannot upload`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → pass. **Step 5: Commit, PR, merge.**

---

### Task 9: Deploy

**Files:**
- Create: `render.yaml` (sync server: build `npm ci && npm run build -w sync-server`, start `node sync-server/dist/index.js`, health check `/`)
- Modify: `README.md` (short "Run it locally" + live links; the full README is Plan 2)

**Interfaces:**
- Consumes: everything above.
- Produces: live web URL (Vercel) and sync URL (`wss://…onrender.com`).

- [ ] **Step 1: Aksh's setup (STOP and ask).** Sign up for Render and Vercel with GitHub. In `groupy-prod`: disable the Email provider, enable Google and GitHub (new OAuth callback URLs for the prod project), set Site URL and redirect URLs to the Vercel domain. Enter secrets in Render (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) and Vercel (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SYNC_URL`; **not** the password-login flag).
- [ ] **Step 2: Apply migrations to prod:** `npx supabase link --project-ref <prod ref>` → `npx supabase db push`.
- [ ] **Step 3: Deploy** (Render from `render.yaml`, Vercel root directory `web`).
- [ ] **Step 4: Smoke test on the live site:** Aksh signs in with GitHub in one browser and Google (or a friend) in another; create workspace, invite, both edit a document and a code file, see cursors; confirm the password form is absent and that `/auth/v1/token?grant_type=password` is refused by prod.
- [ ] **Step 5: Commit, PR, merge;** set the repo homepage to the live URL.

---

## Plan 2 (next): comments, versions, red/green comparison, restore, full README

Written after Plan 1 ships, against the same spec (§2 goals 7–11, §8). It builds on: `getXmlFragment("content")` / `getText("code")`, `useCollab`, `authorize`, `role_in`, and the sync server's persistence.
