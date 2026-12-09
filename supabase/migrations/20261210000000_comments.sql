-- Comments: threads anchored to a passage of a file, with flat replies.
-- A "root" comment (thread_id is null) marks a passage; replies (thread_id set) hang under a root.
-- As with the other tables, the database enforces every rule itself.

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  file_id uuid not null references public.files (id) on delete cascade,
  -- null for a root comment; otherwise the root it replies to. Deleting a root deletes its replies.
  thread_id uuid references public.comments (id) on delete cascade,
  -- Filled in by the trigger below, never trusted from the browser. Set null if the account is deleted.
  author_id uuid references auth.users (id) on delete set null,
  author_name text not null,
  body text not null,
  -- The marked passage as base64 Yjs relative positions (roots only), plus a text copy of it for display.
  anchor_start text,
  anchor_end text,
  quoted_text text,
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  edited_at timestamptz,

  -- Rule: 1 to 2,000 characters and not just blanks (same blank list as is_clean_name: tabs, newlines, Unicode spaces).
  constraint comments_body_check check (char_length(body) between 1 and 2000 and btrim(body, E' \t\n\r\f\u000b                 　﻿') <> ''),
  constraint comments_quote_check check (char_length(quoted_text) <= 500),
  constraint comments_anchor_size_check check (char_length(anchor_start) <= 1000 and char_length(anchor_end) <= 1000),
  -- Rule: a reply has no anchor of its own; a root must have all three anchor fields.
  constraint comments_anchor_check check (
    (thread_id is null and anchor_start is not null and anchor_end is not null and char_length(quoted_text) >= 1)
    or (thread_id is not null and anchor_start is null and anchor_end is null and quoted_text is null)
  )
);
create index comments_file on public.comments (file_id);
create index comments_thread on public.comments (thread_id);

-- ───────────────────────── Triggers ─────────────────────────

-- Stamps the real author (from the login) and their display name, and validates replies.
create function public.comments_before_insert() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  root public.comments;
begin
  if auth.uid() is null then
    raise exception 'Sign in to comment';
  end if;
  new.author_id := auth.uid();
  select display_name into new.author_name from public.profiles where id = new.author_id;
  if new.thread_id is not null then
    select * into root from public.comments where id = new.thread_id;
    -- The root must exist, be a root itself (no replies to replies), and belong to the same file.
    if not found or root.thread_id is not null or root.file_id <> new.file_id then
      raise exception 'Invalid thread';
    end if;
  end if;
  return new;
end;
$$;
create trigger comments_insert before insert on public.comments
  for each row execute function public.comments_before_insert();

-- Marks a message as edited whenever its text changes.
create function public.comments_before_update() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.body is distinct from old.body then
    new.edited_at := now();
  end if;
  return new;
end;
$$;
create trigger comments_update before update on public.comments
  for each row execute function public.comments_before_update();

-- ───────────────────────── Column permissions ─────────────────────────
-- From the website only the text can be edited: anchors, resolved and authorship never change by plain update.
-- author_id / author_name may be sent on insert, but the trigger overwrites them.

revoke all on public.comments from anon, authenticated;
grant select, delete on public.comments to authenticated;
grant insert (file_id, thread_id, author_id, author_name, body, anchor_start, anchor_end, quoted_text) on public.comments to authenticated;
grant update (body) on public.comments to authenticated;

-- ───────────────────────── Row-Level Security ─────────────────────────

alter table public.comments enable row level security;

-- Every member (viewers too) reads and posts; non-members get nothing.
create policy "members see comments" on public.comments for select to authenticated
  using (public.role_in((select workspace_id from public.files where id = file_id)) is not null);
create policy "members post comments" on public.comments for insert to authenticated
  with check (
    public.role_in((select workspace_id from public.files where id = file_id)) is not null
    and author_id = auth.uid()
  );
-- You can edit only your own messages.
create policy "authors edit their comments" on public.comments for update to authenticated
  using (public.role_in((select workspace_id from public.files where id = file_id)) is not null and author_id = auth.uid())
  with check (public.role_in((select workspace_id from public.files where id = file_id)) is not null and author_id = auth.uid());
-- You can delete your own messages; the workspace owner can delete anyone's.
create policy "authors and owner delete comments" on public.comments for delete to authenticated
  using (
    public.role_in((select workspace_id from public.files where id = file_id)) is not null
    and (author_id = auth.uid() or public.role_in((select workspace_id from public.files where id = file_id)) = 'owner')
  );

-- ───────────────────────── Resolving ─────────────────────────

-- Any member may resolve or reopen a thread, but `resolved` can't be updated directly (see column permissions),
-- so this function does it, after checking membership. A missing thread (just deleted) is a silent no-op.
create function public.set_thread_resolved(p_thread uuid, p_resolved boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  ws uuid;
begin
  select f.workspace_id into ws
  from public.comments c join public.files f on f.id = c.file_id
  where c.id = p_thread and c.thread_id is null;
  if not found then
    return;
  end if;
  if public.role_in(ws) is null then
    raise exception 'Not allowed';
  end if;
  update public.comments set resolved = p_resolved where id = p_thread;
end;
$$;
revoke execute on function public.set_thread_resolved(uuid, boolean) from public, anon;
grant execute on function public.set_thread_resolved(uuid, boolean) to authenticated;
