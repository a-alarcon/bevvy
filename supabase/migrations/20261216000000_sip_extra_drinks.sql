-- Several drinks in one sip post. The sip's own columns stay the first drink, so everything that reads
-- sips keeps working; drinks 2+ ride along in extra_drinks, saved in the same insert as the post.
--   per_drink = false: one review (the sip's ratings and notes) covers every drink.
--   per_drink = true:  each extra drink has its own taste, value, notes and order details.
-- Each extra: { drink_name, drink_type, taste?, value?, notes?, price?, served?, milk?, sweetness?, flavors? }

create function public.valid_extra_drinks(drinks jsonb, per_drink boolean) returns boolean
language sql immutable as $$
  select jsonb_typeof(drinks) = 'array'
    and jsonb_array_length(drinks) <= 5
    and not exists (
      select 1 from jsonb_array_elements(drinks) d
      where jsonb_typeof(d) <> 'object'
         or jsonb_typeof(d->'drink_name') is distinct from 'string'
         or char_length(d->>'drink_name') not between 1 and 80
         or d->>'drink_type' is null
         or d->>'drink_type' not in ('matcha', 'ube', 'hojicha', 'coffee', 'milk_tea', 'fruit_tea', 'tea')
         -- ratings: half stars from 0.5 to 5, required when each drink is reviewed on its own
         or (per_drink and (jsonb_typeof(d->'taste') is distinct from 'number' or jsonb_typeof(d->'value') is distinct from 'number'))
         or (d ? 'taste' and jsonb_typeof(d->'taste') <> 'null' and (jsonb_typeof(d->'taste') <> 'number'
             or (d->>'taste')::numeric not between 0.5 and 5 or (d->>'taste')::numeric * 2 <> floor((d->>'taste')::numeric * 2)))
         or (d ? 'value' and jsonb_typeof(d->'value') <> 'null' and (jsonb_typeof(d->'value') <> 'number'
             or (d->>'value')::numeric not between 0.5 and 5 or (d->>'value')::numeric * 2 <> floor((d->>'value')::numeric * 2)))
         or (d ? 'notes' and jsonb_typeof(d->'notes') <> 'null' and (jsonb_typeof(d->'notes') <> 'string' or char_length(d->>'notes') > 2000))
         or (d ? 'price' and jsonb_typeof(d->'price') <> 'null' and (jsonb_typeof(d->'price') <> 'number'
             or (d->>'price')::numeric < 0 or (d->>'price')::numeric >= 100000))
         -- same choices as the sips columns of the same names
         or (d ? 'served' and jsonb_typeof(d->'served') <> 'null' and coalesce(d->>'served' not in ('iced', 'hot'), true))
         or (d ? 'milk' and jsonb_typeof(d->'milk') <> 'null'
             and coalesce(d->>'milk' not in ('regular', 'oat', 'almond', 'soy', 'coconut', 'none'), true))
         or (d ? 'sweetness' and jsonb_typeof(d->'sweetness') <> 'null'
             and (jsonb_typeof(d->'sweetness') <> 'number' or (d->>'sweetness') not in ('0', '25', '50', '75', '100')))
         or (d ? 'flavors' and (jsonb_typeof(d->'flavors') <> 'array' or jsonb_array_length(d->'flavors') > 8
             or exists (select 1 from jsonb_array_elements(d->'flavors') f where jsonb_typeof(f) <> 'string' or char_length(f #>> '{}') > 40)))
    )
$$;

alter table public.sips
  add column per_drink boolean not null default false,
  add column extra_drinks jsonb not null default '[]',
  add constraint sips_extra_drinks_valid check (public.valid_extra_drinks(extra_drinks, per_drink));

-- Every drink name in the post, so drink pages can find a drink that wasn't listed first.
alter table public.sips
  add column all_drink_names text generated always as (
    drink_name || coalesce(' | ' || (jsonb_path_query_array(extra_drinks, '$[*].drink_name'))::text, '')
  ) stored;
