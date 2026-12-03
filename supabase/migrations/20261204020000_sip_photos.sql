-- Sip photos (design PDF p. 15, 32-33, 96). Files live in the "sip-photos" Storage bucket under
-- <user id>/<sip id>/<random>.jpg; this table says which photos belong to which sip.
--
-- shortcut: the bucket is public-read so the app can show photos without signing every URL.
-- Paths are random and only handed out through RLS-checked rows, but anyone holding a URL can open it,
-- including photos on "Only me" sips. Switch to a private bucket + signed URLs if that matters.
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sip-photos', 'sip-photos', true, 2097152, array['image/jpeg']); -- 2 MB; the app shrinks photos first

-- Upload and delete only inside your own folder.
create policy "sip-photos: upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'sip-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "sip-photos: delete own files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'sip-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create table public.sip_photos (
  id uuid primary key default gen_random_uuid(),
  sip_id uuid not null references public.sips on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  path text not null unique check (path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-z-]+\.jpg$'),
  created_at timestamptz not null default now()
);
create index sip_photos_sip_idx on public.sip_photos (sip_id, created_at);

alter table public.sip_photos enable row level security;
grant select, insert, delete on public.sip_photos to authenticated;

create policy "sip_photos: read on visible sips" on public.sip_photos
  for select to authenticated using (exists (select 1 from public.sips s where s.id = sip_id));
create policy "sip_photos: add to own sips" on public.sip_photos
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.sips s where s.id = sip_id and s.user_id = (select auth.uid()))
    and path like (select auth.uid())::text || '/%'
  );
create policy "sip_photos: delete own" on public.sip_photos
  for delete to authenticated using (user_id = (select auth.uid()));

commit;
