-- Scouting reports come in two kinds: a general report (an overall opinion
-- of the player, no particular game) and a match report (one game watched:
-- match, competition, minutes, live/video, position — all optional).
--
-- Clubs (the player's current club, and the club in a report) are now
-- linked to an API-Football club by id, with its crest. club_id stays null
-- only for a club typed by hand because the API doesn't have it.

alter table public.scouting_reports
  add column if not exists report_type text not null default 'general'
    check (report_type in ('general', 'match')),
  add column if not exists club_id integer,
  add column if not exists club_logo text;

-- Live/video only means something for a match report.
alter table public.scouting_reports alter column viewing drop not null;
alter table public.scouting_reports alter column viewing drop default;

-- Reports written before this: those with any match detail were match
-- reports.
update public.scouting_reports
set report_type = 'match'
where match_label is not null or competition is not null or minutes_watched is not null;

update public.scouting_reports
set viewing = null
where report_type = 'general';

alter table public.scouting_players
  add column if not exists club_id integer;
