-- Explore's filter-only pills (not drink types you can log): a curated spot matches when its menu has a drink with that tag.
alter table public.places drop constraint places_serves_check;
alter table public.places add constraint places_serves_check check (serves <@ array[
  'matcha', 'ube', 'hojicha', 'coffee', 'milk_tea', 'fruit_tea', 'tea',
  'chocolate', 'strawberry', 'sea_salt', 'cold_brew', 'horchata', 'frappe']);

-- shortcut: filled once from menu tags; rerun this update after loading new menus.
update public.places p set serves = array(select distinct x from unnest(coalesce(p.serves, '{}') || m.tags) x order by 1)
from (
  select brand, array_agg(distinct t) tags from public.menu_items, unnest(tags) t
  where t in ('chocolate', 'strawberry', 'sea_salt', 'cold_brew', 'horchata', 'frappe') group by brand
) m
where m.brand = p.brand and p.kind = 'venue';
