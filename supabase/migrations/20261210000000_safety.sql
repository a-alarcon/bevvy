-- Safety (design p.48–49, 94–95): block people, report people/sips/comments, report a bug.
-- Reports and bug reports are reviewed in the Supabase dashboard for now.

create table public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);
alter table public.blocks enable row level security;
-- You see only your own blocks; the person you blocked is never told.
create policy "See your blocks" on public.blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy "Unblock" on public.blocks for delete to authenticated using (blocker_id = (select auth.uid()));
grant select, delete on public.blocks to authenticated;

-- Helpers the policies use. They only ever compare against you, so nobody can probe other people's blocks.
create function public.blocked_with(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.blocks b
    where (b.blocker_id = (select auth.uid()) and b.blocked_id = other)
       or (b.blocker_id = other and b.blocked_id = (select auth.uid()))
  );
$$;
create function public.blocked_me(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks b where b.blocker_id = other and b.blocked_id = (select auth.uid()));
$$;
revoke execute on function public.blocked_with(uuid), public.blocked_me(uuid) from public, anon;
grant execute on function public.blocked_with(uuid), public.blocked_me(uuid) to authenticated;

-- Block someone: adds the block and ends follows both ways, in one step.
create function public.block_user(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or target = (select auth.uid()) then
    raise exception 'Cannot block this account';
  end if;
  insert into public.blocks (blocker_id, blocked_id) values ((select auth.uid()), target) on conflict do nothing;
  delete from public.follows
  where (follower_id = (select auth.uid()) and followee_id = target)
     or (follower_id = target and followee_id = (select auth.uid()));
end $$;
revoke execute on function public.block_user(uuid) from public, anon;
grant execute on function public.block_user(uuid) to authenticated;

-- Blocked either way: you don't see each other's sips, comments, likes, lists, follows or event plans.
alter policy "sips: read by visibility" on public.sips using (
  ((user_id = (select auth.uid()))
   or (visibility = 'public'::public.sip_visibility)
   or ((visibility = 'mutuals'::public.sip_visibility)
       and exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.followee_id = sips.user_id)
       and exists (select 1 from public.follows f where f.follower_id = sips.user_id and f.followee_id = (select auth.uid()))))
  and not public.blocked_with(user_id)
);
alter policy "comments: read on visible sips" on public.comments using (
  exists (select 1 from public.sips s where s.id = comments.sip_id) and not public.blocked_with(user_id)
);
alter policy "likes: read on visible sips" on public.likes using (
  exists (select 1 from public.sips s where s.id = likes.sip_id) and not public.blocked_with(user_id)
);
alter policy "See lists you're allowed to" on public.lists using (
  ((user_id = (select auth.uid()))
   or (visibility = 'public'::public.sip_visibility)
   or ((visibility = 'mutuals'::public.sip_visibility)
       and exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.followee_id = lists.user_id)
       and exists (select 1 from public.follows f where f.follower_id = lists.user_id and f.followee_id = (select auth.uid()))))
  and not public.blocked_with(user_id)
);
alter policy "Anyone signed in sees who's going" on public.event_attendees using (not public.blocked_with(user_id));
alter policy "follows: signed-in users read" on public.follows using (
  not public.blocked_with(follower_id) and not public.blocked_with(followee_id)
);
alter policy "follows: follow as yourself" on public.follows with check (
  follower_id = (select auth.uid()) and not public.blocked_with(followee_id)
);
-- Someone who blocked you disappears for you. People you blocked stay findable so you can unblock them.
alter policy "profiles: signed-in users read" on public.profiles using (not public.blocked_me(id));

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('user', 'sip', 'comment')),
  target_id uuid not null,
  reason text not null check (reason in ('spam', 'harassment', 'inappropriate', 'fake', 'other')),
  details text check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'reviewed')),
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
create policy "Report as yourself" on public.reports
  for insert to authenticated with check (reporter_id = (select auth.uid()) and status = 'open');
create policy "See your reports" on public.reports for select to authenticated using (reporter_id = (select auth.uid()));
grant select, insert on public.reports to authenticated;

create table public.bug_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references public.profiles (id) on delete set null,
  kind text not null check (kind in ('crash', 'looks_wrong', 'wrong_info', 'other')),
  details text not null check (char_length(details) between 1 and 2000),
  device text check (char_length(device) <= 300),
  created_at timestamptz not null default now()
);
alter table public.bug_reports enable row level security;
create policy "Send bug reports as yourself" on public.bug_reports
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "See your bug reports" on public.bug_reports for select to authenticated using (user_id = (select auth.uid()));
grant select, insert on public.bug_reports to authenticated;
