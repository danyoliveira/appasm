import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import { findCurrentApiClub, loadScoutingCriteria, loadScoutingPlayer } from "@/lib/scoutingServer";
import type { ClubRef } from "@/lib/scouting";
import { loadCountries } from "../../countryOptions";
import ReportForm from "./ReportForm";

// Shared by "new report" (reportId null) and "edit report". Coach only.
export default async function ReportFormPage({
  locale,
  playerId,
  reportId,
}: {
  locale: Locale;
  playerId: string;
  reportId: string | null;
}) {
  const t = await getTranslations("dashboard");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, data, criteria, { options }] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
    loadScoutingPlayer(supabase, playerId),
    loadScoutingCriteria(supabase),
    loadCountries(),
  ]);
  if (!data) notFound();
  if (profile?.role !== "coach") redirect({ href: `/scouting/${playerId}`, locale });

  const report = reportId ? data.reports.find((r) => r.id === reportId) : null;
  if (reportId && !report) notFound();

  const formCriteria = criteria.filter((c) => !c.archivedAt || (report && report.ratings[c.id] != null));

  // A new report starts on the player's club right now: from API-Football
  // for an API player (they may have moved since being added), otherwise —
  // or if the API has nothing — the club saved on the player.
  const { player } = data;
  const savedClub: ClubRef | null = player.clubName
    ? { id: player.clubId, name: player.clubName, logo: player.clubLogo }
    : null;
  const apiClub =
    !report && player.apiPlayerId != null
      ? await findCurrentApiClub(player.apiPlayerId)
          .then((r) => r.club)
          .catch(() => null)
      : null;
  const defaultClub = apiClub ?? savedClub;

  return (
    <ReportForm
      playerId={playerId}
      report={report ?? null}
      criteria={formCriteria}
      defaults={{ position: player.position, club: defaultClub }}
      countries={options}
      backLabel={data.player.name}
    >
      <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
        {report ? t("scoutingEditReportTitle") : t("scoutingNewReportTitle")}
      </h1>
      <p className="mt-1 text-sm text-muted">{data.player.name}</p>
    </ReportForm>
  );
}
