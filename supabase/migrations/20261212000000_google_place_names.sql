-- Google spots: Google's terms allow storing only the place ID, so their name stays empty
-- and the app looks it up live. Every other spot still needs a name.
alter table public.places alter column name drop not null;
alter table public.places add constraint places_name_unless_google check (name is not null or google_place_id is not null);
