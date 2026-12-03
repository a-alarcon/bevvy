-- Event page extras (design p.114–115): an official poster, and the organizer's social links.
-- Both are filled in from the Supabase dashboard, like the events themselves.

-- A link to the poster image, e.g. one uploaded to the event-posters bucket below.
alter table public.events add column poster_url text check (poster_url ~ '^https://' and char_length(poster_url) <= 500);

-- The organizer is the host spot (event_vendors.host); these sit next to its existing Instagram handle.
alter table public.places add column tiktok_handle text check (tiktok_handle ~ '^[A-Za-z0-9._]{1,30}$');
alter table public.places add column facebook_handle text check (facebook_handle ~ '^[A-Za-z0-9.]{1,50}$');
alter table public.places add column website text check (website ~ '^https?://' and char_length(website) <= 200);

-- Public poster images. Only the dashboard (service role) uploads; anyone can view by link.
insert into storage.buckets (id, name, public) values ('event-posters', 'event-posters', true) on conflict (id) do nothing;
