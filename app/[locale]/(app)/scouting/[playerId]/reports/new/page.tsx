import { setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import ReportFormPage from "../ReportFormPage";

export default async function NewScoutingReportPage({
  params,
}: {
  params: Promise<{ locale: Locale; playerId: string }>;
}) {
  const { locale, playerId } = await params;
  setRequestLocale(locale);
  return <ReportFormPage locale={locale} playerId={playerId} reportId={null} />;
}
