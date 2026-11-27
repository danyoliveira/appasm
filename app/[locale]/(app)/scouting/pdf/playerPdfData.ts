// Turns an observed player's data into the ready-made strings and numbers the
// PDF lays out. Pure (translation passed in), so it's testable.
import {
  CRITERION_AREAS,
  areaAverages,
  criterionAverages,
  criterionLabel,
  sortCriteria,
  sortReportsNewestFirst,
  summarizeReports,
  type PlayerStatus,
  type ScoutingCriterion,
  type ScoutingPlayer,
  type ScoutingReport,
} from "@/lib/scouting";
import type { PlayerPdfData } from "./ScoutingPlayerPdf";
import { normalize } from "@/lib/text";
import { RECOMMENDATION_COLORS, STATUS_COLORS, formatPdfDay, formatPdfShortDay } from "./pdfShared";

export interface PlayerPdfInput {
  player: ScoutingPlayer;
  reports: ScoutingReport[];
  criteria: ScoutingCriterion[];
  age: number | null;
  nationality: string | null;
  // undefined = not the coach (the status isn't shown at all).
  status?: PlayerStatus | null;
}

type Translate = (key: string, values?: Record<string, string | number>) => string;

export function buildPlayerPdfData(input: PlayerPdfInput, t: Translate, locale: string): Omit<PlayerPdfData, "photo"> {
  const { player, criteria } = input;
  const reports = sortReportsNewestFirst(input.reports);
  const summary = summarizeReports(reports);
  const label = (c: ScoutingCriterion) => criterionLabel(c, (k) => t(k));
  const areaTitle = (area: (typeof CRITERION_AREAS)[number] | null) => (area ? t(`scoutingArea_${area}`) : t("scoutingAreaNone"));

  const areas = areaAverages(reports, criteria);
  const averages = criterionAverages(reports, criteria);
  const radar =
    areas.length >= 3
      ? { title: t("scoutingRadarTitle"), axes: areas.map((a) => ({ label: areaTitle(a.area), value: a.average })) }
      : averages.length >= 3
        ? { title: t("scoutingRadarCriteriaTitle"), axes: averages.map((a) => ({ label: label(a.criterion), value: a.average })) }
        : null;

  const areaGroups = [...CRITERION_AREAS, null]
    .filter((area) => averages.some((a) => a.criterion.area === area))
    .map((area) => {
      const title = areaTitle(area);
      const inArea = averages.filter((a) => a.criterion.area === area);
      return {
        title,
        average: areas.find((a) => a.area === area)?.average ?? null,
        // A criterion named like its own area ("Técnico" under Técnico) would
        // just repeat the area's line — the area line already says it.
        items: inArea
          .filter((a) => normalize(label(a.criterion).trim()) !== normalize(title.trim()))
          .map((a) => ({ label: label(a.criterion), average: a.average, count: t("scoutingReportsCount", { count: a.count }) })),
      };
    });

  const recommendationPill = (r: ScoutingReport) => ({
    label: t(`scoutingRecommendation_${r.recommendation}`),
    colors: RECOMMENDATION_COLORS[r.recommendation],
  });

  const tiles: PlayerPdfData["tiles"] = [
    { label: t("scoutingStatReports"), value: String(summary.reportCount) },
    {
      label: t("scoutingStatAverage"),
      value: summary.averageOverall != null ? summary.averageOverall.toFixed(1) : "–",
      dots: summary.averageOverall,
    },
    summary.latestRecommendation
      ? {
          label: t("scoutingLatestRecommendation"),
          pill: {
            label: t(`scoutingRecommendation_${summary.latestRecommendation}`),
            colors: RECOMMENDATION_COLORS[summary.latestRecommendation],
          },
        }
      : { label: t("scoutingLatestRecommendation"), value: "–" },
  ];
  if (input.status !== undefined) {
    tiles.push(
      input.status
        ? {
            label: t("scoutingStatusLabel"),
            pill: { label: t(`scoutingStatus_${input.status}`), colors: STATUS_COLORS[input.status] },
          }
        : { label: t("scoutingStatusLabel"), value: t("scoutingStatusNone") },
    );
  }

  const [latest, ...previous] = reports;
  const typeLabel = (r: ScoutingReport) => t(`scoutingReportType_${r.reportType}`);

  return {
    name: player.name,
    factsLine: [
      player.position ? t(`detailedPosition_${player.position}`) : null,
      input.age != null ? t("scoutingAgeShort", { age: input.age }) : null,
      player.preferredFoot ? t(`preferredFootShort_${player.preferredFoot}`) : null,
    ]
      .filter(Boolean)
      .join("  ·  "),
    clubLine: [player.clubName, input.nationality].filter(Boolean).join("  ·  "),
    tiles,
    radar,
    areaGroups,
    latest: latest
      ? {
          heading: [formatPdfDay(latest.observedOn, locale), typeLabel(latest), latest.matchLabel].filter(Boolean).join("  ·  "),
          context: [
            latest.competition,
            latest.viewing ? t(`scoutingViewing_${latest.viewing}`) : null,
            latest.minutesWatched != null ? t("scoutingMinutesShort", { minutes: latest.minutesWatched }) : null,
            latest.positionPlayed ? t(`detailedPosition_${latest.positionPlayed}`) : null,
            latest.clubName,
          ]
            .filter(Boolean)
            .join("  ·  "),
          overall: latest.overallRating,
          recommendation: recommendationPill(latest),
          ratings: sortCriteria(criteria)
            .filter((c) => latest.ratings[c.id] != null)
            .map((c) => ({ label: label(c), value: latest.ratings[c.id] })),
          strengths: latest.strengths,
          weaknesses: latest.weaknesses,
          summary: latest.summary,
        }
      : null,
    previous: previous.map((r) => ({
      date: formatPdfShortDay(r.observedOn, locale),
      type: typeLabel(r),
      match: r.matchLabel ?? r.competition ?? "–",
      overall: r.overallRating,
      recommendation: recommendationPill(r),
    })),
  };
}
