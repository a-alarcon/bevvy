-- Account settings > Default sip visibility (design p.91): what Log a sip starts on. You can still change it per sip.
alter table public.profiles
  add column default_visibility public.sip_visibility not null default 'public';
