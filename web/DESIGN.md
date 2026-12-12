---
name: Groupy
description: Write documents and code together, live, in the grammar of the group chat.
colors:
  ink: "#1d1a33"
  ink-2: "#2a2646"
  ink-3: "#38335c"
  on-ink: "#ebe9f8"
  on-ink-2: "#a7a2cf"
  ground: "#f4f2fa"
  sheet: "#ffffff"
  wash: "#faf9fd"
  line: "#e1ddf0"
  line-strong: "#cbc4e6"
  text: "#1d1a33"
  text-2: "#4a4670"
  text-3: "#6a6690"
  prose: "#2b2842"
  you: "#7c5cff"
  you-hover: "#6b4aee"
  you-soft: "#ece6ff"
  you-on-ink: "#c9bcff"
  selection: "#d9cfff"
  delivered: "#2fd0bc"
  chat-coral: "#ff6b5b"
  chat-teal: "#18a999"
  chat-amber: "#f2b134"
  chat-sky: "#3fa7f5"
  chat-pink: "#ff7eb6"
  chat-lime: "#8cc63f"
  chat-orange: "#ff9446"
  danger: "#c4322b"
  danger-hover: "#a92921"
  danger-soft: "#fdecea"
  warn-soft: "#fff4d6"
  warn-text: "#6e4a00"
  diff-del: "#fdecea"
  diff-del-word: "#f6c2bd"
  diff-del-text: "#a92921"
  diff-add: "#e3f6ea"
  diff-add-word: "#b7e6c6"
  diff-add-text: "#1a6b3b"
  code-string: "#8a5a00"
  code-number: "#1f6fb2"
  code-comment: "#7a76a0"
  code-type: "#0e7490"
  code-property: "#3d3a6b"
typography:
  display:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2rem, 4vw, 3.25rem)"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  doc-heading:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "-0.01em"
  bar-title:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
  body:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "\"ss01\""
  prose:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.75
  control:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
  label:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
  chip:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
  code:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: "13.5px"
    fontWeight: 400
    lineHeight: 1.65
rounded:
  sheet: "4px"
  md: "6px"
  lg: "8px"
  chip: "12px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  control-sm: "32px"
  control: "36px"
  file-bar: "48px"
  top-bar: "56px"
  rail: "264px"
  sheet-max: "760px"
components:
  button-primary:
    backgroundColor: "{colors.you}"
    textColor: "{colors.sheet}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "{spacing.control}"
  button-primary-hover:
    backgroundColor: "{colors.you-hover}"
  button-secondary:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.text}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "{spacing.control}"
  button-secondary-hover:
    backgroundColor: "{colors.ground}"
  button-danger:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.danger}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "{spacing.control}"
  button-danger-hover:
    backgroundColor: "{colors.danger-soft}"
  button-danger-solid:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.md}"
    height: "{spacing.control}"
  input:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "{spacing.control}"
  panel:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.lg}"
  rail-link:
    textColor: "{colors.on-ink-2}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "0 8px"
    height: "{spacing.control-sm}"
  rail-link-hover:
    backgroundColor: "{colors.ink-2}"
    textColor: "{colors.on-ink}"
  rail-link-active:
    backgroundColor: "{colors.you}"
    textColor: "{colors.sheet}"
  role-chip:
    textColor: "{colors.you-on-ink}"
    typography: "{typography.chip}"
    rounded: "{rounded.chip}"
    padding: "0 12px"
    height: "24px"
  presence-chip:
    textColor: "{colors.ink}"
    typography: "{typography.chip}"
    rounded: "{rounded.chip}"
    size: "32px"
  presence-chip-you:
    backgroundColor: "{colors.you}"
    textColor: "{colors.sheet}"
  receipt:
    backgroundColor: "{colors.ink-2}"
    textColor: "{colors.on-ink}"
    rounded: "{rounded.chip}"
    padding: "0 12px"
    height: "{spacing.control-sm}"
    width: "18.5rem"
  doc-sheet:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.prose}"
    typography: "{typography.prose}"
    rounded: "{rounded.sheet}"
    padding: "56px 64px"
    width: "{spacing.sheet-max}"
---

# Design System: Groupy

## Overview

**Creative North Star: "The Group Chat"**

