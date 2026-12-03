-- Sample events for testing (plan step 19). Dates are relative to when you run this.
-- Remove them with: delete from public.events where name in ('Manila Matcha Fest', 'Legazpi Coffee Crawl', 'Holiday Cafe Market', 'Hojicha Night');
with e as (
  insert into public.events (name, kind, venue_id, address, starts_at, ends_at, about, free, drink_type) values
    ('Manila Matcha Fest', 'popup', 'f8ff085c-4f0c-49e3-b6c9-95e8da4684ef', null,
     date_trunc('day', now()) + interval '3 days 10 hours', date_trunc('day', now()) + interval '4 days 18 hours',
     'Two days of ceremonial matcha, hojicha floats and limited-run ube sets. Collect the pop-up sticker for your Bevvy Passport when you visit.',
     true, 'matcha'),
    ('Legazpi Coffee Crawl', 'event', '6f4e977b-aab8-422b-a06a-30ed7bbcf32a', null,
     date_trunc('day', now()) + interval '9 days 9 hours', date_trunc('day', now()) + interval '9 days 13 hours',
     'Walk between specialty coffee bars in Legazpi Village. One cupping per stop.', false, 'coffee'),
    ('Holiday Cafe Market', 'market', null, 'Salcedo Park, Makati',
     date_trunc('day', now()) + interval '17 days 10 hours', date_trunc('day', now()) + interval '17 days 17 hours',
     'Cafes and home brewers under one roof. Bring a tumbler.', true, null),
    ('Hojicha Night', 'event', 'd2e52e52-161d-4ac5-8dd6-470dcce4269b', null,
     date_trunc('day', now()) - interval '20 days' + interval '18 hours', date_trunc('day', now()) - interval '20 days' + interval '21 hours',
     'Roasted tea, slow pours and dessert pairings.', false, 'hojicha')
  returning id, name
)
insert into public.event_vendors (event_id, place_id, host, note)
select e.id, v.place_id::uuid, v.host, v.note from e join (values
  ('Manila Matcha Fest', 'f8ff085c-4f0c-49e3-b6c9-95e8da4684ef', true, null),
  ('Manila Matcha Fest', 'd2e52e52-161d-4ac5-8dd6-470dcce4269b', false, 'Hojicha float'),
  ('Manila Matcha Fest', '6bf7f4ba-49cc-437a-b87d-2f399edfe451', false, 'Strawberry matcha'),
  ('Legazpi Coffee Crawl', '6f4e977b-aab8-422b-a06a-30ed7bbcf32a', true, null),
  ('Legazpi Coffee Crawl', 'b0e00e45-a203-4e25-b58f-4fe34023f484', false, 'Cold brew flight'),
  ('Holiday Cafe Market', '0a0ed544-0fbf-4728-b2f4-e62220fe326d', false, 'Holiday blend'),
  ('Hojicha Night', 'd2e52e52-161d-4ac5-8dd6-470dcce4269b', true, null)
) v(name, place_id, host, note) on v.name = e.name;
