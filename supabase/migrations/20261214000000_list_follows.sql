-- Follow list (design p.77): keep someone else's list on your Lists page and count its followers.
create table public.list_follows (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  list_id uuid not null references public.lists (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, list_id)
);
create index list_follows_list_idx on public.list_follows (list_id);

alter table public.list_follows enable row level security;

-- Follows are visible (for counts) whenever the list is: the lists policy applies inside the subquery.
create policy "See follows of lists you can see" on public.list_follows
  for select to authenticated
  using (exists (select 1 from public.lists l where l.id = list_follows.list_id));
-- You can follow lists you can see, but not your own.
create policy "Follow lists" on public.list_follows
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.lists l where l.id = list_follows.list_id and l.user_id <> (select auth.uid()))
  );
create policy "Unfollow lists" on public.list_follows
  for delete to authenticated using (user_id = (select auth.uid()));

grant select, insert, delete on public.list_follows to authenticated;
