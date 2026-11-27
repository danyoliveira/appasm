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

export const CRITERION_AREAS = ["technical", "tactical", "physical", "mental"] as const;
export type CriterionArea = (typeof CRITERION_AREAS)[number];

// What a brand-new scouting section starts with: one criterion per area. The
// coach renames, adds (or loads SUGGESTED_CRITERIA), reorders or archives.
export const DEFAULT_CRITERIA: { key: string; name: string; area: CriterionArea }[] = [
  { key: "technical", name: "Técnico", area: "technical" },
  { key: "tactical", name: "Tático", area: "tactical" },
  { key: "physical", name: "Físico", area: "physical" },
  { key: "mental", name: "Mental", area: "mental" },
];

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
  // Set for criteria that come from the app: the name is shown translated
  // (scoutingPreset_<key>). Null once the coach renames it.
  presetKey: string | null;
  // null = "Geral" (no particular area).
  area: CriterionArea | null;
  // Position groups it's rated for; empty = every position.
  positions: PositionGroup[];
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

export const SCOUTING_CRITERIA_COLUMNS = "id, name, preset_key, area, positions, sort_order, archived_at";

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
  preset_key: string | null;
  area: string | null;
  positions: string[] | null;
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
  return {
    id: row.id,
    name: row.name,
    presetKey: isPresetKey(row.preset_key) ? row.preset_key : null,
    area: isCriterionArea(row.area) ? row.area : null,
    positions: cleanPositions(row.positions),
    sortOrder: row.sort_order,
    archivedAt: row.archived_at,
  };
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

// Areas in their fixed order, criteria without an area last; the coach's own
// order inside each area.
export function sortCriteria(criteria: ScoutingCriterion[]): ScoutingCriterion[] {
  const areaIndex = (c: ScoutingCriterion) => (c.area ? CRITERION_AREAS.indexOf(c.area) : CRITERION_AREAS.length);
  return [...criteria].sort(
    (a, b) => areaIndex(a) - areaIndex(b) || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
  );
}

// Swaps a criterion with its neighbour in the same area; returns the new
// sort_order for every active criterion (renumbered 0..n-1 so gaps and
// duplicates heal themselves).
export function reorderCriteria(
  criteria: ScoutingCriterion[],
  id: string,
  direction: "up" | "down",
): { id: string; sortOrder: number }[] {
  const active = sortCriteria(criteria.filter((c) => !c.archivedAt));
  const index = active.findIndex((c) => c.id === id);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index !== -1 && target >= 0 && target < active.length && active[target].area === active[index].area) {
    [active[index], active[target]] = [active[target], active[index]];
  }
  return active.map((c, i) => ({ id: c.id, sortOrder: i }));
}

// Whether a criterion is rated for a player in this position group (no
// positions set = every position; no known position = show everything).
export function criterionAppliesTo(criterion: ScoutingCriterion, group: PositionGroup | null): boolean {
  return criterion.positions.length === 0 || group == null || criterion.positions.includes(group);
}

export interface AreaAverage {
  area: CriterionArea | null;
  average: number;
  count: number;
}

// Average of every score given in each area, across all reports, in the
// fixed area order (areas with no scores left out).
export function areaAverages(reports: ScoutingReport[], criteria: ScoutingCriterion[]): AreaAverage[] {
  const scoresByArea = new Map<CriterionArea | null, number[]>();
  const byId = new Map(criteria.map((c) => [c.id, c]));
  for (const report of reports) {
    for (const [id, score] of Object.entries(report.ratings)) {
      const criterion = byId.get(id);
      if (!criterion || !isScore(score)) continue;
      const list = scoresByArea.get(criterion.area) ?? [];
      list.push(score);
      scoresByArea.set(criterion.area, list);
    }
  }
  const order: (CriterionArea | null)[] = [...CRITERION_AREAS, null];
  return order
    .filter((area) => scoresByArea.has(area))
    .map((area) => {
      const scores = scoresByArea.get(area)!;
      return { area, average: average(scores)!, count: scores.length };
    });
}

// Oldest first: the overall rating over time, for the evolution chart.
export function overallTimeline(reports: ScoutingReport[]): { reportId: string; observedOn: string; rating: number }[] {
  return sortReportsNewestFirst(reports)
    .reverse()
    .map((r) => ({ reportId: r.id, observedOn: r.observedOn, rating: r.overallRating }));
}

export interface SuggestedCriterion {
  // Translation key (scoutingPreset_<key>); `name` is the stored fallback.
  key: string;
  name: string;
  area: CriterionArea;
  positions: PositionGroup[];
}

