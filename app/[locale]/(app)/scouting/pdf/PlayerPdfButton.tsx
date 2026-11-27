"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Icon from "@/components/Icon";
import type { PlayerPdfInput } from "./playerPdfData";

// "Download PDF" of an observed player — the PDF library and the document
// only load when the button is pressed.
export default function PlayerPdfButton({ input }: { input: PlayerPdfInput }) {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const [{ pdf }, { default: ScoutingPlayerPdf }, { registerPdfFonts }, { buildPlayerPdfData }, { toDataUrl, slugify }] =
        await Promise.all([
          import("@react-pdf/renderer"),
          import("./ScoutingPlayerPdf"),
          import("@/lib/pdfFonts"),
          import("./playerPdfData"),
          import("./pdfShared"),
        ]);
      registerPdfFonts();
      const photo = await toDataUrl(input.player.photoUrl);
      const data = { ...buildPlayerPdfData(input, (k, v) => t(k, v), locale), photo };
      const blob = await pdf(
        <ScoutingPlayerPdf
          data={data}
          labels={{
            docTitle: t("scoutingPdfPlayerTitle"),
            generatedOn: t("progressionGeneratedOn"),
            assessment: t("scoutingAssessmentTitle"),
            latestReport: t("scoutingPdfLatestReport"),
            previousReports: t("scoutingPdfPreviousReports"),
            strengths: t("scoutingStrengthsLabel"),
            weaknesses: t("scoutingWeaknessesLabel"),
            summary: t("scoutingSummaryLabel"),
            overall: t("scoutingOverallLabel"),
            noReports: t("scoutingNoReportsViewer"),
            colDate: t("scoutingObservedOnLabel"),
            colType: t("scoutingPdfColType"),
            colMatch: t("scoutingMatchLabel"),
            colOverall: t("scoutingPdfColOverall"),
            colRecommendation: t("scoutingStatRecommendation"),
            footer: t("progressionFooterNote"),
          }}
          generatedAt={new Date()}
          locale={locale}
        />,
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `scouting-${slugify(input.player.name)}.pdf`;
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
      title={failed ? t("scoutingPdfError") : undefined}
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
