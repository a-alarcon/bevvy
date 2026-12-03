-- Bevvy initial schema. Run once in Supabase Dashboard > SQL Editor.
-- Not here yet (later steps): photos, events, likes, comments, blocks, reports.
begin;

create type public.place_kind as enum ('venue', 'vendor');
create type public.drink_type as enum ('matcha', 'ube', 'hojicha', 'coffee', 'milk_tea', 'fruit_tea', 'tea');
create type public.sip_visibility as enum ('public', 'mutuals', 'private');
create type public.order_method as enum ('dine_in', 'takeout', 'delivery');

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text check (char_length(display_name) <= 50),
  avatar_url text,
  created_at timestamptz not null default now()
);

-- One row per physical location (each Google place is its own branch) or per IG-only vendor.
create table public.places (
  id uuid primary key default gen_random_uuid(),
  kind public.place_kind not null,
  name text not null check (char_length(name) between 1 and 100),
  google_place_id text unique,
  ig_handle text unique check (ig_handle ~ '^[a-z0-9._]{1,30}$'),
  created_by uuid default auth.uid() references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  check (
    (kind = 'venue' and google_place_id is not null)
    or (kind = 'vendor' and ig_handle is not null)
  )
);

-- Ratings are 0.5-5 in half-star steps.
create table public.sips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  place_id uuid not null references public.places on delete restrict,
  drink_name text not null check (char_length(drink_name) between 1 and 80),
  drink_type public.drink_type not null,
  flavors text[] not null default '{}',
  taste numeric(2,1) not null check (taste between 0.5 and 5 and taste * 2 = floor(taste * 2)),
  value numeric(2,1) not null check (value between 0.5 and 5 and value * 2 = floor(value * 2)),
  ambiance numeric(2,1) check (ambiance between 0.5 and 5 and ambiance * 2 = floor(ambiance * 2)),
  notes text check (char_length(notes) <= 2000),
  visibility public.sip_visibility not null default 'public',
  order_method public.order_method,
  sipped_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index sips_user_idx on public.sips (user_id, sipped_on desc);
create index sips_place_idx on public.sips (place_id);

create table public.follows (
  follower_id uuid not null references public.profiles on delete cascade,
  followee_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id);

-- Every new auth user gets an empty profile; username is chosen during onboarding.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Access rules. Signed-out visitors (anon) get nothing.
alter table public.profiles enable row level security;
alter table public.places enable row level security;
alter table public.sips enable row level security;
alter table public.follows enable row level security;

grant select, update on public.profiles to authenticated;
grant select, insert on public.places to authenticated;
grant select, insert, update, delete on public.sips to authenticated;
grant select, insert, delete on public.follows to authenticated;

create policy "profiles: signed-in users read" on public.profiles
  for select to authenticated using (true);
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "places: signed-in users read" on public.places
  for select to authenticated using (true);
create policy "places: add as yourself" on public.places
  for insert to authenticated with check (created_by = (select auth.uid()));

create policy "sips: read by visibility" on public.sips
  for select to authenticated using (
    user_id = (select auth.uid())
    or visibility = 'public'
    or (
      visibility = 'mutuals'
      and exists (select 1 from public.follows f
                  where f.follower_id = (select auth.uid()) and f.followee_id = sips.user_id)
      and exists (select 1 from public.follows f
                  where f.follower_id = sips.user_id and f.followee_id = (select auth.uid()))
    )
  );
create policy "sips: insert own" on public.sips
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "sips: update own" on public.sips
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "sips: delete own" on public.sips
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "follows: signed-in users read" on public.follows
  for select to authenticated using (true);
create policy "follows: follow as yourself" on public.follows
  for insert to authenticated with check (follower_id = (select auth.uid()));
create policy "follows: unfollow as yourself" on public.follows
  for delete to authenticated using (follower_id = (select auth.uid()));

commit;
