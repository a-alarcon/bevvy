-- Activity tab "New" vs "Earlier" (design PDF p. 58): everything after this time is new.
-- Set by "Mark all read". Run once in Supabase Dashboard > SQL Editor.
alter table public.profiles add column activity_read_at timestamptz not null default now();
