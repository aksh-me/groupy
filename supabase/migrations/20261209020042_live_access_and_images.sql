-- 1) Live access changes. The sync server subscribes to these tables, so removing a member,
--    changing a role or deleting a file takes effect on open editors right away.
--    (Browsers can subscribe too, but Row-Level Security still limits them to their own workspaces.)
alter publication supabase_realtime add table public.memberships, public.files;

-- 2) Images inside documents: a private bucket, one folder per workspace ("<workspace_id>/<uuid>.png").

-- The signed-in user's role in the workspace named by the first folder of a storage path, or null.
-- Returns null (instead of failing) for paths that don't start with a workspace id.
create function public.role_for_path(path text) returns text
language sql stable security definer set search_path = ''
as $$
  select case
    when split_part(path, '/', 1) ~ '^[0-9a-fA-F-]{36}$' then public.role_in(split_part(path, '/', 1)::uuid)
  end
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('images', 'images', false, 5242880, array['image/png', 'image/jpeg', 'image/gif', 'image/webp']);

create policy "members read their workspace's images" on storage.objects for select to authenticated
  using (bucket_id = 'images' and public.role_for_path(name) is not null);

create policy "editors upload images to their workspace" on storage.objects for insert to authenticated
  with check (bucket_id = 'images' and public.role_for_path(name) in ('owner', 'editor'));

-- No update or delete rules: images are never changed or removed, so restoring an old version still shows them.
