-- Let people add cafes by name + area (no Google Places yet). Run once in Supabase Dashboard > SQL Editor.
-- google_place_id stays, so switching to Google search later only fills that column in.
begin;

alter table public.places add column area text check (char_length(area) between 1 and 100);

-- Was: a venue must have a google_place_id. Now: a Google id OR a typed area.
alter table public.places drop constraint places_check;
alter table public.places add constraint places_kind_fields check (
  (kind = 'venue' and (google_place_id is not null or area is not null))
  or (kind = 'vendor' and ig_handle is not null)
);

-- Stops exact duplicates of hand-typed spots ("Matcha Bar, Makati" twice), ignoring case.
create unique index places_manual_unique on public.places (lower(name), lower(area))
  where google_place_id is null and kind = 'venue';

commit;
