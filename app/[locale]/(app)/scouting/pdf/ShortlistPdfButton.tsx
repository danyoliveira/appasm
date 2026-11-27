"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Icon from "@/components/Icon";
import type { ScoutingListRow } from "../ScoutingList";
import type { ShortlistPdfData } from "./ScoutingShortlistPdf";

// "Download PDF" of the shortlist, as shown on the page: one section per
// position, players in the coach's order.
export default function ShortlistPdfButton({
  groups,
}: {
  groups: { title: string; players: ScoutingListRow[] }[];
}) {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const [{ pdf }, { default: ScoutingShortlistPdf }, { registerPdfFonts }, { RECOMMENDATION_COLORS, STATUS_COLORS }] =
        await Promise.all([
          import("@react-pdf/renderer"),
          import("./ScoutingShortlistPdf"),
          import("@/lib/pdfFonts"),
          import("./pdfShared"),
        ]);
      registerPdfFonts();
      const data: ShortlistPdfData = {
        groups: groups.map((g) => ({
          title: g.title,
          players: g.players.map((p, i) => ({
            rank: i + 1,
            name: p.name,
            club: p.clubName ?? "",
            age: p.age != null ? String(p.age) : "–",
            nationality: p.nationalityLabel ?? "–",
            average: p.averageOverall,
            recommendation: p.latestRecommendation
              ? {
                  label: t(`scoutingRecommendation_${p.latestRecommendation}`),
                  colors: RECOMMENDATION_COLORS[p.latestRecommendation],
                }
              : null,
            status: p.tracking?.status
              ? { label: t(`scoutingStatus_${p.tracking.status}`), colors: STATUS_COLORS[p.tracking.status] }
              : null,
            reports: String(p.reportCount),
          })),
        })),
      };
      const blob = await pdf(
        <ScoutingShortlistPdf
          data={data}
          labels={{
            docTitle: t("scoutingShortlistTitle"),
            subtitle: t("scoutingPdfShortlistSubtitle"),
            generatedOn: t("progressionGeneratedOn"),
            colPlayer: t("scoutingColumnPlayer"),
            colAge: t("scoutingStatAge"),
            colNationality: t("manualPlayerNationalityLabel"),
            colAverage: t("scoutingStatAverage"),
            colRecommendation: t("scoutingStatRecommendation"),
            colStatus: t("scoutingStatusLabel"),
            colReports: t("scoutingStatReports"),
            footer: t("progressionFooterNote"),
          }}
          generatedAt={new Date()}
          locale={locale}
        />,
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `shortlist-${new Date().toISOString().slice(0, 10)}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={download}
      disabled={busy}
      className={`flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 ${
        failed
          ? "border-red-500 text-red-600 dark:text-red-400"
          : "border-border text-muted hover:border-accent hover:text-foreground"
      }`}
    >
      <Icon name="file" className="h-3.5 w-3.5" />
      {busy ? t("scoutingPdfGenerating") : failed ? t("scoutingPdfError") : t("progressionReportDownload")}
    </button>
  );
}
