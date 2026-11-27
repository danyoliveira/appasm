"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import Icon from "@/components/Icon";
import { PLAYER_STATUSES, type PlayerStatus, type PlayerTracking } from "@/lib/scouting";
import { setScoutingPlayerShortlisted, setScoutingPlayerStatus } from "./actions";
import { STATUS_CLASSES, scoutingInputClass } from "./scoutingUi";

// Status + shortlist for one observed player (coach only).
export default function TrackingControls({ tracking }: { tracking: PlayerTracking }) {
  const t = useTranslations("dashboard");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<PlayerStatus | null>(tracking.status);
  const [shortlisted, setShortlisted] = useState(tracking.shortlisted);
  const [failed, setFailed] = useState(false);

  function changeStatus(next: PlayerStatus | null) {
    const previous = status;
    setStatus(next);
    setFailed(false);
    startTransition(async () => {
      try {
        await setScoutingPlayerStatus(tracking.playerId, next);
        router.refresh();
      } catch {
        setStatus(previous);
        setFailed(true);
      }
    });
  }

  function toggleShortlist() {
    const next = !shortlisted;
    setShortlisted(next);
    setFailed(false);
    startTransition(async () => {
      try {
        await setScoutingPlayerShortlisted(tracking.playerId, next);
        router.refresh();
      } catch {
        setShortlisted(!next);
        setFailed(true);
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 text-xs text-muted">
        {t("scoutingStatusLabel")}
        <select
          value={status ?? ""}
          disabled={isPending}
          onChange={(e) => changeStatus((e.target.value || null) as PlayerStatus | null)}
          className={`${scoutingInputClass} w-auto rounded-full py-1.5 text-xs font-medium ring-1 ${
            status ? STATUS_CLASSES[status] : "text-muted ring-border"
          }`}
        >
          <option value="">{t("scoutingStatusNone")}</option>
          {PLAYER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`scoutingStatus_${s}`)}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        disabled={isPending}
        onClick={toggleShortlist}
        aria-pressed={shortlisted}
        className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition-colors disabled:opacity-50 ${
          shortlisted ? "bg-amber-500/10 text-amber-700 ring-amber-500/30 dark:text-amber-400" : "text-muted ring-border hover:text-foreground"
        }`}
      >
        <Icon name="star" className="h-3.5 w-3.5" filled={shortlisted} />
        {shortlisted ? t("scoutingShortlisted") : t("scoutingAddToShortlist")}
      </button>
      {failed && <span className="text-xs text-red-600 dark:text-red-400">{t("scoutingTrackingError")}</span>}
    </div>
  );
}
