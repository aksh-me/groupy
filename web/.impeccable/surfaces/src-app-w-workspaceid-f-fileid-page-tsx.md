---
version: 1
slug: "src-app-w-workspaceid-f-fileid-page-tsx"
primary_target: "src/app/w/[workspaceId]/f/[fileId]/page.tsx"
related_targets: ["src/app/sign-in/page.tsx","src/app/workspaces/page.tsx","src/app/w/[workspaceId]/layout.tsx"]
---

Scope: the whole signed-in app (sign-in, workspace list, invite errors, workspace shell with files and members, live file page). Mode: Operate. Laptop first; phones read and join.

Audience and job: student project groups write documents and code together and see each other work; recruiters open it to judge craft in seconds. Primary action: open a file and write; managers invite.

Constraints: accessible names, test ids and visible test strings stay exactly as they are (e2e). No invented claims or metrics.

## Direction contract

THESIS: Groupy speaks the group chat every student group already lives in: each teammate keeps a chat colour, and your edits read like messages delivered to the people present. It refuses the grey-sidebar, one-blue-accent editor every category default ships.

OWN-WORLD: ink-indigo shell (#1d1a33 rail and top bar) over a pale lilac ground (#f4f2fa) with white writing sheets; violet #7c5cff belongs to you alone (primary actions, your own chip, active nav); teammates get bright chat colours (coral, teal, amber, sky, pink, lime, orange) with ink text on them; Figtree for UI and prose, Geist Mono only for code. Rounded chips appear only for people and status; the document stays square-cornered and plain.

STORY: you see who is here, you write, a receipt tells you your changes were delivered, and you know your role at a glance; owners invite from the top bar.

FIRST VIEWPORT: 264px ink rail (logo, workspace, Files/Members nav, files for switching on file and member pages, account at the foot); 56px ink top bar with breadcrumb, role badge and Invite for managers; on a file, a file bar with the name as heading, presence chips and the fixed-width delivery receipt, then the toolbar and a centred white sheet. Signature move: the delivery receipt (one check while sending, two checks "Delivered" with who is here), sized so it never reflows.

FORM: The Group Chat, candidate 7 of 7 on my ordered list, seed:1151a98265e8897a. Raises kept: live state changes in place without reflow (Split-Flap); one reserved colour for you (Orienteering); versions compare on one fixed scale (Botanical, for Plan 2); counts, roles and times right-aligned tight (Mixtape).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
