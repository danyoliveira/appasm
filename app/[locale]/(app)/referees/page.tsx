import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentCompetitions } from "@/lib/api-football/teamStats";
import type { TeamLeague } from "@/lib/api-football/client";
import { loadRefereeTable } from "@/lib/refereeTable";
import { sortRefereeRows, type RefereeSortKey, type RefereeStats } from "@/lib/referee";
import TeamCrest from "@/components/TeamCrest";
import BackLink from "../BackLink";
import { SectionHeading } from "../OpponentScouting";
import RefereeProfile from "../RefereeProfile";
import { leagueLabel } from "../club/fixtureHelpers";

const SORT_KEYS: RefereeSortKey[] = ["games", "yellow", "red", "penalties", "fouls", "last", "name"];

// "2026/27" for a season that spans two years, "2026" otherwise — judged
// from the competition's own current season dates.
function seasonLabel(competition: TeamLeague, year: number): string {
  const current = competition.seasons.find((s) => s.current) ?? competition.seasons[competition.seasons.length - 1];
  const spansYears = current && current.start.slice(0, 4) !== current.end.slice(0, 4);
  return spansYears ? `${year}/${String((year + 1) % 100).padStart(2, "0")}` : String(year);
}

// A value well above the competition's average is worth noticing.
function tone(value: number, average: number | undefined): string {
  if (!average || average === 0) return "";
  if (value >= average * 1.2) return "font-semibold text-red-600 dark:text-red-400";
  if (value <= average * 0.8) return "text-green-700 dark:text-green-400";
  return "";
}

