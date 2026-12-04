-- Hearts on comments (design p.16). Same rules as sip likes: the "exists (select ... comments)" runs under the
-- comments RLS policy, so you can only see and like comments on sips you can see.
create table public.comment_likes (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  comment_id uuid not null references public.comments on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, comment_id)
);
create index comment_likes_comment_idx on public.comment_likes (comment_id);

alter table public.comment_likes enable row level security;
grant select, insert, delete on public.comment_likes to authenticated;

create policy "comment_likes: read on visible comments" on public.comment_likes
  for select to authenticated
  using (exists (select 1 from public.comments c where c.id = comment_id) and not public.blocked_with(user_id));
create policy "comment_likes: like visible comments as yourself" on public.comment_likes
  for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.comments c where c.id = comment_id));
create policy "comment_likes: unlike your own" on public.comment_likes
  for delete to authenticated using (user_id = (select auth.uid()));
