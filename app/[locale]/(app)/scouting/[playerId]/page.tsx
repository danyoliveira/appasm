import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import Icon from "@/components/Icon";
import TeamCrest from "@/components/TeamCrest";
import { createClient } from "@/lib/supabase/server";
import { buildFlagResolver, localizedNationality } from "@/lib/api-football/flags";
import { ageFromBirthDate } from "@/lib/manualPlayers";
import {
  CRITERION_AREAS,
  areaAverages,
  criterionAverages,
  criterionLabel,
  defaultTracking,
  overallTimeline,
  summarizeReports,
  type ScoutingCriterion,
  type ScoutingReport,
} from "@/lib/scouting";
import { loadScoutingCriteria, loadScoutingPlayer, loadScoutingTracking } from "@/lib/scoutingServer";
import TrackingControls from "../TrackingControls";
import PlayerPdfButton from "../pdf/PlayerPdfButton";
import BackLink from "../../BackLink";
import { SectionHeading } from "../../OpponentScouting";
import PlayerHero from "../../club/player/[playerId]/PlayerHero";
import { loadCountries } from "../countryOptions";
import ScoutingPlayerButton from "../ScoutingPlayerButton";
import { RatingDots, RecommendationBadge, formatDay, formatRating } from "../scoutingUi";
import ReportActions from "./ReportActions";
import { ScoutingEvolutionChart, ScoutingRadar, type RadarAxis } from "./ScoutingCharts";

