-- Scouting criteria get an area (technical / tactical / physical / mental)
-- and the positions they apply to, so a goalkeeper isn't rated on the same
-- things as a winger. An empty positions list means every position. Area is
-- optional: criteria without one show up under "Geral".
alter table public.scouting_criteria
  add column if not exists area text check (area in ('technical', 'tactical', 'physical', 'mental')),
  add column if not exists positions text[] not null default '{}';

alter table public.scouting_criteria
  add constraint scouting_criteria_positions_check
  check (positions <@ array['goalkeeper', 'defender', 'midfielder', 'attacker']::text[]);

-- The four starting criteria were named after the areas themselves.
update public.scouting_criteria set area = 'technical' where area is null and name = 'Técnico';
update public.scouting_criteria set area = 'tactical' where area is null and name = 'Tático';
update public.scouting_criteria set area = 'physical' where area is null and name = 'Físico';
update public.scouting_criteria set area = 'mental' where area is null and name = 'Mental';
