-- Where a venue-less event (a mall pop-up market) is, for the map on its page. From OpenStreetMap (ODbL), so storing it is fine.
alter table events
  add column lat double precision check (lat between -90 and 90),
  add column lng double precision check (lng between -180 and 180);
