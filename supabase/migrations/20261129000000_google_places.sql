-- Google spots: Google's terms forbid saving names/addresses from Google, so those rows keep only
-- google_place_id and the app fetches the name live. Hand-added spots still store name + area.
-- Run once in Supabase Dashboard > SQL Editor, after 20261128010000_manual_places.sql.
begin;

alter table public.places alter column name drop not null;
alter table public.places add constraint places_name_or_google
  check (name is not null or google_place_id is not null);

commit;
