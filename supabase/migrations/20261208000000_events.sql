-- Pop-ups, markets and events (design p.105–116). You add events in the Supabase dashboard for now;
-- people can only mark themselves Interested or Going.

create table public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  kind text not null default 'event' check (kind in ('popup', 'event', 'market')),
  venue_id uuid references public.places (id) on delete set null, -- where it happens, if it's a place on Bevvy
  address text check (char_length(address) <= 200),                 -- otherwise, or in addition
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  about text check (char_length(about) <= 2000),
  free boolean not null default false,
  drink_type public.drink_type,
  created_at timestamptz not null default now(),
  check (ends_at >= starts_at)
);
create index events_starts_idx on public.events (starts_at);

-- Cafes and pop-up vendors taking part; host = the organizer.
create table public.event_vendors (
  event_id uuid not null references public.events (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  host boolean not null default false,
  note text check (char_length(note) <= 80), -- e.g. "Ube brunch set"
  primary key (event_id, place_id)
);
create index event_vendors_place_idx on public.event_vendors (place_id);

create table public.event_attendees (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  status text not null check (status in ('interested', 'going')),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index event_attendees_user_idx on public.event_attendees (user_id);

alter table public.events enable row level security;
alter table public.event_vendors enable row level security;
alter table public.event_attendees enable row level security;

create policy "Anyone signed in sees events" on public.events for select to authenticated using (true);
create policy "Anyone signed in sees who's taking part" on public.event_vendors for select to authenticated using (true);
-- Who's going is shown on the event page (p.116), like follower lists.
create policy "Anyone signed in sees who's going" on public.event_attendees for select to authenticated using (true);
create policy "Mark yourself" on public.event_attendees
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Change your own mark" on public.event_attendees
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Remove your own mark" on public.event_attendees
  for delete to authenticated using (user_id = (select auth.uid()));

grant select on public.events, public.event_vendors to authenticated;
grant select, insert, update, delete on public.event_attendees to authenticated;
