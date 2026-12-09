-- Names: 1–100 characters, not blank, and already trimmed (the app trims before saving).
-- btrim's list covers spaces, tabs, newlines and the Unicode blanks JavaScript's trim() removes,
-- so a name that is only blanks, or has blanks around it, never equals its trimmed self.
create function public.is_clean_name(name text) returns boolean
language sql immutable set search_path = ''
as $$
  select char_length(name) between 1 and 100
     and name = btrim(name, E' \t\n\r\f\u000b                 　﻿')
$$;

alter table public.workspaces
  drop constraint if exists workspaces_name_check,
  add constraint workspaces_name_check check (public.is_clean_name(name));

alter table public.files
  drop constraint if exists files_name_check,
  add constraint files_name_check check (public.is_clean_name(name)),
  -- Only languages the app knows (packages/shared/src/languages.ts); null for documents.
  add constraint files_language_check check (
    language is null
    or language in ('python', 'javascript', 'typescript', 'java', 'c', 'cpp', 'html', 'css', 'sql', 'markdown', 'plain')
  );
