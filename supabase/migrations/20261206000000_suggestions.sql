-- New spots and fixes people suggest. Reviewed by hand in the Supabase dashboard (Table editor > suggestions).
create table public.suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('spot', 'edit')),
  -- spot: a new place
  name text check (char_length(name) between 1 and 80),
  address text check (char_length(address) <= 200),
  spot_type text check (spot_type in ('cafe', 'popup', 'kiosk', 'roastery')),
  no_fixed_location boolean not null default false,
  instagram text check (instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  -- edit: a fix to an existing place
  place_id uuid references public.places (id) on delete cascade,
  reason text check (reason in ('closed', 'location', 'hours', 'menu', 'other')),
  notes text check (char_length(notes) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  check (
    (kind = 'spot' and name is not null and spot_type is not null
      and (address is not null or (no_fixed_location and instagram is not null)))
    or (kind = 'edit' and place_id is not null and reason is not null)
  )
);

alter table public.suggestions enable row level security;

create policy "Send your own suggestions" on public.suggestions
  for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending');

create policy "See your own suggestions" on public.suggestions
  for select to authenticated
  using (user_id = (select auth.uid()));

create index suggestions_user_id_idx on public.suggestions (user_id);
create index suggestions_place_id_idx on public.suggestions (place_id);

grant select, insert on public.suggestions to authenticated;