Groupy speaks the group chat every student group already lives in. An ink-indigo shell (rail and top bar) frames a pale lilac ground, and the work sits on plain white sheets. Every teammate keeps a bright chat colour; violet belongs to you alone. Your edits are treated like messages: a delivery receipt says one check while sending and two checks once delivered, with who is here.

The system is calm and dense where it is chrome, and quiet where it is work. Chrome speaks in chips, initials and short status lines; the document and the code are square-ish, unadorned and centred. Live state changes in place: the receipt is fixed-width, the connection notice floats instead of pushing the page, presence chips overlap rather than reflow. The single authored motion is the receipt's second check drawing in.

It rejects the category default: the grey sidebar with one blue accent that every editor ships.

**Key Characteristics:**
- Ink shell, lilac ground, white sheets: three planes, no grey.
- Violet is you; seven chat colours are everyone else, with ink text on them.
- Rounded 12px chips only for people and status; controls 6px; the writing sheet 4px.
- Figtree everywhere except code, which is Geist Mono.
- Live state never reflows the layout.
- Counts, roles and times sit right, tight, in tabular figures.

## Colors

A two-temperature palette: deep ink and pale lilac neutrals with one reserved violet and a ring of warm-and-bright chat colours.

### Primary
- **You Violet** (you): the user's own colour. Primary buttons, the active rail item, your own presence chip, your avatar, the caret, focus rings, selected images. Hovers to **Deep Violet** (you-hover), which is also the code keyword colour.
- **Violet Wash** (you-soft): the active line-number gutter, the document file-type tile.
- **Violet on Ink** (you-on-ink): the role chip text and border, and focus outlines inside the ink shell.

### Secondary
- **Delivered Teal** (delivered): the receipt's checks and the "live" dot. Used for nothing else.
- **Chat colours** (chat-coral, chat-teal, chat-amber, chat-sky, chat-pink, chat-lime, chat-orange): one per teammate, assigned by join order so up to seven never share. Always carry ink text. Selection tint is the same colour at 20% alpha (`33` suffix). The logo is two chat bubbles (coral, teal) whose overlap is violet.

### Tertiary
- **Danger Red** (danger, danger-hover, danger-soft): destructive buttons, access-revoked notices, error text.
- **Warn Cream** (warn-soft with warn-text): the "Connecting…" toast; its pulsing dot uses chat-amber.

### Neutral
- **Ink** (ink, ink-2, ink-3): the rail, top bar and sign-in panel; ink-2 is hover and the receipt pill; ink-3 is dividers, the "+N" overflow chip and the active file in the rail.
- **On Ink** (on-ink, on-ink-2): primary and secondary text on the shell.
- **Lilac Ground** (ground): the page behind sheets and panels; also inline-code fill and the View only chip.
- **Sheet** (sheet): documents, panels, inputs, the code surface. **Wash** (wash) is row hover and the code gutter.
- **Lines** (line, line-strong): borders at rest and on hover.
- **Text** (text, text-2, text-3): headings, secondary copy, meta. **Prose** (prose) is the softer ink of document body text.

### Comparison
- **Removed** (diff-del, diff-del-word, diff-del-text) and **Added** (diff-add, diff-add-word, diff-add-text): the line, the changed words inside it, and its sign and count. Used only by the version comparison. Ink text on every one of them.

### Code highlight
Keywords and tags take Deep Violet; strings take code-string (ochre), numbers code-number (blue), comments code-comment (italic), types code-type (cyan), properties code-property; functions are ink at 600; punctuation is text-2.

### Named Rules
**The Violet Is You Rule.** Violet (you, you-hover, you-soft, you-on-ink) marks only the current user, their actions and their focus. A teammate is never violet; the chat palette has no violet in it.

**The Ink On Chat Rule.** Text on a chat colour is always ink, never white. White text appears only on violet, danger and the shell.

**The Diff Reservation Rule.** The code highlight palette contains no red and no green. Those hues belong to the version comparison: only removed and added lines use the diff tokens. (Backed by a test that reads `CodeEditor.tsx`. Danger red still exists for destructive UI and the wavy underline on invalid code; it is never a syntax colour.)

## Typography

**Display Font:** Figtree (with ui-sans-serif, system-ui)
**Body Font:** Figtree, with stylistic set `ss01` on
**Label/Mono Font:** Geist Mono, for code only

