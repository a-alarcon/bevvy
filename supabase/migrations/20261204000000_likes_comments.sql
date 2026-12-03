-- Likes and comments on sips (design PDF p. 15-16).
-- Both follow the sip's own visibility: the policies' "exists (select ... sips)" runs under the
-- sips RLS policy, so you can only see, like or comment on sips you are allowed to see.
begin;

create table public.likes (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  sip_id uuid not null references public.sips on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, sip_id)
);
create index likes_sip_idx on public.likes (sip_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  sip_id uuid not null references public.sips on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  parent_id uuid references public.comments on delete cascade, -- a reply; one level deep
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index comments_sip_idx on public.comments (sip_id, created_at);

alter table public.likes enable row level security;
alter table public.comments enable row level security;

grant select, insert, delete on public.likes to authenticated;
grant select, insert, delete on public.comments to authenticated;

create policy "likes: read on visible sips" on public.likes
  for select to authenticated using (exists (select 1 from public.sips s where s.id = sip_id));
create policy "likes: like visible sips as yourself" on public.likes
  for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.sips s where s.id = sip_id));
create policy "likes: unlike your own" on public.likes
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "comments: read on visible sips" on public.comments
  for select to authenticated using (exists (select 1 from public.sips s where s.id = sip_id));
create policy "comments: comment on visible sips as yourself" on public.comments
  for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.sips s where s.id = sip_id));
-- You can delete your own comments, and any comment on your own sip.
create policy "comments: delete own or on own sip" on public.comments
  for delete to authenticated using (
    user_id = (select auth.uid())
    or exists (select 1 from public.sips s where s.id = sip_id and s.user_id = (select auth.uid()))
  );

commit;
