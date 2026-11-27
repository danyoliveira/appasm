"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import Icon from "@/components/Icon";
import { MAX_COMPARE } from "@/lib/scouting";
import { DETAILED_POSITIONS } from "../../club/playerProfile";
import { moveScoutingShortlistPlayer, setScoutingPlayerShortlisted } from "../actions";
import type { ScoutingListRow } from "../ScoutingList";
import { RatingDots, RecommendationBadge, StatusBadge, formatRating } from "../scoutingUi";
import ShortlistPdfButton from "../pdf/ShortlistPdfButton";

// The shortlist, per position (back to front), each ranked in the coach's
// order. A shortcut compares the top ones of a position.
export default function ScoutingShortlist({ rows }: { rows: ScoutingListRow[] }) {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const shortlisted = rows.filter((r) => r.tracking?.shortlisted);
  const positions = [...DETAILED_POSITIONS, null] as const;
  const groups = positions
    .map((position) => ({
      position,
      players: shortlisted
        .filter((r) => r.position === position)
        .sort((a, b) => (a.tracking!.shortlistOrder - b.tracking!.shortlistOrder) || a.name.localeCompare(b.name, locale)),
    }))
    .filter((g) => g.players.length > 0);

  function run(action: () => Promise<void>) {
    setError(null);
    startTransition(async () => {
      try {
        await action();
        router.refresh();
      } catch {
        setError(t("scoutingTrackingError"));
      }
    });
  }

  if (groups.length === 0) {
    return (
      <div className="mt-6 rounded-2xl border border-dashed border-border bg-surface p-8 text-center">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-amber-500/10 text-amber-500">
          <Icon name="star" className="h-5 w-5" />
        </span>
        <p className="mt-3 text-sm font-medium">{t("scoutingShortlistEmptyTitle")}</p>
        <p className="mt-1 text-sm text-muted">{t("scoutingShortlistEmptyHint")}</p>
      </div>
    );
  }

  const iconButton =
    "flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-background hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <div className="mt-6 space-y-6">
      <div className="flex justify-end">
        <ShortlistPdfButton
          groups={groups.map((g) => ({
            title: g.position ? t(`detailedPosition_${g.position}`) : t("scoutingShortlistNoPosition"),
            players: g.players,
          }))}
        />
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {groups.map(({ position, players }) => (
        <section key={position ?? "none"}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">
              {position ? t(`detailedPosition_${position}`) : t("scoutingShortlistNoPosition")}
              <span className="ml-2 text-xs font-normal text-muted">{players.length}</span>
            </h2>
            {players.length >= 2 && (
              <Link
                href={`/scouting/compare?ids=${players
                  .slice(0, MAX_COMPARE)
                  .map((p) => p.id)
                  .join(",")}`}
                className="flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
              >
                <Icon name="compare" className="h-3.5 w-3.5" />
                {t("scoutingShortlistCompareTop", { count: Math.min(players.length, MAX_COMPARE) })}
              </Link>
            )}
          </div>
          <ol className="mt-2 divide-y divide-border rounded-2xl border border-border bg-surface shadow-sm">
            {players.map((r, i) => (
              <li key={r.id} className="flex items-center gap-3 px-4 py-2.5">
                <span className="w-5 shrink-0 text-center text-sm font-bold tabular-nums text-muted">{i + 1}</span>
                {r.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.photoUrl} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-border" />
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-border text-muted">
                    <Icon name="user" className="h-4 w-4" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <Link href={`/scouting/${r.id}`} className="block truncate text-sm font-semibold hover:underline">
                    {r.name}
                  </Link>
                  <div className="truncate text-xs text-muted">
                    {[r.clubName, r.age != null ? t("scoutingAgeShort", { age: r.age }) : null].filter(Boolean).join(" · ")}
                  </div>
                </div>
                <div className="hidden shrink-0 items-center gap-2 sm:flex">
                  <RatingDots value={r.averageOverall} />
                  <span className="w-7 text-xs font-medium tabular-nums">{formatRating(r.averageOverall, locale)}</span>
                </div>
                <div className="hidden shrink-0 flex-col items-end gap-1 md:flex">
                  {r.tracking && <StatusBadge value={r.tracking.status} size="xs" />}
                  {r.latestRecommendation && <RecommendationBadge value={r.latestRecommendation} size="xs" />}
                </div>
                <div className="flex shrink-0 items-center">
                  <button
                    type="button"
                    disabled={isPending || i === 0}
                    onClick={() => run(() => moveScoutingShortlistPlayer(r.id, "up"))}
                    aria-label={t("scoutingCriterionMoveUp")}
                    className={iconButton}
                  >
                    <Icon name="chevron" className="h-4 w-4 -rotate-90" />
                  </button>
                  <button
                    type="button"
                    disabled={isPending || i === players.length - 1}
                    onClick={() => run(() => moveScoutingShortlistPlayer(r.id, "down"))}
                    aria-label={t("scoutingCriterionMoveDown")}
                    className={iconButton}
                  >
                    <Icon name="chevron" className="h-4 w-4 rotate-90" />
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => run(() => setScoutingPlayerShortlisted(r.id, false))}
                    aria-label={t("scoutingRemoveFromShortlist")}
                    title={t("scoutingRemoveFromShortlist")}
                    className={iconButton}
                  >
                    <Icon name="x" className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
