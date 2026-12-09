# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: university student groups (a creator plus a few classmates) working on group assignments together. They write shared documents and code files, often at the same time, invite each other with a link, and look at what teammates are changing.

Equally important: recruiters and interviewers who open Groupy from the creator's portfolio for a few minutes. They should meet a tool that is genuinely usable, with first screens (sign-in, workspace list, first file) polished enough to impress in a short look.

## Product Purpose

Groupy gives a student group one shared place for an assignment's documents and code, edited live by everyone, with roles that decide who can change what. Success: a group can sign in, invite teammates, and write together within a minute, without accounts to configure or files to email around.

## Positioning

Documents and code files live side by side in one workspace and are edited live through the project's own sync server (Yjs + Hocuspocus), with each person's named cursor visible. Coming in Plan 2: comments, saved versions, and a GitHub-style red/green comparison between versions with restore. A general-purpose doc tool does not combine prose, code with syntax highlighting, and a code-review-style diff for student groups.

## Operating Context

- Laptop first: writing documents and code happens on laptops. Phones must work for reading files and for joining through an invite link.
- Sessions start from an invite link (sent in a group chat) or from the workspace list.
- The free sync server sleeps when idle. The first file opened can show "Connecting… the server may be waking up (up to a minute)" while typing still works.
- People work in pairs or small groups at the same time; presence (who is here) and cursors are part of everyday use.

## Capabilities and Constraints

- Sign-in with Google or GitHub only on the live site. An email/password form exists only in dev and tests.
- Workspaces with invite links (reusable, expire in 7 days, revocable), and roles: owner, editor, viewer. Viewers see a "View only" state and cannot edit.
- Files: documents (headings, bold, italic, lists, code blocks, links, images up to 5 MB) and code files (language from the file extension, line numbers, syntax highlighting).
- Images are private to a workspace.
- Names are 1–100 characters.
- Planned (Plan 2): comments, version history, red/green diff between versions, restore.
- Technical: Next.js 16 + React 19 + Tailwind CSS 4 (`web/`), TipTap editor for documents, CodeMirror 6 for code.
- Browser tests find controls by their accessible names ("Create workspace", "File name", "Insert image", "Role for <name>", and so on). Restyling must keep those names.

## Brand Commitments

- Name: **Groupy**.
- No existing logo, colours or fonts. The creator asked for a logo to be designed as part of the design pass.
- Creator: a photographer and web designer (axsh.me). Not a binding style reference unless they say so.

## Evidence on Hand

- A live product: https://groupy-beige.vercel.app, with real flows working end to end.
- No users, testimonials, metrics or screenshots of real groups yet. Do not invent any.

## Product Principles

1. Writing together comes first. The document or code is the hero; chrome stays out of the way.
2. Always show who is here and what the connection is doing. Never leave people guessing whether their text is saved.
3. Permissions are visible, not surprising: people can always tell what their role lets them do.
4. Impress through precision. The first minute should feel finished, because recruiters judge it and students rely on it.
