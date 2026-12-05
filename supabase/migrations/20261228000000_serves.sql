-- What a curated cafe serves, so Explore's drink pills find spots before anyone logs a sip there.
-- Values match the app's drink types. Set by Bevvy from each cafe's menu or press; sips add more on top in the app.
alter table public.places add column serves text[]
  check (serves <@ array['matcha', 'ube', 'hojicha', 'coffee', 'milk_tea', 'fruit_tea', 'tea']);

-- People adding a spot can't set it (or a brand).
drop policy "places: add as yourself" on public.places;
create policy "places: add as yourself" on public.places
  for insert to authenticated with check (created_by = (select auth.uid()) and brand is null and serves is null);

-- shortcut: only drinks we saw on a menu or in the press are listed; most coffee shops likely serve matcha too,
-- and sips fill that in. Re-check when menus are researched.
update public.places set serves = case brand
  when 'yardstick' then array['coffee', 'matcha', 'fruit_tea'] -- own menu PDF (Passion Fruit Iced Tea)
  when 'the-matcha-tokyo' then array['matcha', 'hojicha', 'ube'] -- Rappler (hojicha latte), Tatler (matcha ube latte)
  when 'niseko-coffee' then array['coffee', 'matcha'] -- Tatler matcha cafes
  when 'super-matcha' then array['matcha']
  else array['coffee']
end
where brand is not null;
