-- Remove follower (design p.83): you can delete a follow row that points at you, not only your own.
-- They aren't told, and can follow again; block them to stop that.
alter policy "follows: unfollow as yourself" on public.follows
  using ((select auth.uid()) in (follower_id, followee_id));
alter policy "follows: unfollow as yourself" on public.follows rename to "follows: unfollow or remove a follower";
