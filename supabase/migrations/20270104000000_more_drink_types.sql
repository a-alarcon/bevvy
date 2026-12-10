-- More drink types you can log: Chocolate, Horchata, Cold Brew, Frappe, Soda.
alter type public.drink_type add value if not exists 'chocolate';
alter type public.drink_type add value if not exists 'horchata';
alter type public.drink_type add value if not exists 'cold_brew';
alter type public.drink_type add value if not exists 'frappe';
alter type public.drink_type add value if not exists 'soda';

-- Drinks 2+ in a post accept the same types (the check now reads the enum, so new types need no edit here).
do $$
begin
  execute replace(
    pg_get_functiondef('public.valid_extra_drinks(jsonb, boolean)'::regprocedure),
    $q$not in ('matcha', 'ube', 'hojicha', 'coffee', 'milk_tea', 'fruit_tea', 'tea')$q$,
    $q$not in (select unnest(enum_range(null::public.drink_type))::text)$q$);
end $$;

-- Explore's Soda pill, like the other menu-based pills.
alter table public.places drop constraint places_serves_check;
alter table public.places add constraint places_serves_check check (serves <@ array[
  'matcha', 'ube', 'hojicha', 'coffee', 'milk_tea', 'fruit_tea', 'tea',
  'chocolate', 'strawberry', 'sea_salt', 'cold_brew', 'horchata', 'frappe', 'soda']);
update public.places p set serves = array(select distinct x from unnest(coalesce(p.serves, '{}') || '{soda}'::text[]) x order by 1)
where p.kind = 'venue' and p.brand in (select brand from public.menu_items where 'soda' = any(tags));
