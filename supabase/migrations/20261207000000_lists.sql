-- Lists of spots (design p.74–80) and bookmarks, "Want to try" (p.75, p.104).

create table public.lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  description text check (char_length(description) <= 200),
  visibility public.sip_visibility not null default 'public',
  ranked boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.list_spots (
  list_id uuid not null references public.lists (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  position int not null default 0,
  created_at timestamptz not null default now(),
  primary key (list_id, place_id)
);

create table public.bookmarks (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, place_id)
);

alter table public.lists enable row level security;
alter table public.list_spots enable row level security;
alter table public.bookmarks enable row level security;

-- Same visibility rule as sips: yours, public, or mutuals when you follow each other.
create policy "See lists you're allowed to" on public.lists
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or visibility = 'public'
    or (
      visibility = 'mutuals'
      and exists (select 1 from public.follows f
                  where f.follower_id = (select auth.uid()) and f.followee_id = lists.user_id)
      and exists (select 1 from public.follows f
                  where f.follower_id = lists.user_id and f.followee_id = (select auth.uid()))
    )
  );
create policy "Make your own lists" on public.lists
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Edit your own lists" on public.lists
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Delete your own lists" on public.lists
  for delete to authenticated using (user_id = (select auth.uid()));

-- A list's spots are visible when the list is (the lists policy applies inside the subquery).
create policy "See spots on lists you can see" on public.list_spots
  for select to authenticated
  using (exists (select 1 from public.lists l where l.id = list_spots.list_id));
create policy "Change spots on your own lists" on public.list_spots
  for all to authenticated
  using (exists (select 1 from public.lists l where l.id = list_spots.list_id and l.user_id = (select auth.uid())))
  with check (exists (select 1 from public.lists l where l.id = list_spots.list_id and l.user_id = (select auth.uid())));

-- Bookmarks are private.
create policy "Your own bookmarks" on public.bookmarks
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create index lists_user_id_idx on public.lists (user_id);
create index list_spots_place_id_idx on public.list_spots (place_id);
create index bookmarks_place_id_idx on public.bookmarks (place_id);

grant select, insert, update, delete on public.lists to authenticated;
grant select, insert, update, delete on public.list_spots to authenticated;
grant select, insert, delete on public.bookmarks to authenticated;
