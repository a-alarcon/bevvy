-- "Matcha Americano" is matcha and water, "Matcha Affogato" is matcha on ice cream: no coffee unless espresso is named.
create or replace function public.menu_items_fill_tags() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.tags = '{}' then
    new.tags := public.menu_tags(new.name, new.section);
    if new.tags && '{matcha,hojicha}' and new.name !~* 'espresso|dirty|coffee|kohi|\mspro\M|mocha' then
      new.tags := array_remove(new.tags, 'coffee');
    end if;
  end if;
  return new;
end $$;

update public.menu_items set tags = array_remove(tags, 'coffee')
where tags && '{matcha,hojicha}' and 'coffee' = any(tags) and name !~* 'espresso|dirty|coffee|kohi|\mspro\M|mocha|cappuccino|flat white|cortado|kape';