// One observed player: who they are, the averages across every report, and
// the reports themselves, newest first.
export default async function ScoutingPlayerPage({
  params,
}: {
  params: Promise<{ locale: Locale; playerId: string }>;
}) {
  const { locale, playerId } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("dashboard");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, data, criteria, { countries, options }] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
    loadScoutingPlayer(supabase, playerId),
    loadScoutingCriteria(supabase),
    loadCountries(),
  ]);
  if (!data) notFound();
  const isCoach = profile?.role === "coach";
  // Status and shortlist are the coach's alone.
  const tracking = isCoach
    ? ((await loadScoutingTracking(supabase).catch(() => new Map())).get(playerId) ?? defaultTracking(playerId))
    : null;
  const { player, reports } = data;

  const summary = summarizeReports(reports);
  const averages = criterionAverages(reports, criteria);
  const areas = areaAverages(reports, criteria);
  const label = (c: ScoutingCriterion) => criterionLabel(c, (k) => t(k));
  const timeline = overallTimeline(reports);
  const areaLabel = (area: (typeof areas)[number]["area"]) => (area ? t(`scoutingArea_${area}`) : t("scoutingAreaNone"));
  // The radar shows areas when 3+ have scores; otherwise each criterion.
  const radarAxes: RadarAxis[] =
    areas.length >= 3
      ? areas.map((a) => ({ key: a.area ?? "none", label: areaLabel(a.area), value: a.average, count: a.count }))
      : averages.map((a) => ({ key: a.criterion.id, label: label(a.criterion), value: a.average, count: a.count }));
  const averagesByArea = [...CRITERION_AREAS, null]
    .map((area) => ({
      area,
      summary: areas.find((a) => a.area === area),
      items: averages.filter((a) => a.criterion.area === area),
    }))
    .filter((g) => g.items.length > 0);
  const age = ageFromBirthDate(player.birthDate);
  const flagUrl = buildFlagResolver(countries)(player.nationality);
  const nationality = localizedNationality(countries, player.nationality, locale);

  return (
    <div>
      <BackLink href="/scouting" label={t("scoutingPageTitle")} />

      <PlayerHero
        clubLogoUrl={player.clubLogo}
        photoUrl={player.photoUrl}
        number={null}
        stats={[
          { label: t("scoutingStatAge"), value: age ?? "–" },
          {
            label: t("manualPlayerPositionLabel"),
            value: player.position ? t(`detailedPositionShort_${player.position}`) : "–",
          },
          { label: t("preferredFootShortLabel"), value: player.preferredFoot ? t(`preferredFoot_${player.preferredFoot}`) : "–" },
          { label: t("scoutingStatReports"), value: summary.reportCount },
          { label: t("scoutingStatAverage"), value: formatRating(summary.averageOverall, locale) },
          {
            label: t("scoutingLatestRecommendation"),
            value: summary.latestRecommendation ? (
              <RecommendationBadge value={summary.latestRecommendation} size="xs" />
            ) : (
              "–"
            ),
            wide: true,
          },
        ]}
      >
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{player.name}</h1>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          {player.clubName && (
            <span className="flex items-center gap-1.5">
              {player.clubLogo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={player.clubLogo} alt="" className="h-4 w-4 object-contain" />
              )}
              {player.clubName}
            </span>
          )}
          {nationality && (
            <span className="flex items-center gap-1.5">
              {flagUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={flagUrl} alt="" className="h-3 w-4 rounded-sm object-cover ring-1 ring-border" />
              )}
              {nationality}
            </span>
          )}
          {player.apiPlayerId == null && (
            <span className="rounded-full bg-background px-2 py-0.5 text-[11px] ring-1 ring-border">
              {t("manualPlayerBadge")}
            </span>
          )}
        </div>
      </PlayerHero>

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        {tracking && (
          <div className="mr-auto">
            <TrackingControls tracking={tracking} />
          </div>
        )}
        <PlayerPdfButton
          input={{
            player,
            reports,
            criteria,
            age,
            nationality,
            // The status goes in the PDF only for the coach.
            ...(tracking ? { status: tracking.status } : {}),
          }}
        />
        {isCoach && (
          <>
            <ScoutingPlayerButton player={player} countries={options} />
            <Link
              href={`/scouting/${player.id}/reports/new`}
              className="flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-foreground shadow-sm transition-opacity hover:opacity-90"
            >
              <Icon name="plus" className="h-3.5 w-3.5" />
              {t("scoutingNewReport")}
            </Link>
          </>
        )}
      </div>

      {reports.length > 0 && (
        <section className="mt-6 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
          <SectionHeading icon="target" title={t("scoutingAssessmentTitle")} />

          <div className="mt-4 grid gap-6 md:grid-cols-2">
            {radarAxes.length >= 3 && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                  {areas.length >= 3 ? t("scoutingRadarTitle") : t("scoutingRadarCriteriaTitle")}
                </h3>
                <div className="mt-2">
                  <ScoutingRadar axes={radarAxes} />
                </div>
              </div>
            )}
            <div className={radarAxes.length >= 3 ? "" : "md:col-span-2"}>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">{t("scoutingEvolutionTitle")}</h3>
              <div className="mt-3">
                <ScoutingEvolutionChart points={timeline} />
              </div>
            </div>
          </div>

          {/* The same numbers as a list — readable without the charts. */}
          {averagesByArea.length > 0 && (
            <div className="mt-6 grid gap-x-8 gap-y-5 border-t border-border pt-5 sm:grid-cols-2">
              {averagesByArea.map(({ area, summary, items }) => (
                <div key={area ?? "none"}>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                      {area ? t(`scoutingArea_${area}`) : t("scoutingAreaNone")}
                    </h3>
                    {summary && <span className="text-sm font-semibold tabular-nums">{formatRating(summary.average, locale)}</span>}
                  </div>
                  <div className="mt-2 space-y-2.5">
                    {items.map(({ criterion, average, count }) => (
                      <div key={criterion.id}>
                        <div className="flex items-baseline justify-between gap-2 text-sm">
                          <span className={`truncate ${criterion.archivedAt ? "text-muted" : ""}`}>{label(criterion)}</span>
                          <span className="shrink-0 tabular-nums">
                            <span className="font-medium">{formatRating(average, locale)}</span>
                            <span className="text-xs text-muted"> · {t("scoutingReportsCount", { count })}</span>
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-border">
                          <div className="h-full rounded-full bg-accent" style={{ width: `${(average / 5) * 100}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="mt-6">
        <SectionHeading icon="clipboard" title={t("scoutingReportsTitle")} count={reports.length} />
        {reports.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-border bg-surface p-6 text-center text-sm text-muted">
            {isCoach ? t("scoutingNoReportsCoach") : t("scoutingNoReportsViewer")}
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {reports.map((report) => (
              <ReportCard
                key={report.id}
                report={report}
                criteria={criteria}
                isCoach={isCoach}
                locale={locale}
                t={t}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function ReportCard({
  report,
  criteria,
  isCoach,
  locale,
  t,
}: {
  report: ScoutingReport;
  criteria: ScoutingCriterion[];
  isCoach: boolean;
  locale: string;
  t: Awaited<ReturnType<typeof getTranslations<"dashboard">>>;
}) {
  // Rated criteria in the coach's order (archived ones too, if rated here).
  const rated = criteria.filter((c) => report.ratings[c.id] != null);
  const context = [
    report.competition,
    report.viewing ? t(`scoutingViewing_${report.viewing}`) : null,
    report.minutesWatched != null ? t("scoutingMinutesShort", { minutes: report.minutesWatched }) : null,
    report.positionPlayed ? t(`detailedPosition_${report.positionPlayed}`) : null,
  ].filter(Boolean);

  return (
    <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold">{formatDay(report.observedOn, locale)}</span>
            <span className="rounded-full bg-background px-2 py-0.5 text-[11px] font-medium text-muted ring-1 ring-border">
              {t(`scoutingReportType_${report.reportType}`)}
            </span>
            {report.matchLabel && <span className="truncate text-sm text-muted">{report.matchLabel}</span>}
          </div>
          {(report.clubName || context.length > 0) && (
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
              {report.clubName && (
                <span className="flex items-center gap-1">
                  <TeamCrest logo={report.clubLogo} className="h-3.5 w-3.5" />
                  {report.clubName}
                </span>
              )}
              {report.clubName && context.length > 0 && <span>·</span>}
              {context.length > 0 && <span>{context.join(" · ")}</span>}
            </p>
          )}
        </div>
        {isCoach && <ReportActions playerId={report.playerId} reportId={report.id} />}
      </header>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2">
          <span className="text-[11px] font-medium uppercase tracking-wide text-muted">{t("scoutingOverallLabel")}</span>
          <RatingDots value={report.overallRating} size="h-3 w-3" />
          <span className="text-sm font-bold tabular-nums">{report.overallRating}</span>
        </div>
        <RecommendationBadge value={report.recommendation} />
      </div>

      {rated.length > 0 && (
        <div className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {rated.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-3 text-sm">
              <span className={`truncate ${c.archivedAt ? "text-muted" : ""}`}>{criterionLabel(c, (k) => t(k))}</span>
              <span className="flex shrink-0 items-center gap-2">
                <RatingDots value={report.ratings[c.id]} />
                <span className="w-3 text-right text-xs font-medium tabular-nums">{report.ratings[c.id]}</span>
              </span>
            </div>
          ))}
        </div>
      )}

      {(report.strengths || report.weaknesses) && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {report.strengths && (
            <div className="rounded-xl bg-green-500/5 p-3 ring-1 ring-green-500/20">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-green-700 dark:text-green-400">
                {t("scoutingStrengthsLabel")}
              </h3>
              <p className="mt-1 whitespace-pre-line text-sm">{report.strengths}</p>
            </div>
          )}
          {report.weaknesses && (
            <div className="rounded-xl bg-red-500/5 p-3 ring-1 ring-red-500/20">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-red-600 dark:text-red-400">
                {t("scoutingWeaknessesLabel")}
              </h3>
              <p className="mt-1 whitespace-pre-line text-sm">{report.weaknesses}</p>
            </div>
          )}
        </div>
      )}

      {report.summary && (
        <div className="mt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">{t("scoutingSummaryLabel")}</h3>
          <p className="mt-1 whitespace-pre-line text-sm">{report.summary}</p>
        </div>
      )}

      {report.videoLinks.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {report.videoLinks.map((url, i) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs text-muted transition-colors hover:border-accent hover:text-foreground"
            >
              <Icon name="video" className="h-3.5 w-3.5" />
              {t("scoutingVideoLinkLabel", { n: i + 1 })}
              <Icon name="external" className="h-3 w-3" />
            </a>
          ))}
        </div>
      )}
    </article>
  );
}