const OUTFIELD: PositionGroup[] = ["defender", "midfielder", "attacker"];

// A starting set the coach can load in one go (only the names they don't
// have yet are added); they're the coach's to rename or archive afterwards.
export const SUGGESTED_CRITERIA: SuggestedCriterion[] = [
  { key: "first_touch", name: "Receção e primeiro toque", area: "technical", positions: OUTFIELD },
  { key: "passing", name: "Passe", area: "technical", positions: OUTFIELD },
  { key: "dribbling", name: "Condução", area: "technical", positions: OUTFIELD },
  { key: "one_v_one", name: "1x1 ofensivo", area: "technical", positions: ["midfielder", "attacker"] },
  { key: "crossing", name: "Cruzamento", area: "technical", positions: ["defender", "attacker"] },
  { key: "finishing", name: "Finalização", area: "technical", positions: ["midfielder", "attacker"] },
  { key: "aerial", name: "Jogo aéreo", area: "technical", positions: ["defender", "attacker"] },
  { key: "shot_stopping", name: "Defesas e reflexos", area: "technical", positions: ["goalkeeper"] },
  { key: "claiming_crosses", name: "Saídas a cruzamentos", area: "technical", positions: ["goalkeeper"] },
  { key: "distribution", name: "Jogo de pés", area: "technical", positions: ["goalkeeper"] },
  { key: "positioning", name: "Posicionamento", area: "tactical", positions: [] },
  { key: "game_reading", name: "Leitura de jogo", area: "tactical", positions: [] },
  { key: "off_ball", name: "Comportamento sem bola", area: "tactical", positions: OUTFIELD },
  { key: "counter_press", name: "Reação à perda", area: "tactical", positions: OUTFIELD },
  { key: "runs_in_behind", name: "Movimentos de rutura", area: "tactical", positions: ["midfielder", "attacker"] },
  { key: "pace", name: "Velocidade", area: "physical", positions: OUTFIELD },
  { key: "stamina", name: "Resistência", area: "physical", positions: OUTFIELD },
  { key: "strength", name: "Força nos duelos", area: "physical", positions: OUTFIELD },
  { key: "agility", name: "Agilidade", area: "physical", positions: [] },
  { key: "concentration", name: "Concentração", area: "mental", positions: [] },
  { key: "decision_making", name: "Tomada de decisão", area: "mental", positions: [] },
  { key: "leadership", name: "Personalidade e liderança", area: "mental", positions: [] },
  { key: "competitiveness", name: "Agressividade competitiva", area: "mental", positions: OUTFIELD },
];

export function cleanPositions(raw: unknown): PositionGroup[] {
  if (!Array.isArray(raw)) return [];
  return POSITION_GROUPS.filter((g) => raw.includes(g));
}

