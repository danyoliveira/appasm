import "server-only";
import type { Country } from "@/lib/api-football/client";
import { buildFlagResolver, localizedNationality } from "@/lib/api-football/flags";
import { ageFromBirthDate } from "@/lib/manualPlayers";
import {
  defaultTracking,
  positionGroup,
  summarizeReports,
  type PlayerTracking,
  type ScoutingPlayer,
  type ScoutingReport,
} from "@/lib/scouting";
import type { ScoutingListRow } from "./ScoutingList";

// One summary row per observed player — shared by the list, the board and
// the shortlist. `tracking` is only passed for the coach; everyone else gets
// rows without a status.
export function buildScoutingRows(
  players: ScoutingPlayer[],
  reports: ScoutingReport[],
  countries: Country[],
  locale: string,
  tracking: Map<string, PlayerTracking> | null,
): ScoutingListRow[] {
  const resolveFlagUrl = buildFlagResolver(countries);
  const reportsByPlayer = new Map<string, ScoutingReport[]>();
  for (const report of reports) {
    const list = reportsByPlayer.get(report.playerId) ?? [];
    list.push(report);
    reportsByPlayer.set(report.playerId, list);
  }

  return players.map((p) => {
    const summary = summarizeReports(reportsByPlayer.get(p.id) ?? []);
    return {
      id: p.id,
      name: p.name,
      photoUrl: p.photoUrl,
      age: ageFromBirthDate(p.birthDate),
      flagUrl: resolveFlagUrl(p.nationality),
      nationalityLabel: localizedNationality(countries, p.nationality, locale),
      clubName: p.clubName,
      clubLogo: p.clubLogo,
      position: p.position,
      group: positionGroup(p.position),
      reportCount: summary.reportCount,
      averageOverall: summary.averageOverall,
      latestRecommendation: summary.latestRecommendation,
      lastObservedOn: summary.lastObservedOn,
      createdAt: p.createdAt,
      tracking: tracking ? (tracking.get(p.id) ?? defaultTracking(p.id)) : null,
    };
  });
}