**Character:** One friendly geometric sans carries both chrome and prose, set heavy (600 to 700) with slight negative tracking on headings; mono appears only where the content is code, including code file names.

### Hierarchy
- **Display** (700, clamp(2rem, 4vw, 3.25rem), 1.08, -0.025em, max 18ch): the sign-in statement only.
- **Headline** (700, 1.75rem, 1.25, -0.02em): top-level page titles such as "Your workspaces". Sign-in uses 1.5rem at -0.015em.
- **Doc heading** (700, 2rem, 1.25, -0.02em, balanced): H1 inside a document. H2 is 650 weight at 1.25rem/1.4 with 2rem above.
- **Title** (700, 1.25rem, -0.01em): section heads ("Files", "People", "Invite links").
- **Bar title** (600, 15px, white): the file or page name in the top bar.
- **Body** (400, 1rem): UI copy. **Prose** (400, 1rem, 1.75) for documents, blocks 1rem apart.
- **Control** (600, 14px): buttons and rail links; small controls drop to 13px.
- **Label** (500, 13px): field labels, meta lines, counts, times.
- **Chip** (600 to 700, 12px): role chip, presence initials, receipt text, caret name tags.
- **Code** (Geist Mono, 13.5px, 1.65): the code surface; inline code at 0.875em.

### Named Rules
**The Mono Means Code Rule.** Geist Mono appears only for code: the code editor, code blocks, inline code, and the names of code files. Never for labels, numbers or decoration.

**The Tabular Meta Rule.** Counts, roles and relative times are 13px (12px in the rail), text-3, `tabular-nums`, right-aligned at the end of their row.

## Layout

Laptop-first application shell. At `lg` (1024px) and up: a sticky full-height ink rail 264px wide (logo row 56px, workspace name, Files/Members nav, then "Recently edited" files on every page except the file list, account at the foot), and a 56px ink top bar with breadcrumb, role chip and Invite. Below `lg` the rail collapses into a wrapping horizontal ink strip with the mark only.

Content pages centre in a 56rem column (max-w-4xl) with 32 to 40px top padding and 24px gaps. Single-purpose pages (sign-in form, invite error, missing workspace) use 24rem to 28rem columns. Sign-in splits into two equal columns: ink statement left, form right.

The file page stacks a 48px sticky white toolbar under the bars, then the document sheet centred at 760px with 56px/64px padding (40px/24px on small screens). Code files fill the width with a 70vh minimum.

Spacing runs on a 4px base: 4, 8, 12, 16, 24, 32. Controls are 36px tall, small controls and rail rows 32px.

## Elevation & Depth

Flat by default. Depth comes from the three tonal planes (ink shell, lilac ground, white sheet) and 1px lilac borders, not from shadow. Two shadows exist, both for things that float above the page.

### Shadow Vocabulary
- **Toast lift** (`box-shadow: 0 12px 32px -12px rgb(29 26 51 / 0.45)`): the fixed connection notice at the bottom of the viewport.
- **Sheet on ink** (`box-shadow: 0 24px 48px -24px rgb(0 0 0 / 0.6)`): the illustrative document on the sign-in ink panel.

### Named Rules
**The Float, Don't Push Rule.** Anything that appears because of live state (connection notices, sending status) either floats above the layout or occupies a fixed-size slot. It never shifts the document.

## Shapes

Corner radius encodes what a thing is. The writing sheet, images and inline code are nearly square (4px); controls, inputs, file tiles and rail rows are gently rounded (6px); panels and toasts 8px; people and status are pills of 12px (presence chips, role chip, View only chip, the receipt, the avatar). Fully round only for status dots. Caret name tags are flags: 6px corners with the bottom-left square, pointing at the caret.

Presence chips overlap by 4px with a 2px ink border, like a chat's member strip; you are last.

## Components

### Buttons
Standard controls rebuilt in the palette; firm and compact.
- **Shape:** 6px radius, 36px tall, 16px side padding, 600 weight 14px (small: 32px, 12px padding, 13px).
- **Primary:** You Violet with white text; hover Deep Violet. One per view.
- **Secondary:** white with a line border and ink text; hover line-strong border on lilac ground.
- **Danger:** white with a 30% danger border and danger text, hover danger-soft; **Danger solid** for the confirming step only.
- **Disabled:** 50% opacity, not-allowed cursor.
- **Focus:** global 2px violet outline, 2px offset (violet-on-ink inside the shell).

