-- "Show my sips on the map" (Account settings > Privacy): 'visits_map' hides your Visits map from other people.
-- Display preference only, like the other hidden sections: the sips keep their own visibility and RLS.
alter table public.profiles drop constraint profiles_hidden_sections_check;
alter table public.profiles add constraint profiles_hidden_sections_check
  check (hidden_sections <@ array['taste', 'favorites', 'recent_visits', 'visits_map']::text[]);
