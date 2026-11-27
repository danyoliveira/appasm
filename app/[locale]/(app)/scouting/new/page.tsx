import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import BackLink from "../../BackLink";
import { loadCountries } from "../countryOptions";
import AddPlayerWizard from "./AddPlayerWizard";

// Adding a player to scouting, step by step (coach only).
export default async function NewScoutingPlayerPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("dashboard");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, { data: scoutedRows }, { options }] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
    supabase.from("scouting_players").select("id, api_player_id").not("api_player_id", "is", null),
    loadCountries(),
  ]);
  if (profile?.role !== "coach") redirect({ href: "/scouting", locale });

  const scouted: Record<number, string> = {};
  for (const row of (scoutedRows ?? []) as { id: string; api_player_id: number }[]) {
    scouted[row.api_player_id] = row.id;
  }

  return (
    <div className="max-w-2xl">
      <BackLink href="/scouting" label={t("scoutingPageTitle")} />
      <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">{t("scoutingPlayerAddTitle")}</h1>
      <AddPlayerWizard countries={options} scouted={scouted} />
    </div>
  );
}