### Chips
- **Role chip:** 24px pill, violet-on-ink outline at 70% and text, on the top bar.
- **View only:** 24px pill, lilac ground with text-2.
- Chips are for people and status only.

### Cards / Containers
- **Panel:** 8px radius, white, 1px line border, no shadow. Lists inside divide with line rules; rows hover to Wash; row actions reveal on hover/focus at `sm` and up.
- **Internal Padding:** 16 to 20px for rows, 24px for message panels.

### Inputs / Fields
- **Style:** 36px, white, 1px line border, 6px radius, text-3 placeholder, violet caret.
- **Focus:** border turns violet plus a 2px violet ring at 30%.
- **Label:** stacked above, 13px 500 text-2, 6px gap. Errors are 14px 500 danger text.

### Navigation
- **Rail links:** 32px rows, 8px padding, 6px radius, on-ink-2 text; hover ink-2 fill and on-ink text; the current page is a violet fill with white text. Recently edited files use ink-3 fill when current and show a tabular time at the right.
- **Top bar:** parent link in on-ink-2, a `/` in ink-3, page name as the bar title.

### Delivery Receipt (signature)
A 32px ink-2 pill, fixed at 18.5rem wide (a 32px square on phones, text kept for screen readers), polite live region. Editors see one on-ink-2 check while a change is slow to sync (after 600ms), then two Delivered Teal checks with "Delivered · Maya is here" and up to four chat-colour dots for who is present. Offline reads "Not connected · kept on this device". Viewers get a single dot and "Live · …". The second check draws in over 420ms on `cubic-bezier(0.16, 1, 0.3, 1)`, and not at all under reduced motion.

### Presence and Carets
Presence chips are 32px 12px-radius squares of initials in the teammate's chat colour (ink text), you in violet (white text), "+N" in ink-3. In documents and code a teammate's caret is a 2px line in their chat colour with a 12px 650 ink name flag; selections tint at 20%. Name flags fade out (300ms ease-out) when the carets go quiet and return on hover in code.

### Document Sheet and Code Surface
The document is a white sheet, 4px radius, line border, 760px max, prose at 1rem/1.75; code blocks inside are ink with on-ink text at 6px radius. The code surface is full-bleed white with a Wash gutter, line numbers in a light lilac, the active line on a faint violet tint, a 2px violet cursor and a violet selection.

### File Panel
The right-hand column on a file page: 320px wide from `lg` up, white with a left line border, its inside sticky to the top of the screen while the file scrolls. Below `lg` it is a full-height sheet (max 22rem) over the page, closed with an X, floating on the Toast lift shadow.
- **Tabs:** Comments and Versions, 40px tall, 13px 600 text-3; the selected tab turns text colour with a 2px violet underline, on a line rule.
- **Count badge:** on Comments, the number of open threads, shown only above zero. A neutral pill (ground fill, text-2, 11px 600, tabular), not violet: a count is not you.

### Comment Threads
Comments read as a chat in the panel, and the quoted passage is tied to its place in the file.
- **Thread card:** white, 8px radius, 1px line border, 10px padding, 10px between cards. The active thread takes a line-strong border plus a 1px line-strong ring, never a shadow.
- **Quote rule:** the thread opens with its passage in curly quotes, 12px text-2, clamped to three lines, behind a 3px left rule in the author's colour. Code quotes are 11.5px Geist Mono. Clicking it selects the thread.
- **Message bubbles:** 13px ink text in a 12px-radius bubble, at most 85% wide. Your messages are right-aligned on Violet Wash, labelled "You". A teammate's are left-aligned on their chat colour at 20% alpha, labelled with their name in bold. Above each bubble: name, `·`, tabular relative time, "(edited)" if changed, then a `⋯` menu (Edit message for yours, Delete message for yours or the owner's).
- **Former member:** an author who has left (or was removed) has no chat colour. Their bubble is lilac ground, their quote rule and a leading 8px dot are on-ink-2 grey, and their name stays.
- **Deleted tag:** when a thread's text is gone from the file, its quote gains a "text was deleted" pill (warn-soft, warn-text, 11px 600).
- **Actions:** a reply box with Reply and Resolve (small secondary buttons) closes each open card; resolved threads fold under a "▸ N resolved" toggle and show Reopen instead. Deleting a thread asks "Delete this thread and its replies?" in a ground-filled strip with a solid danger button. Enter sends, Shift+Enter breaks the line.
- **New comment:** a card with a line-strong border and ring, quoting the selection with a violet rule, a two-row field and Cancel / Comment.
- **Comment button:** floats by a text selection: 32px (44px on touch), ink with white 13px 600 text and a bubble icon, on the Toast lift shadow.
- **In the file:** a commented passage is tinted with its author's colour at 20% and underlined 2px in that colour; the active thread's tint rises to 40%. Highlights are decorations only: not synced, not versioned.
- **Empty and loading:** "No comments yet. Select text and press Comment to start one." and "Loading comments…" in 13px.

