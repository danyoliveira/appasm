"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getPlayerProfile, getSquad } from "@/lib/api-football/cache";
import { findCurrentApiClub } from "@/lib/scoutingServer";
import { normalize } from "@/lib/text";
import { ApiFootballError, type ApiFootballReason } from "@/lib/api-football/client";
import { getCurrentStintId } from "@/lib/coachingStints";
import {
  DEFAULT_CRITERIA,
  SCOUTING_CRITERIA_COLUMNS,
  SUGGESTED_CRITERIA,
  cleanPositions,
  isCriterionArea,
  isPlayerStatus,
  reorderShortlist,
  statusAfterNewReport,
  type PlayerStatus,
  type CriterionArea,
  type PositionGroup,
  cleanRatings,
  cleanVideoLinks,
  detailedPositionFromApi,
  isDetailedPositionKey,
  isPreferredFootKey,
  isRecommendation,
  matchContextFor,
  reorderCriteria,
  rowToScoutingCriterion,
  type ClubRef,
  type Recommendation,
  type ReportType,
  type ScoutingCriterionRow,
  type Viewing,
} from "@/lib/scouting";
import type { DetailedPosition, PreferredFoot } from "../club/playerProfile";

async function requireCoach() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, api_football_team_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "coach") throw new Error("Not authorized");
  return { supabase, teamId: (profile.api_football_team_id as number | null) ?? null };
}

function cleanText(value: string | null | undefined, max = 4000): string | null {
  const text = value?.trim();
  return text ? text.slice(0, max) : null;
}

