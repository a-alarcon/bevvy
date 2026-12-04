-- Mute (design p.89): hide someone's sips from your Home feeds without unfollowing or blocking them.
-- Only you can see who you muted; they aren't told.
create table public.mutes (
  muter_id uuid not null default auth.uid() references public.profiles on delete cascade,
  muted_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (muter_id, muted_id),
  check (muter_id <> muted_id)
);

alter table public.mutes enable row level security;
grant select, insert, delete on public.mutes to authenticated;

create policy "mutes: your own" on public.mutes
  for all to authenticated
  using (muter_id = (select auth.uid()))
  with check (muter_id = (select auth.uid()));
