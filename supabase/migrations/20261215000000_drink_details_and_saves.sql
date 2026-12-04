-- "Most ordered" on drink pages (design p.107): how each sip was ordered. All optional.
alter table public.sips
  add column served text check (served in ('iced', 'hot')),
  add column milk text check (milk in ('regular', 'oat', 'almond', 'soy', 'coconut', 'none')),
  add column sweetness smallint check (sweetness in (0, 25, 50, 75, 100));

-- Saved drinks (the bookmark on a drink page). Private, like spot bookmarks.
create table public.drink_bookmarks (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  drink_name text not null check (char_length(drink_name) between 1 and 80),
  drink_type public.drink_type,
  created_at timestamptz not null default now(),
  primary key (user_id, drink_name)
);

alter table public.drink_bookmarks enable row level security;
create policy "Your own saved drinks" on public.drink_bookmarks
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
grant select, insert, delete on public.drink_bookmarks to authenticated;
