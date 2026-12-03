-- Log upgrades (plan step 10): what you paid, and a sane limit on flavor tags.
-- shortcut: price is in pesos with no currency column; add one if Bevvy goes outside the Philippines.
alter table public.sips
  add column price numeric(8,2) check (price >= 0 and price < 100000),
  add constraint sips_flavors_limit check (cardinality(flavors) <= 8);
