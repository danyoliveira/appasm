import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import TeamCrest from "@/components/TeamCrest";
import type { RefereeProfile as RefereeProfileData } from "@/lib/refereeProfile";
import { SectionHeading } from "./OpponentScouting";
import { leagueLabel } from "./club/fixtureHelpers";

const CARD_CHIP = {
  yellow: "bg-yellow-400",
  red: "bg-red-600",
};

function CardCount({ kind, count }: { kind: keyof typeof CARD_CHIP; count: number }) {
  return (
    <span className={`flex items-center gap-1 tabular-nums ${count === 0 ? "text-muted" : ""}`}>
      <span className={`inline-block h-3 w-2 rounded-[2px] ${CARD_CHIP[kind]} ${count === 0 ? "opacity-30" : ""}`} />
      {count}
    </span>
  );
}

function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-background px-3 py-2.5">
      <div className="text-[11px] text-muted">{label}</div>
      <div className="mt-0.5 text-lg font-semibold tabular-nums">{value}</div>
      {hint && <div className="text-[10px] text-muted">{hint}</div>}
    </div>
  );
}

// The match referee's tendencies in this competition — cards, penalties,
// fouls and home/away results over their latest games — on a preparation's
// "Informações Gerais" tab, next to the opponent's scouting.
export default function RefereeProfile({
  t,
  locale,
  profile,
  highlightTeamIds,
  allRefereesHref,
  hideScopeNote = false,
}: {
  t: (key: string, values?: Record<string, string | number>) => string;
  locale: Locale;
  profile: RefereeProfileData;
  // Our club and the opponent: their games in the list are shown in bold.
  highlightTeamIds: number[];
  // Link to the competition's referees page (from a preparation).
  allRefereesHref?: string;
  // The referees page explains the data's scope once for the whole page.
  hideScopeNote?: boolean;
}) {
  const fmt = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 1 });

  return (
    <section className="mt-6 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
      <SectionHeading icon="shield" title={t("refereeTitle")} />

      {profile.status === "unassigned" ? (
        <p className="mt-3 text-sm text-muted">{t("refereeUnassigned")}</p>
      ) : (
        <>
          <div className="mt-4">
            <div className="text-lg font-semibold">{profile.name}</div>
            <div className="text-xs text-muted">
              {profile.status === "ok"
                ? t("refereeGamesAnalysed", {
                    count: profile.stats.games,
                    competition: leagueLabel(profile.competition, t),
                  })
                : t("refereeNoHistory", { competition: leagueLabel(profile.competition, t) })}
            </div>
          </div>

          {profile.status === "ok" && (
            <>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                <StatTile label={t("refereeYellowPerGame")} value={fmt(profile.stats.yellowPerGame)} />
                <StatTile
                  label={t("refereeRedCards")}
                  value={String(profile.stats.redTotal)}
                  hint={t("refereePerGame", { value: fmt(profile.stats.redPerGame) })}
                />
                <StatTile
                  label={t("refereePenalties")}
                  value={String(profile.stats.penaltiesTotal)}
                  hint={t("refereePerGame", { value: fmt(profile.stats.penaltiesPerGame) })}
                />
                <StatTile
                  label={t("refereeFoulsPerGame")}
                  value={profile.stats.foulsPerGame != null ? fmt(profile.stats.foulsPerGame) : "–"}
                />
                <StatTile
                  label={t("refereeResultsLabel")}
                  value={`${profile.stats.homeWins} · ${profile.stats.draws} · ${profile.stats.awayWins}`}
                  hint={t("refereeResultsHint")}
                />
              </div>

              <h3 className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted">
                {t("refereeLastGamesTitle")}
              </h3>
              <div className="mt-2 divide-y divide-border rounded-xl border border-border bg-background">
                {profile.stats.list.map((game) => {
                  const bold = (id: number) => (highlightTeamIds.includes(id) ? "font-semibold" : "");
                  return (
                    <Link
                      key={game.fixtureId}
                      href={`/club/fixture/${game.fixtureId}`}
                      className="flex items-center gap-3 px-3 py-2 text-sm transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-surface"
                    >
                      <span className="w-14 shrink-0 text-[11px] text-muted">
                        {new Date(game.date).toLocaleDateString(locale, { day: "numeric", month: "short" })}
                      </span>
                      <span className="grid min-w-0 flex-1 grid-cols-[1fr_auto_1fr] items-center gap-2">
                        <span className="flex min-w-0 items-center justify-end gap-1.5">
                          <span className={`truncate ${bold(game.home.id)}`}>{game.home.name}</span>
                          <TeamCrest logo={game.home.logo} className="h-4 w-4" />
                        </span>
                        <span className="rounded-md bg-border px-2 py-0.5 text-xs font-bold tabular-nums">
                          {game.goals.home ?? "-"} - {game.goals.away ?? "-"}
                        </span>
                        <span className="flex min-w-0 items-center gap-1.5">
                          <TeamCrest logo={game.away.logo} className="h-4 w-4" />
                          <span className={`truncate ${bold(game.away.id)}`}>{game.away.name}</span>
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2 text-xs">
                        <CardCount kind="yellow" count={game.yellow} />
                        <CardCount kind="red" count={game.red} />
                        {game.penalties > 0 && (
                          <span className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-medium text-accent">
                            {t("refereePenaltyBadge", { count: game.penalties })}
                          </span>
                        )}
                      </span>
                    </Link>
                  );
                })}
              </div>
              {!hideScopeNote && <p className="mt-3 text-[11px] text-muted">{t("refereeScopeNote")}</p>}
            </>
          )}
        </>
      )}

      {allRefereesHref && (
        <Link href={allRefereesHref} className="mt-4 inline-block text-sm font-medium text-accent hover:underline">
          {t("refereeAllLink")} →
        </Link>
      )}
    </section>
  );
}
