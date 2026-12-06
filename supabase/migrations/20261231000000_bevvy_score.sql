-- A starting score for curated spots (docs/STARTING_SCORES.md): shown until real sips take over. Never Google's stars.
alter table places add column bevvy_score numeric(2, 1) check (bevvy_score between 1 and 5);
