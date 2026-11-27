-- A player starts with no status: they only become "observed" once the
-- first report about them is written (the app sets it then, and never
-- overwrites a status the coach already chose). Null = no status yet.
alter table public.scouting_player_tracking alter column status drop not null;
alter table public.scouting_player_tracking alter column status drop default;

-- Rows created before this (e.g. by starring a player) got "observed" by
-- default even with no report: clear that.
update public.scouting_player_tracking t
set status = null
where t.status = 'observed'
  and not exists (select 1 from public.scouting_reports r where r.scouting_player_id = t.scouting_player_id);

-- Players who already have reports but no tracking row are observed.
insert into public.scouting_player_tracking (scouting_player_id, status)
select p.id, 'observed'
from public.scouting_players p
where exists (select 1 from public.scouting_reports r where r.scouting_player_id = p.id)
  and not exists (select 1 from public.scouting_player_tracking t where t.scouting_player_id = p.id);