### Versions
The Versions tab keeps the file's history in cards.
- **Save form** (editors only): the "Name this version" field and a primary Save version button, both 36px. Save waits until the file has loaded.
- **Version card:** white, 8px radius, line border, 10px padding, 8px between cards. Name in 13px 700; under it an 8px dot in the author's colour, the author ("You" for yours), `·` and a relative time in 12px text-3. Former members keep their name behind a grey dot.
- **Current text:** always the first card, tagged "live" in plain meta text, with no buttons.
- **Tags:** "automatic" (the safety copy a restore saves) and "comparing" are neutral pills (ground, text-2, 11px 600). A card on screen in the comparison also takes the line-strong border and ring, like an active thread. Never violet: a selected version is not you.
- **Actions:** Compare for everyone, Restore for editors, small secondary buttons. Restore asks "Restore this version? The current text is saved first." in a ground-filled strip with Restore (primary) and Cancel (focused). It is not a danger button, because nothing is lost. It is off while disconnected.
- **Messages:** errors and "Restored “name”." stick to the top of the tab, so they stay in view above a long list.

### Comparison
Two versions, older to newer, in the editor's place. The editor is hidden, not closed, and "Back to editing" returns to it.
- **Bar:** the 48px sticky toolbar slot: the older version's name, an arrow, a "Compare with" select (Current text, then every newer version), "+N" and "−N" in their sign colours, and Back to editing on the right. It wraps on phones.
- **Lines:** a white sheet, 4px radius, 1100px max. 13px text at 1.6 for every kind of file, in Figtree for documents and Geist Mono for code, so any two comparisons read at the same scale. From `sm` up, two columns of line numbers (12px text-3, tabular).
- **Change:** a full-width line tint, a − or + sign, and the changed words on the darker tint at 3px radius. The sign and hidden "Removed:" / "Added:" words mean colour is never the only signal.
- **Folds:** more than three unchanged lines fold into "⋯ N unchanged lines (show)", a full-width ground strip that opens and closes.
- **Same text:** one line says so, and for documents adds that formatting isn't compared.

## Do's and Don'ts

### Do:
- **Do** keep violet for the current user only: their actions, their chip, their focus, their caret.
- **Do** give every teammate a chat colour by join order and set ink text on it.
- **Do** keep live status in fixed-size slots or floating layers so nothing reflows (the receipt is 18.5rem; the connection toast floats at the bottom).
- **Do** use 12px pills for people and status, 6px for controls, 4px for the writing sheet.
- **Do** set counts, roles and times in 13px text-3 tabular figures, right-aligned.
- **Do** honour reduced motion: the receipt draw and the connecting pulse both stop.
- **Do** use red and green only for the version comparison's removed and added lines, through the diff tokens.
- **Do** compare every pair of versions at one fixed text size and line height, so two comparisons can be read side by side.

### Don't:
- **Don't** colour a teammate violet, or put white text on a chat colour.
- **Don't** add red or green to the code highlight palette.
- **Don't** use a grey sidebar with a single blue accent; the shell is ink and the accent is you.
- **Don't** add shadows to panels, rows or the sheet at rest; depth is tonal.
- **Don't** use Geist Mono outside code.
- **Don't** add motion beyond the receipt's check and the connecting pulse without a state change to justify it.
