"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import Icon from "@/components/Icon";
import ConfirmDialog from "@/components/ConfirmDialog";
import { deleteScoutingReport } from "../actions";

// Edit / delete on a report card (coach only).
export default function ReportActions({ playerId, reportId }: { playerId: string; reportId: string }) {
  const t = useTranslations("dashboard");
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  return (
    <div className="flex items-center gap-1">
      {failed && (
        <span role="alert" className="mr-1 text-xs text-red-600 dark:text-red-400">
          {t("scoutingReportDeleteError")}
        </span>
      )}
      <Link
        href={`/scouting/${playerId}/reports/${reportId}`}
        aria-label={t("editButton")}
        title={t("editButton")}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-background hover:text-foreground"
      >
        <Icon name="pencil" className="h-3.5 w-3.5" />
      </Link>
      <button
        type="button"
        onClick={() => setConfirm(true)}
        aria-label={t("deleteButton")}
        title={t("deleteButton")}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-red-500/10 hover:text-red-600"
      >
        <Icon name="trash" className="h-3.5 w-3.5" />
      </button>
      <ConfirmDialog
        open={confirm}
        message={t("scoutingReportDeleteConfirm")}
        isPending={isPending}
        onConfirm={() =>
          startTransition(async () => {
            setFailed(false);
            try {
              await deleteScoutingReport(reportId);
              setConfirm(false);
              router.refresh();
            } catch {
              setConfirm(false);
              setFailed(true);
            }
          })
        }
        onCancel={() => setConfirm(false)}
      />
    </div>
  );
}
