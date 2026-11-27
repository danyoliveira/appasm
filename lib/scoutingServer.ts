import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { getPlayerSeasonStatsById, getPlayerTransfers } from "@/lib/api-football/cache";
import {
  SCOUTING_TRACKING_COLUMNS,
  rowToTracking,
  type PlayerTracking,
  type PlayerTrackingRow,
  pickCurrentClub,
  seasonForDate,
  type ClubRef,
  type SeasonTeam,
  type TransferIn,
  SCOUTING_CRITERIA_COLUMNS,
  SCOUTING_PLAYER_COLUMNS,
  SCOUTING_REPORT_COLUMNS,
  rowToScoutingCriterion,
  rowToScoutingPlayer,
  rowToScoutingReport,
  sortCriteria,
  sortReportsNewestFirst,
  type ScoutingCriterion,
  type ScoutingCriterionRow,
  type ScoutingPlayer,
  type ScoutingPlayerRow,
  type ScoutingReport,
  type ScoutingReportRow,
} from "@/lib/scouting";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

// An API player's current club (see pickCurrentClub) and their position as
// the season stats have it. Both null when the API has nothing.
export async function findCurrentApiClub(
  apiPlayerId: number,
): Promise<{ club: ClubRef | null; apiPosition: string | null }> {
  if (!Number.isInteger(apiPlayerId) || apiPlayerId <= 0) return { club: null, apiPosition: null };

  const season = seasonForDate(new Date());
  const transfersPromise = getPlayerTransfers(apiPlayerId).catch(() => []);
  let statsSeason: number | null = null;
  let seasonTeams: SeasonTeam[] = [];
  let apiPosition: string | null = null;
  for (const year of [season, season - 1]) {
    const rows = await getPlayerSeasonStatsById(apiPlayerId, year).catch(() => []);
    const stats = rows[0]?.statistics ?? [];
    if (stats.length === 0) continue;
    statsSeason = year;
    seasonTeams = stats.map((s) => ({
      id: s.team.id,
      name: s.team.name,
      logo: s.team.logo || null,
      minutes: s.games.minutes ?? 0,
    }));
    apiPosition = [...stats].sort((a, b) => (b.games.minutes ?? 0) - (a.games.minutes ?? 0))[0].games.position ?? null;
    break;
  }

  const transfers: TransferIn[] = ((await transfersPromise)[0]?.transfers ?? []).map((tr) => ({
    date: tr.date,
    team: { id: tr.teams.in.id, name: tr.teams.in.name, logo: tr.teams.in.logo || null },
  }));
  return { club: pickCurrentClub(seasonTeams, statsSeason, transfers), apiPosition };
}

export async function loadScoutingCriteria(supabase: SupabaseServerClient): Promise<ScoutingCriterion[]> {
  const { data, error } = await supabase.from("scouting_criteria").select(SCOUTING_CRITERIA_COLUMNS);
  if (error) throw new Error(error.message);
  return sortCriteria(((data ?? []) as ScoutingCriterionRow[]).map(rowToScoutingCriterion));
}

// Status and shortlist per player — coach only (RLS returns nothing to
// anyone else, so this is always empty for them).
export async function loadScoutingTracking(supabase: SupabaseServerClient): Promise<Map<string, PlayerTracking>> {
  const { data, error } = await supabase.from("scouting_player_tracking").select(SCOUTING_TRACKING_COLUMNS);
  if (error) throw new Error(error.message);
  return new Map(((data ?? []) as PlayerTrackingRow[]).map((row) => [row.scouting_player_id, rowToTracking(row)]));
}

// Every scouted player and every report — the list page summarizes them.
export async function loadScoutingOverview(
  supabase: SupabaseServerClient,
): Promise<{ players: ScoutingPlayer[]; reports: ScoutingReport[] }> {
  const [playersRes, reportsRes] = await Promise.all([
    supabase.from("scouting_players").select(SCOUTING_PLAYER_COLUMNS),
    supabase.from("scouting_reports").select(SCOUTING_REPORT_COLUMNS),
  ]);
  if (playersRes.error) throw new Error(playersRes.error.message);
  if (reportsRes.error) throw new Error(reportsRes.error.message);
  return {
    players: ((playersRes.data ?? []) as ScoutingPlayerRow[]).map(rowToScoutingPlayer),
    reports: ((reportsRes.data ?? []) as ScoutingReportRow[]).map(rowToScoutingReport),
  };
}

// One player with their reports (newest first); null if there's no such
// player (or the id isn't a uuid at all).
export async function loadScoutingPlayer(
  supabase: SupabaseServerClient,
  id: string,
): Promise<{ player: ScoutingPlayer; reports: ScoutingReport[] } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [playerRes, reportsRes] = await Promise.all([
    supabase.from("scouting_players").select(SCOUTING_PLAYER_COLUMNS).eq("id", id).maybeSingle(),
    supabase.from("scouting_reports").select(SCOUTING_REPORT_COLUMNS).eq("scouting_player_id", id),
  ]);
  if (playerRes.error) throw new Error(playerRes.error.message);
  if (!playerRes.data) return null;
  return {
    player: rowToScoutingPlayer(playerRes.data as ScoutingPlayerRow),
    reports: sortReportsNewestFirst(((reportsRes.data ?? []) as ScoutingReportRow[]).map(rowToScoutingReport)),
  };
}
