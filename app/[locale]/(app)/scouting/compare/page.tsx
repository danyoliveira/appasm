import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import Icon from "@/components/Icon";
import TeamCrest from "@/components/TeamCrest";
import { createClient } from "@/lib/supabase/server";
import { ageFromBirthDate } from "@/lib/manualPlayers";
import {
  MAX_COMPARE,
  compareAssessments,
  criterionLabel,
  defaultTracking,
  parseCompareIds,
  summarizeReports,
  type CompareRow,
} from "@/lib/scouting";
import {
  loadScoutingCriteria,
  loadScoutingOverview,
  loadScoutingPlayer,
  loadScoutingTracking,
} from "@/lib/scoutingServer";
import BackLink from "../../BackLink";
import { ScoutingCompareRadar } from "../[playerId]/ScoutingCharts";
import {
  COMPARE_COLORS_CLASS,
  RecommendationBadge,
  StatusBadge,
  compareColor,
  formatDay,
  formatRating,
} from "../scoutingUi";
import AddToCompare from "./AddToCompare";

// Two or three observed players side by side: who they are, their averages
// (radar + table, best value per row highlighted) and their latest verdict.
// Everyone can compare; only the coach also sees each player's status.
export default async function ScoutingComparePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ ids?: string | string[] }>;
}) {
  const { locale } = await params;
  const { ids: rawIds } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("dashboard");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  const isCoach = profile?.role === "coach";

  const ids = parseCompareIds(rawIds);
  const [loaded, criteria, overview, tracking] = await Promise.all([
    Promise.all(ids.map((id) => loadScoutingPlayer(supabase, id))),
    loadScoutingCriteria(supabase),
    loadScoutingOverview(supabase),
    isCoach ? loadScoutingTracking(supabase).catch(() => new Map()) : Promise.resolve(null),
  ]);
  const players = loaded.filter((p): p is NonNullable<typeof p> => p != null);
  const currentIds = players.map((p) => p.player.id);
  const addOptions = overview.players
    .filter((p) => !currentIds.includes(p.id))
    .map((p) => ({ id: p.id, name: p.name }))
    .sort((a, b) => a.name.localeCompare(b.name, locale));

  const header = (
    <>
      <BackLink href="/scouting" label={t("scoutingPageTitle")} />
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("scoutingCompareTitle")}</h1>
        {players.length < MAX_COMPARE && addOptions.length > 0 && (
          <AddToCompare currentIds={currentIds} options={addOptions} />
        )}
      </div>
    </>
  );

  if (players.length < 2) {
    return (
      <div>
        {header}
        <p className="mt-6 rounded-2xl border border-dashed border-border bg-surface p-6 text-center text-sm text-muted">
          {t("scoutingCompareNeedTwo")}
        </p>
      </div>
    );
  }

  const summaries = players.map((p) => summarizeReports(p.reports));
  const { areas, criteria: criteriaRows } = compareAssessments(players, criteria);
  const areaLabel = (area: (typeof areas)[number]["key"]) => (area ? t(`scoutingArea_${area}`) : t("scoutingAreaNone"));
  const label = (c: (typeof criteriaRows)[number]["key"]) => criterionLabel(c, (k) => t(k));

  // Radar axes: areas every player has a score in (3+), else criteria.
  const completeAreas = areas.filter((r) => r.values.every((v) => v != null));
  const completeCriteria = criteriaRows.filter((r) => r.values.every((v) => v != null));
  const radar =
    completeAreas.length >= 3
      ? { title: t("scoutingRadarTitle"), axes: completeAreas.map((r) => ({ key: r.key ?? "none", label: areaLabel(r.key) })), rows: completeAreas }
      : completeCriteria.length >= 3
        ? { title: t("scoutingRadarCriteriaTitle"), axes: completeCriteria.map((r) => ({ key: r.key.id, label: label(r.key) })), rows: completeCriteria }
        : null;
  const series = players.map((p, i) => ({
    name: p.player.name,
    color: compareColor(i),
    values: radar ? radar.rows.map((r) => r.values[i] as number) : [],
  }));

  const cols = players.length;
  const gridStyle = { gridTemplateColumns: `minmax(8rem, 1fr) repeat(${cols}, minmax(9rem, 1fr))` };
  const removeHref = (id: string) => `/scouting/compare?ids=${currentIds.filter((x) => x !== id).join(",")}`;

  const factRow = (title: string, cells: React.ReactNode[]) => (
    <div className="contents">
      <div className="border-t border-border py-2 pr-3 text-xs text-muted">{title}</div>
      {cells.map((cell, i) => (
        <div key={i} className="border-t border-border px-2 py-2 text-sm">
          {cell}
        </div>
      ))}
    </div>
  );

  function scoreRows<K>(rows: CompareRow<K>[], name: (key: K) => string, rowKey: (key: K) => string) {
    return rows.map((row) => (
      <div key={rowKey(row.key)} className="contents">
        <div className="truncate border-t border-border py-2 pr-3 text-sm">{name(row.key)}</div>
        {row.values.map((v, i) => {
          const best = row.best.includes(i);
          return (
            <div
              key={i}
              className={`border-t border-border px-2 py-2 text-sm tabular-nums ${best ? "bg-accent/10 font-semibold" : ""}`}
            >
              {v == null ? <span className="text-muted">–</span> : formatRating(v, locale)}
              {best && <span className="sr-only"> ({t("scoutingCompareBest")})</span>}
            </div>
          );
        })}
      </div>
    ));
  }

  return (
    <div className={COMPARE_COLORS_CLASS}>
      {header}

      <div className="-mx-6 mt-6 overflow-x-auto px-6 md:mx-0 md:px-0">
        <div className="min-w-fit rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
          {/* Who */}
          <div className="grid items-end gap-x-0" style={gridStyle}>
            <div />
            {players.map(({ player }, i) => (
              <div key={player.id} className="px-2 pb-3">
                <div className="flex items-start gap-2">
                  <span className="mt-1 h-3 w-3 shrink-0 rounded-full" style={{ background: compareColor(i) }} aria-hidden />
                  <div className="min-w-0 flex-1">
                    {player.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={player.photoUrl} alt="" className="h-12 w-12 rounded-full object-cover ring-1 ring-border" />
                    ) : (
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-border text-muted">
                        <Icon name="user" className="h-5 w-5" />
                      </span>
                    )}
                    <Link href={`/scouting/${player.id}`} className="mt-1.5 block truncate text-sm font-semibold hover:underline">
                      {player.name}
                    </Link>
                    {player.clubName && (
                      <span className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted">
                        <TeamCrest logo={player.clubLogo} className="h-3.5 w-3.5" />
                        {player.clubName}
                      </span>
                    )}
                  </div>
                  <Link
                    href={removeHref(player.id)}
                    aria-label={`${t("scoutingCompareRemove")} ${player.name}`}
                    title={t("scoutingCompareRemove")}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted hover:bg-background hover:text-foreground"
                  >
                    <Icon name="x" className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}

            {factRow(t("scoutingStatAge"), players.map(({ player }) => ageFromBirthDate(player.birthDate) ?? "–"))}
            {factRow(
              t("manualPlayerPositionLabel"),
              players.map(({ player }) => (player.position ? t(`detailedPosition_${player.position}`) : "–")),
            )}
            {factRow(
              t("preferredFootShortLabel"),
              players.map(({ player }) => (player.preferredFoot ? t(`preferredFoot_${player.preferredFoot}`) : "–")),
            )}
            {factRow(t("scoutingStatReports"), summaries.map((s) => s.reportCount))}
            {factRow(
              t("scoutingStatAverage"),
              summaries.map((s, i) => (
                <span key={i} className="font-semibold tabular-nums">
                  {formatRating(s.averageOverall, locale)}
                </span>
              )),
            )}
            {factRow(
              t("scoutingLatestRecommendation"),
              summaries.map((s, i) =>
                s.latestRecommendation ? <RecommendationBadge key={i} value={s.latestRecommendation} size="xs" /> : "–",
              ),
            )}
            {factRow(
              t("scoutingCompareLastReport"),
              summaries.map((s) => (s.lastObservedOn ? formatDay(s.lastObservedOn, locale) : "–")),
            )}
            {tracking &&
              factRow(
                t("scoutingStatusLabel"),
                players.map(({ player }) => (
                  <StatusBadge
                    key={player.id}
                    value={(tracking.get(player.id) ?? defaultTracking(player.id)).status}
                    size="xs"
                  />
                )),
              )}
          </div>
        </div>
      </div>

      {radar && (
        <section className="mt-6 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">{radar.title}</h2>
          <div className="mt-3">
            <ScoutingCompareRadar axes={radar.axes} series={series} />
          </div>
        </section>
      )}

      {(areas.length > 0 || criteriaRows.length > 0) && (
        <div className="-mx-6 mt-6 overflow-x-auto px-6 md:mx-0 md:px-0">
          <section className="min-w-fit rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
            <p className="mb-2 text-xs text-muted">{t("scoutingCompareTableHint")}</p>
            {areas.length > 0 && (
              <div className="grid" style={gridStyle}>
                <div className="pb-1 text-xs font-semibold uppercase tracking-wide text-muted">{t("scoutingCompareAreas")}</div>
                {players.map(({ player }, i) => (
                  <div key={player.id} className="flex items-center gap-1.5 truncate px-2 pb-1 text-xs font-medium">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: compareColor(i) }} aria-hidden />
                    <span className="truncate">{player.name}</span>
                  </div>
                ))}
                {scoreRows(areas, areaLabel, (k) => k ?? "none")}
              </div>
            )}
            {criteriaRows.length > 0 && (
              <div className={`grid ${areas.length > 0 ? "mt-6" : ""}`} style={gridStyle}>
                <div className="pb-1 text-xs font-semibold uppercase tracking-wide text-muted">{t("scoutingCriteriaTitle")}</div>
                {players.map(({ player }, i) => (
                  <div key={player.id} className="flex items-center gap-1.5 truncate px-2 pb-1 text-xs font-medium">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: compareColor(i) }} aria-hidden />
                    <span className="truncate">{player.name}</span>
                  </div>
                ))}
                {scoreRows(criteriaRows, label, (k) => k.id)}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
