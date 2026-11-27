import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadScoutingCriteria } from "@/lib/scoutingServer";
import BackLink from "../../BackLink";
import { ensureDefaultScoutingCriteria } from "../actions";
import CriteriaManager from "./CriteriaManager";

// What players are rated on in a report — the coach's own list.
export default async function ScoutingCriteriaPage({ params }: { params: Promise<{ locale: Locale }> }) {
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

  await ensureDefaultScoutingCriteria().catch(() => {});
  const criteria = await loadScoutingCriteria(supabase);

  return (
    <div>
      <BackLink href="/scouting" label={t("scoutingPageTitle")} />
      <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">{t("scoutingCriteriaPageTitle")}</h1>
      <p className="mt-1 text-sm text-muted">{t("scoutingCriteriaPageSubtitle")}</p>
      <CriteriaManager criteria={criteria} />
    </div>
  );
}
