-- Rearrange favorites (design p.43): your order, and the first 4 are your profile's top 4.
-- New favorites have no position yet and go after the ranked ones, oldest first.
alter table public.favorites add column position integer;

-- Only the position can change; which spot and whose favorite stay fixed.
grant update (position) on public.favorites to authenticated;

create policy "favorites: rearrange your own" on public.favorites
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
