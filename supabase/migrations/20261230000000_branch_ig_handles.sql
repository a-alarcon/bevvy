-- Branches of one cafe brand share its Instagram account; only pop-up vendors are identified by their handle.
alter table places drop constraint places_ig_handle_key;
create unique index places_vendor_ig_handle_key on places (ig_handle) where kind = 'vendor';