function cleanDate(value: string | null | undefined): string | null {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

// A picked API club keeps its id and crest; a typed one only its name.
function cleanClub(club: ClubRef | null | undefined) {
  const name = cleanText(club?.name, 120);
  if (!club || !name) return { club_id: null, club_name: null, club_logo: null };
  const id = club.id != null && Number.isInteger(club.id) && club.id > 0 ? club.id : null;
  return {
    club_id: id,
    club_name: name,
    club_logo: id != null && club.logo?.startsWith("https://") ? club.logo : null,
  };
}

function revalidateScouting() {
  revalidatePath("/", "layout");
}

// --- Players -----------------------------------------------------------------

export interface ScoutingPlayerInput {
  name: string;
  photoUrl: string | null;
  birthDate: string | null;
  nationality: string | null;
  position: DetailedPosition | null;
  preferredFoot: PreferredFoot | null;
  club: ClubRef | null;
}

function cleanPlayer(input: ScoutingPlayerInput) {
  const name = input.name.trim();
  if (!name) throw new Error("Missing name");
  return {
    name: name.slice(0, 120),
    photo_url: input.photoUrl?.startsWith("https://") ? input.photoUrl : null,
    birth_date: cleanDate(input.birthDate),
    nationality: cleanText(input.nationality, 80),
    position: isDetailedPositionKey(input.position) ? input.position : null,
    preferred_foot: isPreferredFootKey(input.preferredFoot) ? input.preferredFoot : null,
    ...cleanClub(input.club),
  };
}

export interface ScoutingPrefill {
  club: ClubRef | null;
  position: DetailedPosition | null;
}

// Current club (latest transfer / most minutes this season) and position of
// an API player.
export async function getScoutingPrefill(apiPlayerId: number): Promise<ScoutingPrefill> {
  await requireCoach();
  try {
    const { club, apiPosition } = await findCurrentApiClub(apiPlayerId);
    return { club, position: detailedPositionFromApi(apiPosition) };
  } catch {
    return { club: null, position: null };
  }
}

export interface ScoutingSquadPlayer {
  id: number;
  name: string;
  photo: string | null;
  age: number | null;
  number: number | null;
  position: string | null;
}

// A club's current squad from API-Football — for finding a player whose name
// search came up empty (country › club › squad).
export async function getScoutingSquad(
  teamId: number,
): Promise<{ players: ScoutingSquadPlayer[]; error?: ApiFootballReason }> {
  await requireCoach();
  if (!Number.isInteger(teamId) || teamId <= 0) return { players: [] };
  try {
    const squad = await getSquad(teamId);
    return {
      players: (squad[0]?.players ?? []).map((p) => ({
        id: p.id,
        name: p.name,
        photo: p.photo || null,
        age: p.age ?? null,
        number: p.number ?? null,
        position: p.position || null,
      })),
    };
  } catch (err) {
    return { players: [], error: err instanceof ApiFootballError ? err.reason : "unknown" };
  }
}

// Birth date and nationality of an API player (the squad list doesn't
// carry them).
export async function getScoutingPlayerDetails(
  apiPlayerId: number,
): Promise<{ birthDate: string | null; nationality: string | null }> {
  await requireCoach();
  const empty = { birthDate: null, nationality: null };
  if (!Number.isInteger(apiPlayerId) || apiPlayerId <= 0) return empty;
  try {
    const player = (await getPlayerProfile(apiPlayerId))[0]?.player;
    return { birthDate: player?.birth?.date ?? null, nationality: player?.nationality ?? null };
  } catch {
    return empty;
  }
}

// Returns the player's id. An API player already being scouted isn't added
// twice — their existing id comes back instead.
export async function createScoutingPlayer(
  input: ScoutingPlayerInput,
  apiPlayerId: number | null,
): Promise<{ id: string; existed: boolean }> {
  const { supabase } = await requireCoach();
  const apiId = apiPlayerId != null && Number.isInteger(apiPlayerId) && apiPlayerId > 0 ? apiPlayerId : null;

  if (apiId != null) {
    const { data: existing } = await supabase
      .from("scouting_players")
      .select("id")
      .eq("api_player_id", apiId)
      .maybeSingle();
    if (existing) return { id: existing.id, existed: true };
  }

  const { data, error } = await supabase
    .from("scouting_players")
    .insert({ ...cleanPlayer(input), api_player_id: apiId })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  revalidateScouting();
  return { id: data.id, existed: false };
}

export async function updateScoutingPlayer(id: string, input: ScoutingPlayerInput) {
  const { supabase } = await requireCoach();
  const { error } = await supabase
    .from("scouting_players")
    .update({ ...cleanPlayer(input), updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidateScouting();
}

// Deletes the player and every report about them.
export async function deleteScoutingPlayer(id: string) {
  const { supabase } = await requireCoach();
  const { error } = await supabase.from("scouting_players").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidateScouting();
}

// --- Reports -----------------------------------------------------------------

export interface ScoutingReportInput {
  reportType: ReportType;
  observedOn: string;
  matchLabel: string | null;
  competition: string | null;
  viewing: Viewing | null;
  minutesWatched: number | null;
  positionPlayed: DetailedPosition | null;
  club: ClubRef | null;
  overallRating: number;
  recommendation: Recommendation;
  ratings: Record<string, number>;
  strengths: string | null;
  weaknesses: string | null;
  summary: string | null;
  videoLinks: string[];
}

// Creates (reportId null) or updates a report; returns its id.
export async function saveScoutingReport(
  playerId: string,
  reportId: string | null,
  input: ScoutingReportInput,
): Promise<string> {
  const { supabase, teamId } = await requireCoach();

  const observedOn = cleanDate(input.observedOn);
  if (!observedOn) throw new Error("Invalid date");
  if (!Number.isInteger(input.overallRating) || input.overallRating < 1 || input.overallRating > 5) {
    throw new Error("Invalid rating");
  }
  if (!isRecommendation(input.recommendation)) throw new Error("Invalid recommendation");

  const { data: criteriaRows } = await supabase.from("scouting_criteria").select("id");
  const reportType: ReportType = input.reportType === "match" ? "match" : "general";
  const minutes = input.minutesWatched;
  const context = matchContextFor(reportType, {
    matchLabel: cleanText(input.matchLabel, 200),
    competition: cleanText(input.competition, 120),
    viewing: input.viewing === "video" || input.viewing === "live" ? input.viewing : null,
    minutesWatched: minutes != null && Number.isInteger(minutes) && minutes >= 0 && minutes <= 200 ? minutes : null,
    positionPlayed: isDetailedPositionKey(input.positionPlayed) ? input.positionPlayed : null,
  });

  const row = {
    report_type: reportType,
    observed_on: observedOn,
    match_label: context.matchLabel,
    competition: context.competition,
    viewing: context.viewing,
    minutes_watched: context.minutesWatched,
    position_played: context.positionPlayed,
    ...cleanClub(input.club),
    overall_rating: input.overallRating,
    recommendation: input.recommendation,
    ratings: cleanRatings(input.ratings, (criteriaRows ?? []).map((c) => c.id as string)),
    strengths: cleanText(input.strengths),
    weaknesses: cleanText(input.weaknesses),
    summary: cleanText(input.summary, 8000),
    video_links: cleanVideoLinks(input.videoLinks),
  };

  if (reportId) {
    const { error } = await supabase
      .from("scouting_reports")
      .update({ ...row, updated_at: new Date().toISOString() })
      .eq("id", reportId)
      .eq("scouting_player_id", playerId);
    if (error) throw new Error(error.message);
    revalidateScouting();
    return reportId;
  }

  const stintId = teamId ? await getCurrentStintId(supabase, teamId) : null;
  const { data, error } = await supabase
    .from("scouting_reports")
    .insert({ ...row, scouting_player_id: playerId, stint_id: stintId })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  // First report → a player without a status becomes "observed" (a status
  // the coach already set is left alone).
  const { data: trackingRow } = await supabase
    .from("scouting_player_tracking")
    .select("status")
    .eq("scouting_player_id", playerId)
    .maybeSingle();
  const currentStatus = isPlayerStatus(trackingRow?.status) ? trackingRow.status : null;
  if (currentStatus == null) {
    const now = new Date().toISOString();
    await supabase.from("scouting_player_tracking").upsert(
      {
        scouting_player_id: playerId,
        status: statusAfterNewReport(currentStatus),
        status_changed_at: now,
        updated_at: now,
      },
      { onConflict: "scouting_player_id" },
    );
  }

  // The newest report's (API-linked) club is the player's current club.
  if (row.club_id != null) {
    const { count } = await supabase
      .from("scouting_reports")
      .select("id", { count: "exact", head: true })
      .eq("scouting_player_id", playerId)
      .gt("observed_on", observedOn);
    if ((count ?? 0) === 0) {
      await supabase
        .from("scouting_players")
        .update({
          club_id: row.club_id,
          club_name: row.club_name,
          club_logo: row.club_logo,
          updated_at: new Date().toISOString(),
        })
        .eq("id", playerId);
    }
  }

  revalidateScouting();
  return data.id;
}

export async function deleteScoutingReport(id: string) {
  const { supabase } = await requireCoach();
  const { error } = await supabase.from("scouting_reports").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidateScouting();
}

// --- Decision tracking (coach only) -------------------------------------------

// null clears the status (back to "no status").
export async function setScoutingPlayerStatus(playerId: string, status: PlayerStatus | null) {
  const { supabase } = await requireCoach();
  if (status != null && !isPlayerStatus(status)) throw new Error("Invalid status");
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("scouting_player_tracking")
    .upsert(
      { scouting_player_id: playerId, status, status_changed_at: now, updated_at: now },
      { onConflict: "scouting_player_id" },
    );
  if (error) throw new Error(error.message);
  revalidateScouting();
}

// Adding puts the player at the end of the shortlist.
export async function setScoutingPlayerShortlisted(playerId: string, shortlisted: boolean) {
  const { supabase } = await requireCoach();
  let order = 0;
  if (shortlisted) {
    const { data } = await supabase
      .from("scouting_player_tracking")
      .select("shortlist_order")
      .eq("shortlisted", true)
      .order("shortlist_order", { ascending: false })
      .limit(1);
    order = ((data?.[0]?.shortlist_order as number | undefined) ?? -1) + 1;
  }
  const { error } = await supabase
    .from("scouting_player_tracking")
    .upsert(
      { scouting_player_id: playerId, shortlisted, shortlist_order: order, updated_at: new Date().toISOString() },
      { onConflict: "scouting_player_id" },
    );
  if (error) throw new Error(error.message);
  revalidateScouting();
}

// Moves a shortlisted player up/down among those of the same position.
export async function moveScoutingShortlistPlayer(playerId: string, direction: "up" | "down") {
  const { supabase } = await requireCoach();
  const { data: rows, error: readError } = await supabase
    .from("scouting_player_tracking")
    .select("scouting_player_id, shortlist_order, scouting_players(position)")
    .eq("shortlisted", true);
  if (readError) throw new Error(readError.message);
  const entries = ((rows ?? []) as unknown as {
    scouting_player_id: string;
    shortlist_order: number;
    scouting_players: { position: string | null } | null;
  }[]).map((r) => ({
    playerId: r.scouting_player_id,
    order: r.shortlist_order,
    position: r.scouting_players?.position ?? null,
  }));
  const current = new Map(entries.map((e) => [e.playerId, e.order]));
  for (const { playerId: id, order } of reorderShortlist(entries, playerId, direction)) {
    if (current.get(id) === order) continue;
    const { error } = await supabase.from("scouting_player_tracking").update({ shortlist_order: order }).eq("scouting_player_id", id);
    if (error) throw new Error(error.message);
  }
  revalidateScouting();
}

// --- Criteria ----------------------------------------------------------------

async function loadCriteria(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data, error } = await supabase.from("scouting_criteria").select(SCOUTING_CRITERIA_COLUMNS);
  if (error) throw new Error(error.message);
  return ((data ?? []) as ScoutingCriterionRow[]).map(rowToScoutingCriterion);
}

// A brand-new (or freshly reset) scouting section starts with the default
// criteria. Only runs while the table is completely empty, so criteria the
// coach archived never come back.
export async function ensureDefaultScoutingCriteria() {
  const { supabase } = await requireCoach();
  const { count } = await supabase.from("scouting_criteria").select("id", { count: "exact", head: true });
  if ((count ?? 0) > 0) return;
  const { error } = await supabase
    .from("scouting_criteria")
    .insert(DEFAULT_CRITERIA.map(({ key, name, area }, i) => ({ name, preset_key: key, area, sort_order: i })));
  if (error) throw new Error(error.message);
}

export interface ScoutingCriterionInput {
  // On an edit, null keeps the current name (and so a preset criterion's
  // translated name); a name means the coach renamed it.
  name: string | null;
  area: CriterionArea | null;
  // Empty = every position.
  positions: PositionGroup[];
}

function cleanName(name: string | null): string {
  const clean = name?.trim().slice(0, 60);
  if (!clean) throw new Error("Missing name");
  return clean;
}

function cleanAreaAndPositions(input: ScoutingCriterionInput) {
  return {
    area: isCriterionArea(input.area) ? input.area : null,
    positions: cleanPositions(input.positions),
  };
}

export async function addScoutingCriterion(input: ScoutingCriterionInput) {
  const { supabase } = await requireCoach();
  const row = { name: cleanName(input.name), ...cleanAreaAndPositions(input) };
  const criteria = await loadCriteria(supabase);
  const next = criteria.reduce((max, c) => Math.max(max, c.sortOrder), -1) + 1;
  const { error } = await supabase.from("scouting_criteria").insert({ ...row, sort_order: next });
  if (error) throw new Error(error.message);
  revalidateScouting();
}

export async function updateScoutingCriterion(id: string, input: ScoutingCriterionInput) {
  const { supabase } = await requireCoach();
  const update =
    input.name == null
      ? cleanAreaAndPositions(input)
      : // Renamed: it's the coach's own criterion now, shown as typed.
        { name: cleanName(input.name), preset_key: null, ...cleanAreaAndPositions(input) };
  const { error } = await supabase.from("scouting_criteria").update(update).eq("id", id);
  if (error) throw new Error(error.message);
  revalidateScouting();
}

// Adds the suggested set (areas + positions), skipping any name the coach
// already has — active or archived, so nothing archived comes back.
// Returns how many were added.
export async function addSuggestedScoutingCriteria(): Promise<number> {
  const { supabase } = await requireCoach();
  const criteria = await loadCriteria(supabase);
  const existingNames = new Set(criteria.map((c) => normalize(c.name.trim())));
  const existingKeys = new Set(criteria.map((c) => c.presetKey).filter(Boolean));
  let next = criteria.reduce((max, c) => Math.max(max, c.sortOrder), -1) + 1;
  const rows = SUGGESTED_CRITERIA.filter((s) => !existingKeys.has(s.key) && !existingNames.has(normalize(s.name))).map((s) => ({
    name: s.name,
    preset_key: s.key,
    area: s.area,
    positions: s.positions,
    sort_order: next++,
  }));
  if (rows.length === 0) return 0;
  const { error } = await supabase.from("scouting_criteria").insert(rows);
  if (error) throw new Error(error.message);
  revalidateScouting();
  return rows.length;
}

export async function moveScoutingCriterion(id: string, direction: "up" | "down") {
  const { supabase } = await requireCoach();
  const criteria = await loadCriteria(supabase);
  const updates = reorderCriteria(criteria, id, direction);
  const current = new Map(criteria.map((c) => [c.id, c.sortOrder]));
  for (const { id: criterionId, sortOrder } of updates) {
    if (current.get(criterionId) === sortOrder) continue;
    const { error } = await supabase.from("scouting_criteria").update({ sort_order: sortOrder }).eq("id", criterionId);
    if (error) throw new Error(error.message);
  }
  revalidateScouting();
}

// Permanently deletes an archived criterion and its scores on every report
// (see delete_scouting_criterion in migration 0064).
export async function deleteScoutingCriterion(id: string) {
  const { supabase } = await requireCoach();
  const { error } = await supabase.rpc("delete_scouting_criterion", { p_id: id });
  if (error) throw new Error(error.message);
  revalidateScouting();
}

// Archived criteria stop appearing on new reports but keep their scores on
// old ones. Restoring puts the criterion back at the end of the list.
export async function setScoutingCriterionArchived(id: string, archived: boolean) {
  const { supabase } = await requireCoach();
  let sortOrder: number | undefined;
  if (!archived) {
    const criteria = await loadCriteria(supabase);
    sortOrder = criteria.filter((c) => !c.archivedAt).reduce((max, c) => Math.max(max, c.sortOrder), -1) + 1;
  }
  const { error } = await supabase
    .from("scouting_criteria")
    .update({ archived_at: archived ? new Date().toISOString() : null, ...(sortOrder != null ? { sort_order: sortOrder } : {}) })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidateScouting();
}
