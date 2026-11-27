-- Where each observed player stands in the coach's decision-making: a
-- status (observed → following → priority → negotiating → signed /
-- discarded) and whether they're on the shortlist, in the coach's order.
--
-- Coach only — reading included. This is deliberately its own table rather
-- than columns on scouting_players: that table is readable by every
-- logged-in user, and a status like "negotiating" is sensitive. A player
-- with no row here is simply "observed" and not shortlisted.
create table public.scouting_player_tracking (
  scouting_player_id uuid primary key references public.scouting_players (id) on delete cascade,
  status text not null default 'observed'
    check (status in ('observed', 'following', 'priority', 'negotiating', 'signed', 'discarded')),
  status_changed_at timestamptz not null default now(),
  shortlisted boolean not null default false,
  shortlist_order integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.scouting_player_tracking enable row level security;

create policy "scouting_player_tracking: coach reads"
  on public.scouting_player_tracking for select
  using (public.is_coach());

create policy "scouting_player_tracking: coach inserts"
  on public.scouting_player_tracking for insert
  with check (public.is_coach());

create policy "scouting_player_tracking: coach updates"
  on public.scouting_player_tracking for update
  using (public.is_coach());

create policy "scouting_player_tracking: coach deletes"
  on public.scouting_player_tracking for delete
  using (public.is_coach());
