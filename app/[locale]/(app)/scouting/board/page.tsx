import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { Link, redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadScoutingOverview, loadScoutingTracking } from "@/lib/scoutingServer";
import BackLink from "../../BackLink";
import { loadCountries } from "../countryOptions";
import { buildScoutingRows } from "../listRows";
import ScoutingBoard from "./ScoutingBoard";
import ScoutingShortlist from "./ScoutingShortlist";

// The coach's decision board (by status) and shortlist (by position).
// Coach only — statuses aren't shown to anyone else.
export default async function ScoutingBoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const { locale } = await params;
  const { view } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("dashboard");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "coach") redirect({ href: "/scouting", locale });

  const [{ players, reports }, { countries }, tracking] = await Promise.all([
    loadScoutingOverview(supabase),
    loadCountries(),
    loadScoutingTracking(supabase),
  ]);
  const rows = buildScoutingRows(players, reports, countries, locale, tracking);
  const showShortlist = view === "shortlist";

  const tab = (active: boolean) =>
    `rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
      active ? "bg-surface text-foreground shadow-sm" : "text-muted hover:text-foreground"
    }`;

  return (
    <div>
      <BackLink href="/scouting" label={t("scoutingPageTitle")} />
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {showShortlist ? t("scoutingShortlistTitle") : t("scoutingBoardTitle")}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {showShortlist ? t("scoutingShortlistSubtitle") : t("scoutingBoardSubtitle")}
          </p>
        </div>
        <div className="flex gap-1 rounded-lg border border-border bg-background p-0.5">
          <Link href="/scouting/board" className={tab(!showShortlist)} scroll={false}>
            {t("scoutingBoardTab")}
          </Link>
          <Link href="/scouting/board?view=shortlist" className={tab(showShortlist)} scroll={false}>
            {t("scoutingShortlistTab")}
          </Link>
        </div>
      </div>
      {showShortlist ? <ScoutingShortlist rows={rows} /> : <ScoutingBoard key="board" rows={rows} />}
    </div>
  );
}
