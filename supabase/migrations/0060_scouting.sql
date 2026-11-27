-- Scouting: short reports on players the coach watches over their career.
--
-- None of this belongs to a club or a coaching spell: an observed player
-- (and everything written about them) follows the coach from club to club.
-- Each report only remembers which spell the coach was in when it was
-- written (stint_id), for context.
--
-- Everyone logged in can read; only the coach writes.

-- A player the coach has watched. Picked from an API-Football search (keeps
-- the real API id, so the same player can't be added twice) or typed in by
-- hand for players the API doesn't cover.
create table public.scouting_players (
  id uuid primary key default gen_random_uuid(),
  api_player_id integer unique,
  name text not null,
  photo_url text,
  birth_date date,
  -- Country name as API-Football's /countries list has it (flag lookup).
  nationality text,
  -- Same keys as the squad's detailed positions (club/playerProfile.ts).
  position text,
  preferred_foot text check (preferred_foot in ('right', 'left', 'both')),
  club_name text,
  club_logo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.scouting_players enable row level security;

create policy "scouting_players: authenticated read"
  on public.scouting_players for select
  using (auth.role() = 'authenticated');

create policy "scouting_players: coach inserts"
  on public.scouting_players for insert
  with check (public.is_coach());

create policy "scouting_players: coach updates"
  on public.scouting_players for update
  using (public.is_coach());

create policy "scouting_players: coach deletes"
  on public.scouting_players for delete
  using (public.is_coach());

-- What the coach rates players on (1–5 each), defined by the coach.
-- Retired criteria are archived, never deleted, so old reports keep their
-- scores and labels.
create table public.scouting_criteria (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.scouting_criteria enable row level security;

create policy "scouting_criteria: authenticated read"
  on public.scouting_criteria for select
  using (auth.role() = 'authenticated');

create policy "scouting_criteria: coach inserts"
  on public.scouting_criteria for insert
  with check (public.is_coach());

create policy "scouting_criteria: coach updates"
  on public.scouting_criteria for update
  using (public.is_coach());

-- One observation of one player.
create table public.scouting_reports (
  id uuid primary key default gen_random_uuid(),
  scouting_player_id uuid not null references public.scouting_players (id) on delete cascade,
  stint_id uuid references public.coaching_stints (id) on delete set null,
  observed_on date not null,
  -- Free text: "Benfica B 2-1 Porto B", "Liga Revelação".
  match_label text,
  competition text,
  viewing text not null default 'live' check (viewing in ('live', 'video')),
  minutes_watched integer check (minutes_watched between 0 and 200),
  position_played text,
  -- The player's club on the day (they may have moved since).
  club_name text,
  overall_rating smallint not null check (overall_rating between 1 and 5),
  recommendation text not null check (recommendation in ('sign', 'follow', 'review', 'discard')),
  -- { "<scouting_criteria.id>": 1..5 } — only the criteria actually rated.
  ratings jsonb not null default '{}'::jsonb,
  strengths text,
  weaknesses text,
  summary text,
  video_links text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index scouting_reports_player_idx on public.scouting_reports (scouting_player_id, observed_on desc);

alter table public.scouting_reports enable row level security;

create policy "scouting_reports: authenticated read"
  on public.scouting_reports for select
  using (auth.role() = 'authenticated');

create policy "scouting_reports: coach inserts"
  on public.scouting_reports for insert
  with check (public.is_coach());

create policy "scouting_reports: coach updates"
  on public.scouting_reports for update
  using (public.is_coach());

create policy "scouting_reports: coach deletes"
  on public.scouting_reports for delete
  using (public.is_coach());
