-- Spots found through OpenStreetMap (Photon search). OSM's license (ODbL) allows storing
-- name, area and location with "© OpenStreetMap contributors" credit.
-- Run once in Supabase Dashboard > SQL Editor.
begin;

alter table public.places
  add column osm_id text unique check (osm_id ~ '^[NWR][0-9]{1,20}$'), -- e.g. N13611684993
  add column lat double precision check (lat between -90 and 90),
  add column lng double precision check (lng between -180 and 180);

-- A venue now needs a Google id, an OSM id, or a typed area.
alter table public.places drop constraint places_kind_fields;
alter table public.places add constraint places_kind_fields check (
  (kind = 'venue' and (google_place_id is not null or osm_id is not null or area is not null))
  or (kind = 'vendor' and ig_handle is not null)
);

-- The no-duplicates rule is for hand-typed spots only; two real OSM branches can share a name and area.
drop index public.places_manual_unique;
create unique index places_manual_unique on public.places (lower(name), lower(area))
  where google_place_id is null and osm_id is null and kind = 'venue';

commit;
