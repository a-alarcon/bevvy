-- A sip can be logged at an event (design p.37); your first sip at an event earns its sticker (p.40).
alter table public.sips add column event_id uuid references public.events (id) on delete set null;
create index sips_event_idx on public.sips (event_id) where event_id is not null;
