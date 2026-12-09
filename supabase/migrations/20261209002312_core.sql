-- Groupy core schema: people, workspaces, roles, invites and files.
-- Every table has Row-Level Security: the database itself refuses anything the rules don't allow,
-- so even a hand-crafted request from a browser can't read another workspace.

-- ───────────────────────── Tables ─────────────────────────

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  avatar_url text
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.memberships (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'editor', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
-- Exactly one owner per workspace (the trigger below creates it).
create unique index one_owner_per_workspace on public.memberships (workspace_id) where role = 'owner';
create index memberships_user on public.memberships (user_id);

create table public.invites (
  -- 24 random bytes = 48 hex characters: impossible to guess.
  token text primary key default encode(extensions.gen_random_bytes(24), 'hex'),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  role text not null check (role in ('editor', 'viewer')),
  created_by uuid default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  revoked_at timestamptz
);

create table public.files (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  kind text not null check (kind in ('doc', 'code')),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  language text,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index files_workspace on public.files (workspace_id);

-- The live text of each file, as a Yjs document encoded in base64. Only the sync server touches it.
create table public.file_content (
  file_id uuid primary key references public.files (id) on delete cascade,
  yjs_state text not null,
  updated_at timestamptz not null default now()
);

-- ───────────────────────── Helper functions ─────────────────────────

-- The signed-in user's role in a workspace, or null if they aren't a member.
-- "security definer" lets the rules below look up memberships without tripping over their own rules.
create function public.role_in(ws uuid) returns text
language sql stable security definer set search_path = ''
as $$
  select role from public.memberships where workspace_id = ws and user_id = auth.uid()
$$;

-- True when the signed-in user shares at least one workspace with `other`.
create function public.shares_workspace(other uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.memberships mine
    join public.memberships theirs on theirs.workspace_id = mine.workspace_id
    where mine.user_id = auth.uid() and theirs.user_id = other
  )
$$;

-- ───────────────────────── Triggers ─────────────────────────

-- Every new account gets a profile, named from the Google/GitHub account (or the email's first part).
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Whoever creates a workspace becomes its owner.
create function public.add_owner_membership() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.memberships (workspace_id, user_id, role) values (new.id, new.created_by, 'owner');
  return new;
end;
$$;
create trigger on_workspace_created after insert on public.workspaces
  for each row execute function public.add_owner_membership();

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger files_touch before update on public.files
  for each row execute function public.touch_updated_at();

-- ───────────────────────── Joining by invite ─────────────────────────

-- Runs with elevated rights because the person joining isn't a member yet.
-- If they're already a member, nothing changes (an invite never demotes anyone).
create function public.accept_invite(p_token text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  inv public.invites;
begin
  if auth.uid() is null then
    raise exception 'Sign in to accept an invite';
  end if;
  select * into inv from public.invites where token = p_token;
  if not found then
    raise exception 'Invite not found';
  end if;
  if inv.revoked_at is not null then
    raise exception 'Invite was revoked';
  end if;
  if inv.expires_at <= now() then
    raise exception 'Invite has expired';
  end if;
  insert into public.memberships (workspace_id, user_id, role)
  values (inv.workspace_id, auth.uid(), inv.role)
  on conflict (workspace_id, user_id) do nothing;
  return inv.workspace_id;
end;
$$;
revoke execute on function public.accept_invite(text) from public, anon;
grant execute on function public.accept_invite(text) to authenticated;

-- ───────────────────────── Column permissions ─────────────────────────
-- Only these columns can ever be changed from the website; ids, owners and timestamps can't be rewritten.

revoke all on public.profiles, public.workspaces, public.memberships, public.invites, public.files, public.file_content from anon, authenticated;
grant select on public.profiles, public.workspaces, public.memberships, public.invites, public.files to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant insert (name, created_by) on public.workspaces to authenticated;
grant update (name) on public.workspaces to authenticated;
grant delete on public.workspaces to authenticated;
grant update (role) on public.memberships to authenticated;
grant delete on public.memberships to authenticated;
grant insert (workspace_id, role, created_by) on public.invites to authenticated;
grant update (revoked_at) on public.invites to authenticated;
grant insert (workspace_id, kind, name, language, created_by) on public.files to authenticated;
grant update (name, language) on public.files to authenticated;
grant delete on public.files to authenticated;
-- file_content: no grants at all. Only the service role (the sync server) can use it.

-- ───────────────────────── Row-Level Security ─────────────────────────

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.memberships enable row level security;
alter table public.invites enable row level security;
alter table public.files enable row level security;
alter table public.file_content enable row level security;

-- Profiles: yourself, and people you share a workspace with.
create policy "see own and co-members' profiles" on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_workspace(id));
create policy "edit own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Workspaces. (created_by lets the creator read the row back in the same request that creates it.)
create policy "members see their workspaces" on public.workspaces for select to authenticated
  using (created_by = auth.uid() or public.role_in(id) is not null);
create policy "anyone signed in creates a workspace they own" on public.workspaces for insert to authenticated
  with check (created_by = auth.uid());
create policy "owner renames" on public.workspaces for update to authenticated
  using (public.role_in(id) = 'owner') with check (public.role_in(id) = 'owner');
create policy "owner deletes" on public.workspaces for delete to authenticated
  using (public.role_in(id) = 'owner');

-- Memberships. No insert rule: people join only through accept_invite (or by creating a workspace).
create policy "members see the member list" on public.memberships for select to authenticated
  using (public.role_in(workspace_id) is not null);
create policy "owner changes others' roles, never to owner" on public.memberships for update to authenticated
  using (public.role_in(workspace_id) = 'owner' and role <> 'owner')
  with check (role in ('editor', 'viewer'));
create policy "members leave; owner removes others" on public.memberships for delete to authenticated
  using (role <> 'owner' and (user_id = auth.uid() or public.role_in(workspace_id) = 'owner'));

-- Invites: owner only (tokens are secrets).
create policy "owner sees invites" on public.invites for select to authenticated
  using (public.role_in(workspace_id) = 'owner');
create policy "owner creates invites" on public.invites for insert to authenticated
  with check (public.role_in(workspace_id) = 'owner' and created_by = auth.uid());
create policy "owner revokes invites" on public.invites for update to authenticated
  using (public.role_in(workspace_id) = 'owner') with check (public.role_in(workspace_id) = 'owner');

-- Files: every member reads; owners and editors create, rename and delete.
create policy "members see files" on public.files for select to authenticated
  using (public.role_in(workspace_id) is not null);
create policy "editors create files" on public.files for insert to authenticated
  with check (public.role_in(workspace_id) in ('owner', 'editor') and created_by = auth.uid());
create policy "editors rename files" on public.files for update to authenticated
  using (public.role_in(workspace_id) in ('owner', 'editor'))
  with check (public.role_in(workspace_id) in ('owner', 'editor'));
create policy "editors delete files" on public.files for delete to authenticated
  using (public.role_in(workspace_id) in ('owner', 'editor'));

-- file_content: RLS on and no policies, so only the service role gets through.
