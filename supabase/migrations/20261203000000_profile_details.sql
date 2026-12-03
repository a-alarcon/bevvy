-- Edit profile fields (design PDF p. 84). Run once in Supabase Dashboard > SQL Editor.
begin;

alter table public.profiles
  add column bio text check (char_length(bio) <= 160),
  add column home_city text check (char_length(home_city) <= 60),
  add column instagram text check (instagram ~ '^[a-z0-9._]{1,30}$');

commit;
