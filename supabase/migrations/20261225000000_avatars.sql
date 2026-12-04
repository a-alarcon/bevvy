-- Profile photos (design p.5, p.84). profiles.avatar_url holds a path in the public "avatars" bucket,
-- always inside your own folder: <your id>/<random>.jpg. The app shrinks photos to 512px first.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg']);

create policy "avatars: upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: delete own files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Only your own photo's path, never a link to somewhere else or to someone else's file.
alter table public.profiles add constraint profiles_avatar_url_check
  check (avatar_url is null or avatar_url ~ ('^' || id::text || '/[0-9a-z-]+\.jpg$'));
