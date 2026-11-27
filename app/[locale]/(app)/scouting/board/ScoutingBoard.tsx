"use client";

import { useMemo, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import Icon from "@/components/Icon";
import { normalize } from "@/lib/text";
import { PLAYER_STATUSES, POSITION_GROUPS, type PlayerStatus, type PositionGroup } from "@/lib/scouting";
import { setScoutingPlayerShortlisted, setScoutingPlayerStatus } from "../actions";
import type { ScoutingListRow } from "../ScoutingList";
import { RatingDots, RecommendationBadge, STATUS_CLASSES, formatRating, scoutingInputClass } from "../scoutingUi";

// The coach's decision board: one column per status. Cards move by dragging
// (desktop) or with the "move to" menu on each card (touch, keyboard).
export default function ScoutingBoard({ rows }: { rows: ScoutingListRow[] }) {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const router = useRouter();
  const [, startTransition] = useTransition();
  // Local copy, so a move shows at once (and rolls back if saving fails).
  const [statusById, setStatusById] = useState<Record<string, PlayerStatus>>(() =>
    Object.fromEntries(rows.map((r) => [r.id, r.tracking?.status ?? "observed"])),
  );
  const [shortlistedById, setShortlistedById] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(rows.map((r) => [r.id, r.tracking?.shortlisted ?? false])),
  );
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<PositionGroup | "all">("all");
  const [maxAge, setMaxAge] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<PlayerStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Local value first (moves made here), else what the server says.
  const statusOf = (r: ScoutingListRow): PlayerStatus => statusById[r.id] ?? r.tracking?.status ?? "observed";
  const isShortlisted = (r: ScoutingListRow): boolean => shortlistedById[r.id] ?? r.tracking?.shortlisted ?? false;

  const visible = useMemo(() => {
    const q = normalize(query.trim());
    const age = maxAge.trim() === "" ? null : Number(maxAge);
    return rows.filter(
      (r) =>
        (group === "all" || r.group === group) &&
        (age == null || !Number.isFinite(age) || (r.age != null && r.age <= age)) &&
        (!q || normalize(r.name).includes(q) || (r.clubName != null && normalize(r.clubName).includes(q))),
    );
  }, [rows, query, group, maxAge]);

  function move(id: string, next: PlayerStatus) {
    const row = rows.find((r) => r.id === id);
    const previous = row ? statusOf(row) : "observed";
    if (previous === next) return;
    setStatusById((s) => ({ ...s, [id]: next }));
    setError(null);
    startTransition(async () => {
      try {
        await setScoutingPlayerStatus(id, next);
        router.refresh();
      } catch {
        setStatusById((s) => ({ ...s, [id]: previous }));
        setError(t("scoutingTrackingError"));
      }
    });
  }

  function toggleShortlist(id: string) {
    const row = rows.find((r) => r.id === id);
    const next = !(row ? isShortlisted(row) : false);
    setShortlistedById((s) => ({ ...s, [id]: next }));
    setError(null);
    startTransition(async () => {
      try {
        await setScoutingPlayerShortlisted(id, next);
        router.refresh();
      } catch {
        setShortlistedById((s) => ({ ...s, [id]: !next }));
        setError(t("scoutingTrackingError"));
      }
    });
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
        <label className="flex shrink-0 items-center gap-2 text-xs text-muted">
          {t("scoutingBoardMaxAge")}
          <input
            type="number"
            inputMode="numeric"
            min={14}
            max={45}
            value={maxAge}
            onChange={(e) => setMaxAge(e.target.value)}
            className={`${scoutingInputClass} w-20 bg-surface`}
          />
        </label>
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

      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <div className="-mx-6 mt-4 overflow-x-auto px-6 pb-2 md:mx-0 md:px-0">
        <div className="flex gap-3">
          {PLAYER_STATUSES.map((status) => {
            const cards = visible.filter((r) => statusOf(r) === status);
            return (
              <section
                key={status}
                onDragOver={(e) => {
                  if (!dragId) return;
                  e.preventDefault();
                  setOverColumn(status);
                }}
                onDragLeave={() => setOverColumn((c) => (c === status ? null : c))}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragId) move(dragId, status);
                  setDragId(null);
                  setOverColumn(null);
                }}
                className={`flex w-60 shrink-0 flex-col rounded-2xl border bg-background/60 p-2 transition-colors ${
                  overColumn === status ? "border-accent bg-accent/5" : "border-border"
                }`}
              >
                <header className="flex items-center justify-between gap-2 px-1.5 pb-2 pt-1">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${STATUS_CLASSES[status]}`}>
                    {t(`scoutingStatus_${status}`)}
                  </span>
                  <span className="text-xs tabular-nums text-muted">{cards.length}</span>
                </header>
                <div className="flex min-h-24 flex-col gap-2">
                  {cards.length === 0 && (
                    <p className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-[11px] text-muted">
                      {t("scoutingBoardEmptyColumn")}
                    </p>
                  )}
                  {cards.map((r) => (
                    <article
                      key={r.id}
                      draggable
                      onDragStart={(e) => {
                        setDragId(r.id);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onDragEnd={() => {
                        setDragId(null);
                        setOverColumn(null);
                      }}
                      className={`cursor-grab rounded-xl border border-border bg-surface p-2.5 shadow-sm active:cursor-grabbing ${
                        dragId === r.id ? "opacity-50" : ""
                      }`}
                    >
                      <div className="flex items-start gap-2">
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
                          <div className="flex items-center gap-1 truncate text-[11px] text-muted">
                            {r.clubLogo && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={r.clubLogo} alt="" className="h-3 w-3 shrink-0 object-contain" />
                            )}
                            <span className="truncate">
                              {[
                                r.position ? t(`detailedPositionShort_${r.position}`) : null,
                                r.age != null ? t("scoutingAgeShort", { age: r.age }) : null,
                                r.clubName,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleShortlist(r.id)}
                          aria-pressed={isShortlisted(r)}
                          aria-label={isShortlisted(r) ? t("scoutingShortlisted") : t("scoutingAddToShortlist")}
                          title={isShortlisted(r) ? t("scoutingShortlisted") : t("scoutingAddToShortlist")}
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors ${
                            isShortlisted(r) ? "text-amber-500" : "text-muted hover:text-foreground"
                          }`}
                        >
                          <Icon name="star" filled={isShortlisted(r)} className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5">
                          <RatingDots value={r.averageOverall} size="h-2 w-2" />
                          <span className="text-[11px] font-medium tabular-nums">{formatRating(r.averageOverall, locale)}</span>
                        </span>
                        {r.latestRecommendation && <RecommendationBadge value={r.latestRecommendation} size="xs" />}
                      </div>
                      <select
                        value={statusOf(r)}
                        onChange={(e) => move(r.id, e.target.value as PlayerStatus)}
                        aria-label={t("scoutingBoardMoveTo", { name: r.name })}
                        className="mt-2 w-full rounded-md border border-border bg-background px-2 py-1 text-[11px] text-muted"
                      >
                        {PLAYER_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {t(`scoutingStatus_${s}`)}
                          </option>
                        ))}
                      </select>
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