// Every referee of one of the club's competitions — cards, penalties and
// results per game, sortable, with how much data there is behind them.
export default async function RefereesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ league?: string; season?: string; sort?: string; ref?: string }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("dashboard");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: coachProfile } = await supabase
    .from("profiles")
    .select("api_football_team_id")
    .eq("role", "coach")
    .maybeSingle();
  const teamId = coachProfile?.api_football_team_id ?? null;

  const competitions = teamId
    ? await getCurrentCompetitions(teamId)
        .then((c) => c.competitions)
        .catch(() => [] as TeamLeague[])
    : [];

  if (competitions.length === 0) {
    return (
      <div>
        <BackLink href="/dashboard" label={t("navDashboard")} />
        <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">{t("refereesPageTitle")}</h1>
        <p className="mt-6 rounded-2xl border border-dashed border-border bg-surface p-6 text-sm text-muted">
          {t("refereesNoCompetitions")}
        </p>
      </div>
    );
  }

  // Domestic league first: it's where the data is.
  const ordered = [...competitions].sort(
    (a, b) => Number(b.league.type === "League") - Number(a.league.type === "League"),
  );
  const competition = ordered.find((c) => String(c.league.id) === query.league) ?? ordered[0];
  const currentSeason =
    competition.seasons.find((s) => s.current)?.year ?? competition.seasons[competition.seasons.length - 1].year;
  const seasonOptions = [currentSeason, currentSeason - 1];
  const seasonParam = query.season && seasonOptions.includes(Number(query.season)) ? Number(query.season) : "all";
  const seasons = seasonParam === "all" ? seasonOptions : [seasonParam];
  const sort: RefereeSortKey = SORT_KEYS.includes(query.sort as RefereeSortKey)
    ? (query.sort as RefereeSortKey)
    : "games";

  const table = await loadRefereeTable(competition.league.id, seasons, teamId);
  const rows = sortRefereeRows(table.rows, sort);
  const overall = table.overall;
  const showFouls = rows.some((r) => r.stats.foulsPerGame != null);
  const selected = query.ref ? rows.find((r) => r.key === query.ref) : undefined;

  const href = (changes: Record<string, string | null>) => {
    const next: Record<string, string> = {
      league: String(competition.league.id),
      season: String(seasonParam),
      sort,
      ...(query.ref ? { ref: query.ref } : {}),
    };
    for (const [k, v] of Object.entries(changes)) {
      if (v == null) delete next[k];
      else next[k] = v;
    }
    return `/referees?${new URLSearchParams(next).toString()}`;
  };

  const fmt = (n: number) => n.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const pill = (active: boolean) =>
    `flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-colors ${
      active ? "bg-accent/10 font-medium text-accent" : "text-muted ring-1 ring-border hover:bg-surface hover:text-foreground"
    }`;

  const sortHeader = (key: RefereeSortKey, label: string, align = "text-right") => (
    <th className={`whitespace-nowrap px-3 py-2 font-medium ${align}`}>
      <Link
        href={href({ sort: key })}
        scroll={false}
        className={sort === key ? "text-foreground" : "hover:text-foreground"}
      >
        {label}
        {sort === key && " ↓"}
      </Link>
    </th>
  );

  const averageCells = (stats: RefereeStats) => (
    <>
      <td className="px-3 py-2 text-right tabular-nums">{stats.games}</td>
      <td className="px-3 py-2 text-right tabular-nums">{fmt(stats.yellowPerGame)}</td>
      <td className="px-3 py-2 text-right tabular-nums">{fmt(stats.redPerGame)}</td>
      <td className="px-3 py-2 text-right tabular-nums">{fmt(stats.penaltiesPerGame)}</td>
      {showFouls && (
        <td className="px-3 py-2 text-right tabular-nums">
          {stats.foulsPerGame != null ? fmt(stats.foulsPerGame) : "–"}
        </td>
      )}
      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
        {stats.homeWins} · {stats.draws} · {stats.awayWins}
      </td>
    </>
  );

  return (
    <div>
      <BackLink href="/dashboard" label={t("navDashboard")} />
      <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">{t("refereesPageTitle")}</h1>
      <p className="mt-1 text-sm text-muted">{t("refereesPageSubtitle")}</p>

      {/* Filters */}
      <div className="mt-6 flex flex-wrap gap-2">
        {ordered.map((c) => (
          <Link
            key={c.league.id}
            href={`/referees?league=${c.league.id}`}
            className={pill(c.league.id === competition.league.id)}
          >
            <TeamCrest logo={c.league.logo} className="h-4 w-4" />
            {leagueLabel(c.league.name, t)}
          </Link>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href={href({ season: "all", ref: null })} className={pill(seasonParam === "all")}>
          {t("refereesSeasonsBoth")}
        </Link>
        {seasonOptions.map((year) => (
          <Link key={year} href={href({ season: String(year), ref: null })} className={pill(seasonParam === year)}>
            {seasonLabel(competition, year)}
          </Link>
        ))}
      </div>

      {/* What the numbers below rest on */}
      <section className="mt-6 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
        <SectionHeading icon="list" title={t("refereesCoverageTitle")} />
        <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-background">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted">
              <tr className="border-b border-border">
                <th className="px-3 py-2 text-left font-medium">{t("refereesCoverageSeason")}</th>
                <th className="px-3 py-2 text-right font-medium">{t("refereesCoverageFinished")}</th>
                <th className="px-3 py-2 text-right font-medium">{t("refereesCoverageWithReferee")}</th>
                <th className="px-3 py-2 text-right font-medium">{t("refereesCoverageReferees")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {table.coverage.map((c) => (
                <tr key={c.season}>
                  <td className="px-3 py-2">{seasonLabel(competition, c.season)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{c.finished}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {c.withReferee}
                    {c.finished > 0 && (
                      <span className="ml-1 text-xs text-muted">
                        ({Math.round((c.withReferee / c.finished) * 100)}%)
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{c.referees}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[11px] text-muted">
          {t("refereesCoverageNote")}
          {table.missing > 0 && ` ${t("refereesCoverageMissing", { count: table.missing })}`}
        </p>
      </section>

      {selected && (
        <div id="referee">
          <RefereeProfile
            t={t}
            locale={locale}
            profile={{ status: "ok", name: selected.name, competition: competition.league.name, stats: selected.stats }}
            highlightTeamIds={teamId ? [teamId] : []}
            hideScopeNote
          />
        </div>
      )}

      {/* The referees */}
      <section className="mt-6 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
        <SectionHeading icon="shield" title={t("refereesTableTitle")} count={rows.length} />
        {rows.length === 0 ? (
          <p className="mt-3 text-sm text-muted">{t("refereesEmpty")}</p>
        ) : (
          <>
            <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-background">
              <table className="w-full text-sm">
                <thead className="text-xs text-muted">
                  <tr className="border-b border-border">
                    {sortHeader("name", t("refereesColName"), "text-left")}
                    {sortHeader("games", t("refereesColGames"))}
                    {sortHeader("yellow", t("refereesColYellow"))}
                    {sortHeader("red", t("refereesColRed"))}
                    {sortHeader("penalties", t("refereesColPenalties"))}
                    {showFouls && sortHeader("fouls", t("refereesColFouls"))}
                    <th className="whitespace-nowrap px-3 py-2 text-right font-medium">{t("refereeResultsLabel")}</th>
                    <th className="whitespace-nowrap px-3 py-2 text-right font-medium">{t("refereesColOurs")}</th>
                    {sortHeader("last", t("refereesColLast"))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {overall && (
                    <tr className="bg-surface/60 text-muted">
                      <td className="px-3 py-2 font-medium">{t("refereesAverageRow")}</td>
                      {averageCells(overall)}
                      <td className="px-3 py-2" />
                      <td className="px-3 py-2" />
                    </tr>
                  )}
                  {rows.map((row) => (
                    <tr key={row.key} className={row.key === selected?.key ? "bg-accent/5" : ""}>
                      <td className="whitespace-nowrap px-3 py-2">
                        <Link
                          href={`${href({ ref: row.key })}#referee`}
                          scroll={false}
                          className="font-medium hover:text-accent"
                        >
                          {row.name}
                        </Link>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{row.stats.games}</td>
                      <td className={`px-3 py-2 text-right tabular-nums ${tone(row.stats.yellowPerGame, overall?.yellowPerGame)}`}>
                        {fmt(row.stats.yellowPerGame)}
                      </td>
                      <td className={`px-3 py-2 text-right tabular-nums ${tone(row.stats.redPerGame, overall?.redPerGame)}`}>
                        {fmt(row.stats.redPerGame)}
                      </td>
                      <td
                        className={`px-3 py-2 text-right tabular-nums ${tone(row.stats.penaltiesPerGame, overall?.penaltiesPerGame)}`}
                      >
                        {fmt(row.stats.penaltiesPerGame)}
                      </td>
                      {showFouls && (
                        <td className="px-3 py-2 text-right tabular-nums">
                          {row.stats.foulsPerGame != null ? fmt(row.stats.foulsPerGame) : "–"}
                        </td>
                      )}
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                        {row.stats.homeWins} · {row.stats.draws} · {row.stats.awayWins}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                        {row.ours.played === 0 ? (
                          <span className="text-muted">–</span>
                        ) : (
                          t("refereesOursValue", {
                            played: row.ours.played,
                            won: row.ours.won,
                            drawn: row.ours.drawn,
                            lost: row.ours.lost,
                          })
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right text-xs text-muted">
                        {new Date(row.lastDate).toLocaleDateString(locale, {
                          day: "numeric",
                          month: "short",
                          year: "2-digit",
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-[11px] text-muted">{t("refereesTableNote")}</p>
          </>
        )}
      </section>
    </div>
  );
}
