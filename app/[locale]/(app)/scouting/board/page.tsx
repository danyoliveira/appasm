import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadScoutingOverview, loadScoutingTracking } from "@/lib/scoutingServer";
import BackLink from "../../BackLink";
import { loadCountries } from "../countryOptions";
import { buildScoutingRows } from "../listRows";
import ScoutingBoard from "./ScoutingBoard";

// The coach's decision board, by status. Coach only — statuses aren't shown
// to anyone else.
export default async function ScoutingBoardPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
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

  return (
    <div>
      <BackLink href="/scouting" label={t("scoutingPageTitle")} />
      <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">{t("scoutingBoardTitle")}</h1>
      <p className="mt-1 text-sm text-muted">{t("scoutingBoardSubtitle")}</p>
      <ScoutingBoard rows={rows} />
    </div>
  );
}
