-- Favorite spots (design PDF p. 42, 59, 87). Shown on profiles, so any signed-in user can read them.
begin;

create table public.favorites (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  place_id uuid not null references public.places on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, place_id)
);
create index favorites_place_idx on public.favorites (place_id);

alter table public.favorites enable row level security;
grant select, insert, delete on public.favorites to authenticated;

create policy "favorites: signed-in users read" on public.favorites
  for select to authenticated using (true);
create policy "favorites: add your own" on public.favorites
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "favorites: remove your own" on public.favorites
  for delete to authenticated using (user_id = (select auth.uid()));

commit;