export function isCriterionArea(value: unknown): value is CriterionArea {
  return typeof value === "string" && (CRITERION_AREAS as readonly string[]).includes(value);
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

const PRESET_KEYS = new Set([...DEFAULT_CRITERIA, ...SUGGESTED_CRITERIA].map((c) => c.key));

export function isPresetKey(value: unknown): value is string {
  return typeof value === "string" && PRESET_KEYS.has(value);
}

// --- Decision tracking (coach only) -------------------------------------------

export const PLAYER_STATUSES = ["observed", "following", "priority", "negotiating", "signed", "discarded"] as const;
export type PlayerStatus = (typeof PLAYER_STATUSES)[number];

export function isPlayerStatus(value: unknown): value is PlayerStatus {
  return typeof value === "string" && (PLAYER_STATUSES as readonly string[]).includes(value);
}

export interface PlayerTracking {
  playerId: string;
  // Null = no status yet (no report written so far).
  status: PlayerStatus | null;
  // Null for a player who was never moved (no row yet).
  statusChangedAt: string | null;
  shortlisted: boolean;
  shortlistOrder: number;
}

export const SCOUTING_TRACKING_COLUMNS = "scouting_player_id, status, status_changed_at, shortlisted, shortlist_order";

export interface PlayerTrackingRow {
  scouting_player_id: string;
  status: string | null;
  status_changed_at: string | null;
  shortlisted: boolean;
  shortlist_order: number;
}

export function rowToTracking(row: PlayerTrackingRow): PlayerTracking {
  return {
    playerId: row.scouting_player_id,
    status: isPlayerStatus(row.status) ? row.status : null,
    statusChangedAt: row.status_changed_at,
    shortlisted: row.shortlisted,
    shortlistOrder: row.shortlist_order,
  };
}

// A player with no tracking row yet: no status, not shortlisted.
export function defaultTracking(playerId: string): PlayerTracking {
  return { playerId, status: null, statusChangedAt: null, shortlisted: false, shortlistOrder: 0 };
}

// The status once a new report is saved: a player without one becomes
// "observed"; a status the coach already set is kept.
export function statusAfterNewReport(current: PlayerStatus | null): PlayerStatus {
  return current ?? "observed";
}

export interface ShortlistEntry {
  playerId: string;
  order: number;
  // Players are ranked within their position (shortlist per position).
  position: string | null;
}

// Swaps a shortlisted player with the neighbour in the same position; returns
// every entry's new order (renumbered 0..n-1 within each position).
export function reorderShortlist(
  entries: ShortlistEntry[],
  playerId: string,
  direction: "up" | "down",
): { playerId: string; order: number }[] {
  const target = entries.find((e) => e.playerId === playerId);
  if (!target) return entries.map((e) => ({ playerId: e.playerId, order: e.order }));
  const out: { playerId: string; order: number }[] = [];
  const positions = [...new Set(entries.map((e) => e.position))];
  for (const position of positions) {
    const group = entries
      .filter((e) => e.position === position)
      .sort((a, b) => a.order - b.order || a.playerId.localeCompare(b.playerId));
    if (position === target.position) {
      const i = group.findIndex((e) => e.playerId === playerId);
      const j = direction === "up" ? i - 1 : i + 1;
      if (j >= 0 && j < group.length) [group[i], group[j]] = [group[j], group[i]];
    }
    group.forEach((e, i) => out.push({ playerId: e.playerId, order: i }));
  }
  return out;
}

// --- Comparison ---------------------------------------------------------------

export const MAX_COMPARE = 3;

// "?ids=a,b,c" → up to three distinct player ids (uuids only).
export function parseCompareIds(raw: string | string[] | undefined): string[] {
  const text = Array.isArray(raw) ? raw.join(",") : (raw ?? "");
  const ids = text
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^[0-9a-f-]{36}$/i.test(s));
  return [...new Set(ids)].slice(0, MAX_COMPARE);
}

export interface CompareRow<K> {
  key: K;
  // One value per compared player, in the same order (null = not rated).
  values: (number | null)[];
  // Indexes of the highest value, when 2+ players have one (ties included).
  best: number[];
}

function withBest<K>(key: K, values: (number | null)[]): CompareRow<K> {
  const present = values.filter((v): v is number => v != null);
  if (present.length < 2) return { key, values, best: [] };
  const max = Math.max(...present);
  // Compare at the displayed precision (one decimal), so 3.95 vs 4.0 ties.
  const shown = (v: number) => Math.round(v * 10);
  return { key, values, best: values.flatMap((v, i) => (v != null && shown(v) === shown(max) ? [i] : [])) };
}

// Area and criterion averages side by side for the compared players, in the
// coach's order; only rows that at least one player has a score for.
export function compareAssessments(
  players: { reports: ScoutingReport[] }[],
  criteria: ScoutingCriterion[],
): { areas: CompareRow<CriterionArea | null>[]; criteria: CompareRow<ScoutingCriterion>[] } {
  const perPlayerAreas = players.map((p) => areaAverages(p.reports, criteria));
  const perPlayerCriteria = players.map((p) => criterionAverages(p.reports, criteria));
  const areaOrder: (CriterionArea | null)[] = [...CRITERION_AREAS, null];
  const areas = areaOrder
    .map((area) => withBest(area, perPlayerAreas.map((list) => list.find((a) => a.area === area)?.average ?? null)))
    .filter((row) => row.values.some((v) => v != null));
  const criteriaRows = sortCriteria(criteria)
    .map((c) =>
      withBest(
        c,
        perPlayerCriteria.map((list) => list.find((a) => a.criterion.id === c.id)?.average ?? null),
      ),
    )
    .filter((row) => row.values.some((v) => v != null));
  return { areas, criteria: criteriaRows };
}

// What to call a criterion on screen: the translated preset name, or the
// coach's own name. `translate` is next-intl's t() for "dashboard".
export function criterionLabel(criterion: Pick<ScoutingCriterion, "name" | "presetKey">, translate: (key: string) => string) {
  return criterion.presetKey ? translate(`scoutingPreset_${criterion.presetKey}`) : criterion.name;
}
