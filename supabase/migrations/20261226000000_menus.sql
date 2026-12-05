-- Official menus for curated cafes (design p.99). Branches share a menu through places.brand,
-- so one price fix covers every branch. Seeded by Bevvy only; the app reads, never writes.
alter table public.places add column brand text check (brand ~ '^[a-z0-9-]{1,60}$');
create index places_brand_idx on public.places (brand) where brand is not null;

-- People adding a spot can't attach a brand (and with it, someone else's menu).
drop policy "places: add as yourself" on public.places;
create policy "places: add as yourself" on public.places
  for insert to authenticated with check (created_by = (select auth.uid()) and brand is null);

create table public.menu_items (
  id bigint generated always as identity primary key,
  brand text not null,
  section text not null default 'Drinks' check (char_length(section) between 1 and 40),
  name text not null check (char_length(name) between 1 and 80),
  price numeric(7, 2) check (price is null or price between 0 and 99999), -- ₱, in-store where known
  sort int not null default 0,
  checked_on date not null, -- when the price was last seen on the cafe's menu
  unique (brand, name)
);
create index menu_items_brand_idx on public.menu_items (brand, sort);

alter table public.menu_items enable row level security;
grant select on public.menu_items to authenticated;
create policy "menu_items: signed-in users read" on public.menu_items
  for select to authenticated using (true);

-- First menu, read from Yardstick's own Legazpi Village menu (PDF, Jan 2026), drinks only.
-- shortcut: Yardstick posts a menu per branch (Aguirre has its own PDF, not compared); branches share this one until that matters.
-- Places get their brand in the curated cafe seed.
insert into public.menu_items (brand, section, name, price, sort, checked_on)
select 'yardstick', 'Drinks', v.name, v.price, v.ord, date '2026-12-05'
from (values ('Seasonal Daily Brew', 190, 1), ('Sitio Belis Filter', 220, 2), ('Hulia Rainforest', 280, 3), ('Luis Anibal Java', 380, 4),
  ('Espresso / Long Black', 160, 5), ('Cortado / Flat White', 180, 6), ('Oat Latte', 200, 7), ('Feel Good Latte', 220, 8),
  ('Coco Loco', 195, 9), ('Taster Flight', 280, 10), ('Duet', 250, 11), ('Iced Sea Salt Latte', 225, 12),
  ('Caramel Cappuccino', 200, 13), ('Yardshake', 225, 14), ('Vanilla Latte', 200, 15), ('Mocha', 210, 16),
  ('Iced Oatchata', 195, 17), ('Matcha Latte', 225, 18), ('Chocolate', 175, 19), ('Passion Fruit Iced Tea', 195, 20)) as v(name, price, ord);
