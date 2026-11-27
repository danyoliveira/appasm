import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import Icon from "@/components/Icon";
import { createClient } from "@/lib/supabase/server";
import { loadScoutingOverview, loadScoutingTracking } from "@/lib/scoutingServer";
import BackLink from "../BackLink";
import { ensureDefaultScoutingCriteria } from "./actions";
import { loadCountries } from "./countryOptions";
import { buildScoutingRows } from "./listRows";
import ScoutingList from "./ScoutingList";

// Players the coach has watched over their career, with the reports written
// about each one. Everyone can read; only the coach writes (and only the
// coach sees each player's status).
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

  const [{ players, reports }, { countries }, tracking] = await Promise.all([
    loadScoutingOverview(supabase),
    loadCountries(),
    isCoach ? loadScoutingTracking(supabase).catch(() => new Map()) : Promise.resolve(null),
  ]);
  const rows = buildScoutingRows(players, reports, countries, locale, tracking);
  const shortlistCount = rows.filter((r) => r.tracking?.shortlisted).length;

  const outline =
    "flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm font-medium text-muted transition-colors hover:border-accent hover:text-foreground";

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
              href="/scouting/shortlist"
              className="flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-sm font-medium text-amber-700 transition-colors hover:bg-amber-500/15 dark:text-amber-400"
            >
              <Icon name="star" filled className="h-3.5 w-3.5" />
              {t("scoutingShortlistTitle")}
              <span className="rounded-full bg-amber-500/15 px-1.5 text-xs tabular-nums">{shortlistCount}</span>
            </Link>
            <Link href="/scouting/board" className={outline}>
              <Icon name="columns" className="h-3.5 w-3.5" />
              {t("scoutingBoardButton")}
            </Link>
            <Link href="/scouting/criteria" className={outline}>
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
