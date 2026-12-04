-- "Pin on map" (design p.28): where the suggested spot is, dropped on a map. Optional; both or neither.
alter table public.suggestions
  add column lat double precision check (lat between -90 and 90),
  add column lng double precision check (lng between -180 and 180),
  add constraint suggestions_pin_check check ((lat is null) = (lng is null));
