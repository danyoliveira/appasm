import { setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import ReportFormPage from "../ReportFormPage";

export default async function EditScoutingReportPage({
  params,
}: {
  params: Promise<{ locale: Locale; playerId: string; reportId: string }>;
}) {
  const { locale, playerId, reportId } = await params;
  setRequestLocale(locale);
  return <ReportFormPage locale={locale} playerId={playerId} reportId={reportId} />;
}
