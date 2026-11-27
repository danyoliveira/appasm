"use client";

import { useMemo, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import Icon from "@/components/Icon";
import ConfirmDialog from "@/components/ConfirmDialog";
import { deleteScoutingPlayer } from "./actions";
import { normalize } from "@/lib/text";
import {
  MAX_COMPARE,
  PLAYER_STATUSES,
  POSITION_GROUPS,
  RECOMMENDATIONS,
  type PlayerStatus,
  type PlayerTracking,
  type PositionGroup,
  type Recommendation,
} from "@/lib/scouting";
import type { DetailedPosition } from "../club/playerProfile";
import { RatingDots, RecommendationBadge, StatusBadge, formatDay, formatRating, scoutingInputClass } from "./scoutingUi";

export interface ScoutingListRow {
  id: string;
  name: string;
  photoUrl: string | null;
  age: number | null;
  flagUrl: string | null;
  nationalityLabel: string | null;
  clubName: string | null;
  clubLogo: string | null;
  position: DetailedPosition | null;
  group: PositionGroup | null;
  reportCount: number;
  averageOverall: number | null;
  latestRecommendation: Recommendation | null;
  lastObservedOn: string | null;
  createdAt: string;
  // Coach only: status and shortlist. Null for everyone else.
  tracking: PlayerTracking | null;
}

type SortKey = "recent" | "rating" | "name";

// Every observed player — search by name/club, filter by position group,
// current recommendation and (coach) status, sort. "Comparar" mode picks up
// to three players to compare side by side.
export default function ScoutingList({ rows, isCoach }: { rows: ScoutingListRow[]; isCoach: boolean }) {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<PositionGroup | "all">("all");
  const [recommendation, setRecommendation] = useState<Recommendation | "all">("all");
  const [sort, setSort] = useState<SortKey>("recent");
  const [status, setStatus] = useState<PlayerStatus | "all">("all");
  // Compare mode: the players ticked so far (in the order they were picked).
  const [comparing, setComparing] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [deleting, setDeleting] = useState<ScoutingListRow | null>(null);
  // Name of the player whose deletion just failed.
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const visible = useMemo(() => {
    const q = normalize(query.trim());
    const filtered = rows.filter(
      (r) =>
        (group === "all" || r.group === group) &&
        (recommendation === "all" || r.latestRecommendation === recommendation) &&
        (status === "all" || r.tracking?.status === status) &&
        (!q || normalize(r.name).includes(q) || (r.clubName != null && normalize(r.clubName).includes(q))),
    );
    return filtered.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name, locale);
      if (sort === "rating") return (b.averageOverall ?? 0) - (a.averageOverall ?? 0) || a.name.localeCompare(b.name, locale);
      // Most recently watched first; players without reports by when added.
      return (b.lastObservedOn ?? b.createdAt).localeCompare(a.lastObservedOn ?? a.createdAt);
    });
  }, [rows, query, group, recommendation, status, sort, locale]);

  function toggleSelected(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= MAX_COMPARE ? prev : [...prev, id],
    );
  }

  if (rows.length === 0) {
    return (
      <div className="mt-6 rounded-2xl border border-dashed border-border bg-surface p-8 text-center">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-accent/10 text-accent">
          <Icon name="target" className="h-5 w-5" />
        </span>
        <p className="mt-3 text-sm font-medium">{t("scoutingEmptyTitle")}</p>
        <p className="mt-1 text-sm text-muted">{isCoach ? t("scoutingEmptyCoach") : t("scoutingEmptyViewer")}</p>
      </div>
    );
  }

  const pill = (active: boolean) =>
    `shrink-0 rounded-full px-3 py-1.5 text-xs transition-colors ${
      active ? "bg-accent/10 font-medium text-accent" : "text-muted ring-1 ring-border hover:bg-surface hover:text-foreground"
    }`;

  return (
    <div className="mt-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
            <Icon name="search" />
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("scoutingSearchPlaceholder")}
            className={`${scoutingInputClass} bg-surface pl-9`}
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setComparing((v) => !v);
            setSelected([]);
          }}
          aria-pressed={comparing}
          className={`flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium ring-1 transition-colors ${
            comparing ? "bg-accent/10 text-accent ring-accent/30" : "bg-surface text-muted ring-border hover:text-foreground"
          }`}
        >
          <Icon name="compare" className="h-4 w-4" />
          {comparing ? t("scoutingCompareCancel") : t("scoutingCompareButton")}
        </button>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          aria-label={t("scoutingSortLabel")}
          className={`${scoutingInputClass} bg-surface sm:w-48`}
        >
          <option value="recent">{t("scoutingSortRecent")}</option>
          <option value="rating">{t("scoutingSortRating")}</option>
          <option value="name">{t("scoutingSortName")}</option>
        </select>
      </div>

      <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
        <button type="button" onClick={() => setGroup("all")} className={pill(group === "all")}>
          {t("scoutingFilterAllPositions")}
        </button>
        {POSITION_GROUPS.map((g) => (
          <button key={g} type="button" onClick={() => setGroup(g)} className={pill(group === g)}>
            {t(`scoutingGroup_${g}`)}
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
        <button type="button" onClick={() => setRecommendation("all")} className={pill(recommendation === "all")}>
          {t("scoutingFilterAllRecommendations")}
        </button>
        {RECOMMENDATIONS.map((r) => (
          <button key={r} type="button" onClick={() => setRecommendation(r)} className={pill(recommendation === r)}>
            {t(`scoutingRecommendation_${r}`)}
          </button>
        ))}
      </div>

      {isCoach && (
        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
          <button type="button" onClick={() => setStatus("all")} className={pill(status === "all")}>
            {t("scoutingFilterAllStatuses")}
          </button>
          {PLAYER_STATUSES.map((s) => (
            <button key={s} type="button" onClick={() => setStatus(s)} className={pill(status === s)}>
              {t(`scoutingStatus_${s}`)}
            </button>
          ))}
        </div>
      )}

      {comparing && (
        <div className="sticky top-14 z-10 mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-accent/30 bg-surface px-4 py-2.5 shadow-sm md:top-2">
          <span className="flex-1 text-sm">
            {t("scoutingCompareHint", { count: selected.length, max: MAX_COMPARE })}
          </span>
          <Link
            href={`/scouting/compare?ids=${selected.join(",")}`}
            aria-disabled={selected.length < 2}
            className={`rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-accent-foreground shadow-sm ${
              selected.length < 2 ? "pointer-events-none opacity-50" : "hover:opacity-90"
            }`}
          >
            {t("scoutingCompareGo")}
          </Link>
        </div>
      )}

      {deleteError && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400"
        >
          <span className="flex-1">{t("scoutingPlayerDeleteError", { name: deleteError })}</span>
          <button
            type="button"
            onClick={() => setDeleteError(null)}
            aria-label={t("cancelButton")}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md hover:bg-red-500/10"
          >
            <Icon name="x" className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {visible.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-border bg-surface p-6 text-center text-sm text-muted">
          {t("scoutingNoMatches")}
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
          {visible.map((r) => (
            <li key={r.id} className="flex items-center transition-colors hover:bg-background/60">
              {comparing && (
                <label className="flex shrink-0 cursor-pointer items-center self-stretch pl-4">
                  <input
                    type="checkbox"
                    checked={selected.includes(r.id)}
                    disabled={!selected.includes(r.id) && selected.length >= MAX_COMPARE}
                    onChange={() => toggleSelected(r.id)}
                    aria-label={r.name}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                </label>
              )}
              <Link
                href={`/scouting/${r.id}`}
                className={`flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 sm:gap-4 ${isCoach ? "pr-1" : "pr-4"}`}
              >
                {r.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.photoUrl} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover ring-1 ring-border" />
                ) : (
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-border text-muted">
                    <Icon name="user" className="h-5 w-5" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold">{r.name}</span>
                    {r.tracking?.shortlisted && (
                      <Icon name="star" filled className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                    )}
                    {r.flagUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={r.flagUrl}
                        alt={r.nationalityLabel ?? ""}
                        title={r.nationalityLabel ?? undefined}
                        className="h-3 w-4 shrink-0 rounded-sm object-cover ring-1 ring-border"
                      />
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted">
                    {r.clubLogo && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.clubLogo} alt="" className="h-3.5 w-3.5 shrink-0 object-contain" />
                    )}
                    <span className="truncate">
                      {[
                        r.clubName,
                        r.position ? t(`detailedPositionShort_${r.position}`) : null,
                        r.age != null ? t("scoutingAgeShort", { age: r.age }) : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </div>
                </div>
                <div className="hidden shrink-0 flex-col items-end gap-1 text-right sm:flex">
                  <div className="flex items-center gap-2">
                    <RatingDots value={r.averageOverall} />
                    <span className="w-7 text-xs font-medium tabular-nums">{formatRating(r.averageOverall, locale)}</span>
                  </div>
                  <span className="text-[11px] text-muted">
                    {r.reportCount === 0
                      ? t("scoutingNoReportsShort")
                      : `${t("scoutingReportsCount", { count: r.reportCount })} · ${formatDay(r.lastObservedOn!, locale)}`}
                  </span>
                </div>
                <div className="flex w-24 shrink-0 flex-col items-end gap-1">
                  {r.latestRecommendation ? (
                    <RecommendationBadge value={r.latestRecommendation} size="xs" />
                  ) : (
                    <span className="text-xs text-muted">–</span>
                  )}
                  {r.tracking && r.tracking.status !== "observed" && <StatusBadge value={r.tracking.status} size="xs" />}
                </div>
              </Link>
              {isCoach && (
                <button
                  type="button"
                  onClick={() => setDeleting(r)}
                  aria-label={`${t("deleteButton")} ${r.name}`}
                  title={t("deleteButton")}
                  className="mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-red-500/10 hover:text-red-600"
                >
                  <Icon name="trash" className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={deleting != null}
        title={deleting?.name}
        message={t("scoutingPlayerDeleteConfirm")}
        isPending={isPending}
        onConfirm={() => {
          if (!deleting) return;
          const { id, name } = deleting;
          setDeleteError(null);
          startTransition(async () => {
            try {
              await deleteScoutingPlayer(id);
              setDeleting(null);
              router.refresh();
            } catch {
              setDeleting(null);
              setDeleteError(name);
            }
          });
        }}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
