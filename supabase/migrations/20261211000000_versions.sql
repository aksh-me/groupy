-- Versions: named snapshots of a file. Once saved, a version never changes and lives as long as its file.
-- As with the other tables, the database enforces every rule itself.

create table public.versions (
  id uuid primary key default gen_random_uuid(),
  file_id uuid not null references public.files (id) on delete cascade,
  name text not null,
  -- Filled in by the trigger below, never trusted from the browser. Set null if the account is deleted.
  created_by uuid references auth.users (id) on delete set null,
  author_name text not null,
  created_at timestamptz not null default now(),
  -- True for the safety copy a restore saves first.
  is_automatic boolean not null default false,
  -- A document's structure, used to restore it. Null for code, where plain_text is the whole file.
  content jsonb,
  -- The text used for comparing.
  plain_text text not null,

  -- Rule: 1 to 120 characters with no blanks around them (same blank list as is_clean_name).
  -- People type up to 100; automatic names wrap another name, so they need a little more.
  constraint versions_name_check check (char_length(name) between 1 and 120 and name = btrim(name, E' \t\n\r\f\u000b                 　﻿')),
  -- Rule: at most 1 MB of text and 2 MB of document structure.
  constraint versions_size_check check (
    octet_length(plain_text) <= 1048576 and (content is null or octet_length(content::text) <= 2097152)
  )
);
create index versions_file on public.versions (file_id, created_at desc);

-- ───────────────────────── Trigger ─────────────────────────

-- Stamps the real author (from the login) and their display name, and checks the content fits the kind of file.
create function public.versions_before_insert() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  file_kind text;
begin
  if auth.uid() is null then
    raise exception 'Sign in to save a version';
  end if;
  new.created_by := auth.uid();
  select display_name into new.author_name from public.profiles where id = new.created_by;
  select kind into file_kind from public.files where id = new.file_id;
  if (file_kind = 'doc') <> (new.content is not null) then
    raise exception 'Invalid version';
  end if;
  return new;
end;
$$;
create trigger versions_insert before insert on public.versions
  for each row execute function public.versions_before_insert();

-- ───────────────────────── Permissions ─────────────────────────
-- No update or delete for anyone: history can't be rewritten from the website.
-- created_by / author_name may be sent on insert, but the trigger overwrites them.

revoke all on public.versions from anon, authenticated;
grant select on public.versions to authenticated;
grant insert (file_id, name, created_by, author_name, is_automatic, content, plain_text) on public.versions to authenticated;

alter table public.versions enable row level security;

-- Every member (viewers too) reads; only editors and the owner save.
create policy "members see versions" on public.versions for select to authenticated
  using (public.role_in((select workspace_id from public.files where id = file_id)) is not null);
create policy "editors save versions" on public.versions for insert to authenticated
  with check (
    public.role_in((select workspace_id from public.files where id = file_id)) in ('owner', 'editor')
    and created_by = auth.uid()
  );
