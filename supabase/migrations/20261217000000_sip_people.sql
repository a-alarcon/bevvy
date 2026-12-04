-- Friends on a sip post.
--   tagged:     people mentioned on the post ("with @mia"). They can remove themselves.
--   invited:    people asked to cross-post it. Set by the poster, like tagged, in the same insert/update as the post.
--   collab_ids: the invited people who accepted. Only they change it, through the functions below, so the post shows on
--               their profile and their followers' feeds only after they say yes.
-- Kept on the row (not a child table) so a post and its people save in one write, which keeps Log a sip's offline retry working.

alter table public.sips
  add column tagged uuid[] not null default '{}' check (cardinality(tagged) <= 10),
  add column invited uuid[] not null default '{}' check (cardinality(invited) <= 5),
  add column collab_ids uuid[] not null default '{}';

create index sips_collab_idx on public.sips using gin (collab_ids);
create index sips_people_idx on public.sips using gin ((invited || tagged));

-- The poster's own writes: who they may add, and they never set who accepted.
create function public.sips_check_people() returns trigger
language plpgsql set search_path = '' as $$
declare
  added uuid[];
begin
  -- The accept/decline/remove functions below run as their owner and are trusted.
  if current_user <> 'authenticated' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.collab_ids := '{}';
    added := new.tagged || new.invited;
  else
    new.collab_ids := array(select unnest(old.collab_ids) intersect select unnest(new.invited));
    added := array(select unnest(new.tagged || new.invited) except select unnest(old.tagged || old.invited));
  end if;

  if cardinality(new.tagged || new.invited) <> (select count(distinct x) from unnest(new.tagged || new.invited) x) then
    raise exception 'Someone is listed twice on this sip.';
  end if;
  if new.user_id = any(new.tagged || new.invited) then
    raise exception 'You can''t add yourself to your own sip.';
  end if;
  -- New people must be someone you follow, with no block either way.
  if exists (
    select 1 from unnest(added) p
    where not exists (select 1 from public.follows f where f.follower_id = new.user_id and f.followee_id = p)
       or public.blocked_with(p)
  ) then
    raise exception 'You can only add people you follow.';
  end if;
  return new;
end $$;

create trigger sips_check_people
  before insert or update on public.sips
  for each row execute function public.sips_check_people();

-- Invited and tagged people can see the post, even when it's mutuals-only or private.
alter policy "sips: read by visibility" on public.sips using (
  ((user_id = (select auth.uid()))
   or (visibility = 'public'::public.sip_visibility)
   or ((visibility = 'mutuals'::public.sip_visibility)
       and exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.followee_id = sips.user_id)
       and exists (select 1 from public.follows f where f.follower_id = sips.user_id and f.followee_id = (select auth.uid())))
   or (select auth.uid()) = any(invited || tagged))
  and not public.blocked_with(user_id)
);

-- Say yes or no to a cross-post. No also works later, to take it off your profile.
create function public.answer_cross_post(sip uuid, accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
begin
  if accept then
    update public.sips
      set collab_ids = case when me = any(collab_ids) then collab_ids else collab_ids || me end
      where id = sip and me = any(invited);
  else
    update public.sips
      set invited = array_remove(invited, me), collab_ids = array_remove(collab_ids, me)
      where id = sip and me = any(invited);
  end if;
  if not found then
    raise exception 'This invite is no longer there.';
  end if;
end $$;

-- Take your name off a post you were tagged in.
create function public.remove_my_tag(sip uuid) returns void
language sql security definer set search_path = '' as $$
  update public.sips set tagged = array_remove(tagged, (select auth.uid())) where id = sip;
$$;

revoke execute on function public.answer_cross_post(uuid, boolean), public.remove_my_tag(uuid) from public, anon;
grant execute on function public.answer_cross_post(uuid, boolean), public.remove_my_tag(uuid) to authenticated;
