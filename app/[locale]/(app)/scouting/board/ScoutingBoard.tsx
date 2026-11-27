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

// Only players the coach is actually working on are on the board: from
// "following" on. "Closed" outcomes sit apart, folded away.
const OPEN: PlayerStatus[] = ["following", "priority", "negotiating"];
const CLOSED: PlayerStatus[] = ["signed", "discarded"];
// The next/previous step along the way (discarded is reached from the menu).
const PIPELINE: PlayerStatus[] = ["observed", "following", "priority", "negotiating", "signed"];

// The coach's decision board. Move a player by dragging the card, with the
// ← → buttons (one step along the pipeline) or the menu (any status).
export default function ScoutingBoard({ rows }: { rows: ScoutingListRow[] }) {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const router = useRouter();
  const [, startTransition] = useTransition();
  // Moves made here show at once (and roll back if saving fails).
  const [statusById, setStatusById] = useState<Record<string, PlayerStatus | null>>({});
  const [starredById, setStarredById] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<PositionGroup | "all">("all");
  const [maxAge, setMaxAge] = useState("");
  const [showClosed, setShowClosed] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<PlayerStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Null = no status yet (no report): those players stay off the board.
  const statusOf = (r: ScoutingListRow): PlayerStatus | null =>
    r.id in statusById ? statusById[r.id] : (r.tracking?.status ?? null);
  const isStarred = (r: ScoutingListRow): boolean => starredById[r.id] ?? r.tracking?.shortlisted ?? false;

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

  function move(r: ScoutingListRow, next: PlayerStatus) {
    const previous = statusOf(r);
    if (previous === next) return;
    setStatusById((s) => ({ ...s, [r.id]: next }));
    if (CLOSED.includes(next)) setShowClosed(true);
    setError(null);
    startTransition(async () => {
      try {
        await setScoutingPlayerStatus(r.id, next);
        router.refresh();
      } catch {
        setStatusById((s) => ({ ...s, [r.id]: previous }));
        setError(t("scoutingTrackingError"));
      }
    });
  }

  function toggleStar(r: ScoutingListRow) {
    const next = !isStarred(r);
    setStarredById((s) => ({ ...s, [r.id]: next }));
    setError(null);
    startTransition(async () => {
      try {
        await setScoutingPlayerShortlisted(r.id, next);
        router.refresh();
      } catch {
        setStarredById((s) => ({ ...s, [r.id]: !next }));
        setError(t("scoutingTrackingError"));
      }
    });
  }

  const byStatus = (status: PlayerStatus) => visible.filter((r) => statusOf(r) === status);
  const closedCount = CLOSED.reduce((n, s) => n + byStatus(s).length, 0);
  // Not on the board yet (no status, or only observed): can be brought in.
  const addable = rows
    .filter((r) => {
      const s = statusOf(r);
      return s == null || s === "observed";
    })
    .sort((a, b) => a.name.localeCompare(b.name, locale));

  // Render functions, not components: a component defined in here would be
  // a new type on every render and remount the cards mid-drag.
  function renderCard(r: ScoutingListRow) {
    // Only called for players in a column, so the status is set.
    const status = statusOf(r) ?? "observed";
    const step = PIPELINE.indexOf(status);
    const prev = step > 0 ? PIPELINE[step - 1] : status === "discarded" ? "observed" : null;
    const next = step >= 0 && step < PIPELINE.length - 1 ? PIPELINE[step + 1] : null;
    const stepButton =
      "relative z-[1] flex h-7 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-muted ring-1 ring-border transition-colors hover:bg-background hover:text-foreground";

    return (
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
        className={`relative rounded-xl border border-border bg-surface p-2.5 shadow-sm transition-shadow hover:shadow-md ${
          dragId === r.id ? "opacity-40" : ""
        }`}
      >
        <div className="flex items-start gap-2">
          {r.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={r.photoUrl}
              alt=""
              draggable={false}
              className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-border"
            />
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-border text-muted">
              <Icon name="user" className="h-4 w-4" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            {/* Stretched link: the whole card opens the player. */}
            {/* Not draggable itself, or the browser would drag the URL instead of the card. */}
            <Link
              href={`/scouting/${r.id}`}
              draggable={false}
              className="block truncate text-sm font-semibold after:absolute after:inset-0"
            >
              {r.name}
            </Link>
            <div className="truncate text-[11px] text-muted">
              {[
                r.position ? t(`detailedPositionShort_${r.position}`) : null,
                r.age != null ? t("scoutingAgeShort", { age: r.age }) : null,
                r.clubName,
              ]
                .filter(Boolean)
                .join(" · ")}
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleStar(r)}
            aria-pressed={isStarred(r)}
            aria-label={`${isStarred(r) ? t("scoutingRemoveFromShortlist") : t("scoutingAddToShortlist")}: ${r.name}`}
            title={isStarred(r) ? t("scoutingRemoveFromShortlist") : t("scoutingAddToShortlist")}
            className={`relative z-[1] flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-background ${
              isStarred(r) ? "text-amber-500" : "text-muted hover:text-foreground"
            }`}
          >
            <Icon name="star" filled={isStarred(r)} className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <RatingDots value={r.averageOverall} size="h-2 w-2" />
            <span className="text-[11px] font-medium tabular-nums">{formatRating(r.averageOverall, locale)}</span>
          </span>
          {r.latestRecommendation && <RecommendationBadge value={r.latestRecommendation} size="xs" />}
        </div>

        <div className="mt-2 flex items-center gap-1.5 border-t border-border pt-2">
          {prev && (
            <button
              type="button"
              onClick={() => move(r, prev)}
              title={prev === "observed" ? t("scoutingBoardLeave") : t("scoutingBoardMoveToStatus", { status: t(`scoutingStatus_${prev}`) })}
              aria-label={prev === "observed" ? t("scoutingBoardLeave") : t("scoutingBoardMoveToStatus", { status: t(`scoutingStatus_${prev}`) })}
              className={stepButton}
            >
              <Icon name="chevronLeft" className="h-3.5 w-3.5" />
            </button>
          )}
          {next && (
            <button
              type="button"
              onClick={() => move(r, next)}
              title={t("scoutingBoardMoveToStatus", { status: t(`scoutingStatus_${next}`) })}
              className={`${stepButton} min-w-0 flex-1 justify-center`}
            >
              <span className="truncate">{t(`scoutingStatus_${next}`)}</span>
              <Icon name="chevron" className="h-3.5 w-3.5 shrink-0" />
            </button>
          )}
          {/* Any status, incl. "discarded": a native menu behind an icon. */}
          <label
            className={`${stepButton} ml-auto w-7 justify-center px-0`}
            title={t("scoutingBoardMoveTo", { name: r.name })}
          >
            <span aria-hidden className="text-sm leading-none">⋯</span>
            <select
              value={status}
              onChange={(e) => move(r, e.target.value as PlayerStatus)}
              aria-label={t("scoutingBoardMoveTo", { name: r.name })}
              className="absolute inset-0 cursor-pointer opacity-0"
            >
              {PLAYER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t(`scoutingStatus_${s}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </article>
    );
  }

  function renderColumn(status: PlayerStatus, compact = false) {
    const cards = byStatus(status);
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
          const row = rows.find((r) => r.id === dragId);
          if (row) move(row, status);
          setDragId(null);
          setOverColumn(null);
        }}
        className={`flex w-64 shrink-0 flex-col rounded-2xl border-2 p-2 transition-colors lg:w-auto ${
          overColumn === status ? "border-dashed border-accent bg-accent/5" : "border-transparent bg-background/70"
        }`}
      >
        <header className="flex items-center justify-between gap-2 px-1 pb-2 pt-0.5">
          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${STATUS_CLASSES[status]}`}>
            {t(`scoutingStatus_${status}`)}
          </span>
          <span className="text-xs font-medium tabular-nums text-muted">{cards.length}</span>
        </header>
        <div className={`flex flex-col gap-2 ${compact ? "" : "min-h-32"}`}>
          {cards.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-3 py-5 text-center text-[11px] text-muted">
              {dragId ? t("scoutingBoardDropHere") : t("scoutingBoardEmptyColumn")}
            </p>
          ) : (
            cards.map((r) => renderCard(r))
          )}
        </div>
      </section>
    );
  }

  return (
    <div className="mt-6">
      {/* Filters: one row. */}
      <div className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-3 shadow-sm sm:flex-row sm:items-center">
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
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <select
            value={group}
            onChange={(e) => setGroup(e.target.value as PositionGroup | "all")}
            aria-label={t("manualPlayerPositionLabel")}
            className={`${scoutingInputClass} bg-surface sm:w-40`}
          >
            <option value="all">{t("scoutingFilterAllPositions")}</option>
            {POSITION_GROUPS.map((g) => (
              <option key={g} value={g}>
                {t(`scoutingGroup_${g}`)}
              </option>
            ))}
          </select>
          <input
            type="number"
            inputMode="numeric"
            min={14}
            max={45}
            value={maxAge}
            onChange={(e) => setMaxAge(e.target.value)}
            placeholder={t("scoutingBoardMaxAge")}
            aria-label={t("scoutingBoardMaxAge")}
            className={`${scoutingInputClass} bg-surface sm:w-28`}
          />
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="text-xs text-muted">{t("scoutingBoardHowTo")}</p>
        {addable.length > 0 && (
          <select
            value=""
            onChange={(e) => {
              const row = rows.find((r) => r.id === e.target.value);
              if (row) move(row, "following");
            }}
            aria-label={t("scoutingBoardAdd")}
            className={`${scoutingInputClass} w-auto bg-surface py-1.5 text-xs`}
          >
            <option value="">{t("scoutingBoardAdd")}</option>
            {addable.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
                {r.clubName ? ` · ${r.clubName}` : ""}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      {/* Open pipeline: 4 columns on wide screens, swipeable below. */}
      <div className="-mx-6 mt-3 overflow-x-auto px-6 pb-2 lg:mx-0 lg:overflow-visible lg:px-0">
        <div className="flex gap-3 lg:grid lg:grid-cols-3">
          {OPEN.map((status) => renderColumn(status))}
        </div>
      </div>

      {/* Closed outcomes, folded away. Dropping onto the header opens them. */}
      <div className="mt-4">
        <button
          type="button"
          onClick={() => setShowClosed((v) => !v)}
          aria-expanded={showClosed}
          onDragOver={(e) => {
            if (dragId) {
              e.preventDefault();
              setShowClosed(true);
            }
          }}
          className="flex items-center gap-2 text-sm font-medium text-muted hover:text-foreground"
        >
          <Icon name="chevron" className={`h-4 w-4 transition-transform ${showClosed ? "rotate-90" : ""}`} />
          {t("scoutingBoardClosed", { count: closedCount })}
        </button>
        {showClosed && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {CLOSED.map((status) => renderColumn(status, true))}
          </div>
        )}
      </div>
    </div>
  );
}
