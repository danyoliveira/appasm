// Scouting: players the coach has watched and the short reports written
// about them. Pure helpers only (shared by server pages, actions and client
// components) — no Supabase calls here.

import { DETAILED_POSITIONS, PREFERRED_FEET, type DetailedPosition, type PreferredFoot } from "@/app/[locale]/(app)/club/playerProfile";

export const RECOMMENDATIONS = ["sign", "follow", "review", "discard"] as const;
export type Recommendation = (typeof RECOMMENDATIONS)[number];

export const REPORT_TYPES = ["general", "match"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export const VIEWINGS = ["live", "video"] as const;
export type Viewing = (typeof VIEWINGS)[number];

export const POSITION_GROUPS = ["goalkeeper", "defender", "midfielder", "attacker"] as const;
export type PositionGroup = (typeof POSITION_GROUPS)[number];

// What a brand-new scouting section starts with; the coach renames, adds,
// reorders or archives from there.
export const DEFAULT_CRITERIA = ["Técnico", "Tático", "Físico", "Mental"];

export const MAX_VIDEO_LINKS = 10;

export interface ScoutingPlayer {
  id: string;
  apiPlayerId: number | null;
  name: string;
  photoUrl: string | null;
  birthDate: string | null;
  nationality: string | null;
  position: DetailedPosition | null;
  preferredFoot: PreferredFoot | null;
  // API-Football club id; null for a club typed by hand.
  clubId: number | null;
  clubName: string | null;
  clubLogo: string | null;
  createdAt: string;
}

// A club as the pickers hand it over.
export interface ClubRef {
  id: number | null;
  name: string;
  logo: string | null;
}

export interface ScoutingCriterion {
  id: string;
  name: string;
  sortOrder: number;
  archivedAt: string | null;
}

export interface ScoutingReport {
  id: string;
  playerId: string;
  stintId: string | null;
  reportType: ReportType;
  observedOn: string;
  // Match reports only (all optional).
  matchLabel: string | null;
  competition: string | null;
  viewing: Viewing | null;
  minutesWatched: number | null;
  positionPlayed: DetailedPosition | null;
  // The player's club when the report was written.
  clubId: number | null;
  clubName: string | null;
  clubLogo: string | null;
  overallRating: number;
  recommendation: Recommendation;
  ratings: Record<string, number>;
  strengths: string | null;
  weaknesses: string | null;
  summary: string | null;
  videoLinks: string[];
  createdAt: string;
  updatedAt: string;
}

export const SCOUTING_PLAYER_COLUMNS =
  "id, api_player_id, name, photo_url, birth_date, nationality, position, preferred_foot, club_id, club_name, club_logo, created_at";

export const SCOUTING_REPORT_COLUMNS =
  "id, scouting_player_id, stint_id, report_type, observed_on, match_label, competition, viewing, minutes_watched, position_played, club_id, club_name, club_logo, overall_rating, recommendation, ratings, strengths, weaknesses, summary, video_links, created_at, updated_at";

export const SCOUTING_CRITERIA_COLUMNS = "id, name, sort_order, archived_at";

export interface ScoutingPlayerRow {
  id: string;
  api_player_id: number | null;
  name: string;
  photo_url: string | null;
  birth_date: string | null;
  nationality: string | null;
  position: string | null;
  preferred_foot: string | null;
  club_id: number | null;
  club_name: string | null;
  club_logo: string | null;
  created_at: string;
}

export interface ScoutingReportRow {
  id: string;
  scouting_player_id: string;
  stint_id: string | null;
  report_type: string;
  observed_on: string;
  match_label: string | null;
  competition: string | null;
  viewing: string | null;
  minutes_watched: number | null;
  position_played: string | null;
  club_id: number | null;
  club_name: string | null;
  club_logo: string | null;
  overall_rating: number;
  recommendation: string;
  ratings: unknown;
  strengths: string | null;
  weaknesses: string | null;
  summary: string | null;
  video_links: string[] | null;
  created_at: string;
  updated_at: string;
}

export interface ScoutingCriterionRow {
  id: string;
  name: string;
  sort_order: number;
  archived_at: string | null;
}

export function isDetailedPositionKey(value: unknown): value is DetailedPosition {
  return typeof value === "string" && (DETAILED_POSITIONS as readonly string[]).includes(value);
}

export function isPreferredFootKey(value: unknown): value is PreferredFoot {
  return typeof value === "string" && (PREFERRED_FEET as readonly string[]).includes(value);
}

export function isRecommendation(value: unknown): value is Recommendation {
  return typeof value === "string" && (RECOMMENDATIONS as readonly string[]).includes(value);
}

export function rowToScoutingPlayer(row: ScoutingPlayerRow): ScoutingPlayer {
  return {
    id: row.id,
    apiPlayerId: row.api_player_id,
    name: row.name,
    photoUrl: row.photo_url,
    birthDate: row.birth_date,
    nationality: row.nationality,
    position: isDetailedPositionKey(row.position) ? row.position : null,
    preferredFoot: isPreferredFootKey(row.preferred_foot) ? row.preferred_foot : null,
    clubId: row.club_id,
    clubName: row.club_name,
    clubLogo: row.club_logo,
    createdAt: row.created_at,
  };
}

export function rowToScoutingReport(row: ScoutingReportRow): ScoutingReport {
  return {
    id: row.id,
    playerId: row.scouting_player_id,
    stintId: row.stint_id,
    reportType: row.report_type === "match" ? "match" : "general",
    observedOn: row.observed_on,
    matchLabel: row.match_label,
    competition: row.competition,
    viewing: row.viewing === "video" || row.viewing === "live" ? row.viewing : null,
    minutesWatched: row.minutes_watched,
    positionPlayed: isDetailedPositionKey(row.position_played) ? row.position_played : null,
    clubId: row.club_id,
    clubName: row.club_name,
    clubLogo: row.club_logo,
    overallRating: row.overall_rating,
    recommendation: isRecommendation(row.recommendation) ? row.recommendation : "review",
    ratings: parseRatings(row.ratings),
    strengths: row.strengths,
    weaknesses: row.weaknesses,
    summary: row.summary,
    videoLinks: row.video_links ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function rowToScoutingCriterion(row: ScoutingCriterionRow): ScoutingCriterion {
  return { id: row.id, name: row.name, sortOrder: row.sort_order, archivedAt: row.archived_at };
}

function isScore(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5;
}

// The stored { criterionId: score } object, dropping anything malformed.
export function parseRatings(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [id, score] of Object.entries(raw as Record<string, unknown>)) {
    if (isScore(score)) out[id] = score;
  }
  return out;
}

// What the form sends, limited to criteria that exist (archived ones
// included, so editing an old report doesn't lose its scores).
export function cleanRatings(raw: Record<string, unknown>, validIds: Iterable<string>): Record<string, number> {
  const valid = new Set(validIds);
  const parsed = parseRatings(raw);
  return Object.fromEntries(Object.entries(parsed).filter(([id]) => valid.has(id)));
}

// http(s) links only, trimmed, without duplicates, capped.
export function cleanVideoLinks(links: string[]): string[] {
  const out: string[] = [];
  for (const link of links) {
    const value = link.trim();
    if (!value || out.includes(value)) continue;
    try {
      const url = new URL(value);
      if (url.protocol !== "http:" && url.protocol !== "https:") continue;
    } catch {
      continue;
    }
    out.push(value);
    if (out.length >= MAX_VIDEO_LINKS) break;
  }
  return out;
}

export interface MatchContext {
  matchLabel: string | null;
  competition: string | null;
  viewing: Viewing | null;
  minutesWatched: number | null;
  positionPlayed: DetailedPosition | null;
}

// A general report has no match details at all; a match report keeps
// whatever was filled in (every field is optional).
export function matchContextFor(reportType: ReportType, context: MatchContext): MatchContext {
  if (reportType === "general") {
    return { matchLabel: null, competition: null, viewing: null, minutesWatched: null, positionPlayed: null };
  }
  return context;
}

export function positionGroup(position: DetailedPosition | null): PositionGroup | null {
  if (!position) return null;
  if (position === "goalkeeper") return "goalkeeper";
  if (position === "right_back" || position === "centre_back" || position === "left_back") return "defender";
  if (position === "defensive_mid" || position === "central_mid" || position === "attacking_mid") return "midfielder";
  return "attacker";
}

// API-Football only has the broad position ("Goalkeeper", "Defender"…);
// the goalkeeper is the one that maps to a single detailed position.
export function detailedPositionFromApi(apiPosition: string | null | undefined): DetailedPosition | null {
  return apiPosition === "Goalkeeper" || apiPosition === "G" ? "goalkeeper" : null;
}

// Newest first: by the day watched, then by when the report was written.
export function sortReportsNewestFirst(reports: ScoutingReport[]): ScoutingReport[] {
  return [...reports].sort(
    (a, b) => b.observedOn.localeCompare(a.observedOn) || b.createdAt.localeCompare(a.createdAt),
  );
}

export function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

export interface ScoutingSummary {
  reportCount: number;
  averageOverall: number | null;
  lastObservedOn: string | null;
  // From the most recent report — the coach's current opinion.
  latestRecommendation: Recommendation | null;
  latestOverall: number | null;
}

export function summarizeReports(reports: ScoutingReport[]): ScoutingSummary {
  const sorted = sortReportsNewestFirst(reports);
  const latest = sorted[0];
  return {
    reportCount: reports.length,
    averageOverall: average(reports.map((r) => r.overallRating)),
    lastObservedOn: latest?.observedOn ?? null,
    latestRecommendation: latest?.recommendation ?? null,
    latestOverall: latest?.overallRating ?? null,
  };
}

export interface CriterionAverage {
  criterion: ScoutingCriterion;
  average: number;
  count: number;
}

// Average per criterion across every report that rated it, in the coach's
// order; archived criteria only show up if some report rated them.
export function criterionAverages(reports: ScoutingReport[], criteria: ScoutingCriterion[]): CriterionAverage[] {
  const out: CriterionAverage[] = [];
  for (const criterion of sortCriteria(criteria)) {
    const scores = reports.map((r) => r.ratings[criterion.id]).filter(isScore);
    const avg = average(scores);
    if (avg != null) out.push({ criterion, average: avg, count: scores.length });
  }
  return out;
}

export function sortCriteria(criteria: ScoutingCriterion[]): ScoutingCriterion[] {
  return [...criteria].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

// Swaps a criterion with its neighbour; returns the new sort_order for every
// active criterion (renumbered 0..n-1 so gaps/duplicates heal themselves).
export function reorderCriteria(
  criteria: ScoutingCriterion[],
  id: string,
  direction: "up" | "down",
): { id: string; sortOrder: number }[] {
  const active = sortCriteria(criteria.filter((c) => !c.archivedAt));
  const index = active.findIndex((c) => c.id === id);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index !== -1 && target >= 0 && target < active.length) {
    [active[index], active[target]] = [active[target], active[index]];
  }
  return active.map((c, i) => ({ id: c.id, sortOrder: i }));
}

// The football season a date falls in, the way API-Football numbers it
// (2026/27 → 2026): a new season starts in July.
export function seasonForDate(date: Date): number {
  return date.getUTCMonth() >= 6 ? date.getUTCFullYear() : date.getUTCFullYear() - 1;
}

export interface SeasonTeam {
  id: number;
  name: string;
  logo: string | null;
  minutes: number;
}

export interface TransferIn {
  date: string;
  team: { id: number; name: string; logo: string | null };
}

// A player's current club from API-Football data: a transfer since the start
// of the season the stats are from (summer window included) wins — the
// player moved there; otherwise the club where they've played the most
// minutes that season; failing both, wherever their last transfer took them.
export function pickCurrentClub(
  seasonTeams: SeasonTeam[],
  statsSeason: number | null,
  transfers: TransferIn[],
): ClubRef | null {
  const valid = transfers.filter((t) => /^\d{4}-\d{2}-\d{2}/.test(t.date) && t.team?.id && t.team.name);
  const latest = [...valid].sort((a, b) => b.date.localeCompare(a.date))[0];
  const toRef = (team: { id: number; name: string; logo: string | null }): ClubRef => ({
    id: team.id,
    name: team.name,
    logo: team.logo || null,
  });

  if (latest && statsSeason != null && latest.date >= `${statsSeason}-06-01`) return toRef(latest.team);
  const main = [...seasonTeams].filter((t) => t.id && t.name).sort((a, b) => b.minutes - a.minutes)[0];
  if (main) return toRef(main);
  return latest ? toRef(latest.team) : null;
}
