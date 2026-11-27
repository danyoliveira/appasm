import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import Icon from "@/components/Icon";
import { createClient } from "@/lib/supabase/server";
import { buildFlagResolver, localizedNationality } from "@/lib/api-football/flags";
import { ageFromBirthDate } from "@/lib/manualPlayers";
import { positionGroup, summarizeReports, type ScoutingReport } from "@/lib/scouting";
import { loadScoutingOverview } from "@/lib/scoutingServer";
import BackLink from "../BackLink";
import { ensureDefaultScoutingCriteria } from "./actions";
import { loadCountries } from "./countryOptions";
import ScoutingList, { type ScoutingListRow } from "./ScoutingList";

// Players the coach has watched over their career, with the reports written
// about each one. Everyone can read; only the coach writes.
export default async function ScoutingPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("dashboard");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  const isCoach = profile?.role === "coach";

  if (isCoach) {
    // A fresh section starts with a few criteria to rate on.
    await ensureDefaultScoutingCriteria().catch(() => {});
  }

  const [{ players, reports }, { countries }] = await Promise.all([
    loadScoutingOverview(supabase),
    loadCountries(),
  ]);

  const resolveFlagUrl = buildFlagResolver(countries);
  const reportsByPlayer = new Map<string, ScoutingReport[]>();
  for (const report of reports) {
    const list = reportsByPlayer.get(report.playerId) ?? [];
    list.push(report);
    reportsByPlayer.set(report.playerId, list);
  }

  const rows: ScoutingListRow[] = players.map((p) => {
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
    };
  });

  return (
    <div>
      <BackLink href="/dashboard" label={t("navDashboard")} />
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("scoutingPageTitle")}</h1>
          <p className="mt-1 text-sm text-muted">
            {t("scoutingPageSubtitle", { players: players.length, reports: reports.length })}
          </p>
        </div>
        {isCoach && (
          <div className="flex flex-wrap gap-2">
            <Link
              href="/scouting/criteria"
              className="flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm font-medium text-muted transition-colors hover:border-accent hover:text-foreground"
            >
              <Icon name="list" className="h-3.5 w-3.5" />
              {t("scoutingCriteriaButton")}
            </Link>
            <Link
              href="/scouting/new"
              className="flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-foreground shadow-sm transition-opacity hover:opacity-90"
            >
              <Icon name="plus" className="h-3.5 w-3.5" />
              {t("manualPlayerAddButton")}
            </Link>
          </div>
        )}
      </div>
      <ScoutingList rows={rows} isCoach={isCoach} />
    </div>
  );
}
