-- Onboarding (design p.7–10): what you love, go-to drinks, how sweet, and whether you've finished it.
alter table public.profiles
  add column loves public.drink_type[] not null default '{}',
  add column go_to_drinks text[] not null default '{}' check (cardinality(go_to_drinks) <= 20),
  add column sweetness smallint check (sweetness between 0 and 100),
  add column onboarded boolean not null default false;

-- People who signed up before onboarding existed skip it.
update public.profiles set onboarded = true where username is not null;
