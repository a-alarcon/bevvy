-- Profile sections the owner chose to hide (Settings > Profile). Display preference only: the underlying rows keep their own RLS.
alter table public.profiles
  add column hidden_sections text[] not null default '{}'
  check (hidden_sections <@ array['taste', 'favorites', 'recent_visits']::text[]);
