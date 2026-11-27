"use client";

import { useMemo, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import Icon from "@/components/Icon";
import ConfirmDialog from "@/components/ConfirmDialog";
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
import { deleteScoutingPlayer, setScoutingPlayerShortlisted } from "./actions";
import {
  EMPTY_FILTERS,
  SORT_KEYS,
  activeFilterCount,
  countryOptions,
  filterRows,
  sortRows,
  type ListFilters,
  type SortKey,
} from "./listFilters";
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


// Every observed player as a table: who, average rating, the latest report's
// recommendation and (coach only) the status of the coach's decision, each
// under its own heading. One filter bar; a star adds to the shortlist;
// "Comparar" picks up to three players to compare side by side.
export default function ScoutingList({ rows, isCoach }: { rows: ScoutingListRow[]; isCoach: boolean }) {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [filters, setFilters] = useState<ListFilters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<SortKey>("recent");
  const setFilter = <K extends keyof ListFilters>(key: K, value: ListFilters[K]) =>
    setFilters((f) => ({ ...f, [key]: value }));

  const [comparing, setComparing] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  // Shortlist stars toggled here (shown at once, rolled back on failure).
  const [starred, setStarred] = useState<Record<string, boolean>>({});
  const [starError, setStarError] = useState(false);
  const [deleting, setDeleting] = useState<ScoutingListRow | null>(null);
  // Name of the player whose deletion just failed.
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isStarred = (r: ScoutingListRow) => starred[r.id] ?? r.tracking?.shortlisted ?? false;
  const countries = useMemo(() => countryOptions(rows, locale), [rows, locale]);
  const visible = useMemo(() => sortRows(filterRows(rows, filters), sort, locale), [rows, filters, sort, locale]);
  const activeCount = activeFilterCount(filters);

  // Active filters as removable chips (the search box shows itself).
  const chips: { key: string; label: React.ReactNode; clear: () => void }[] = [];
  if (filters.group !== "all") {
    chips.push({ key: "group", label: t(`scoutingGroup_${filters.group}`), clear: () => setFilter("group", "all") });
  }
  if (filters.country !== "all") {
    const flag = countries.find((c) => c.label === filters.country)?.flagUrl;
    chips.push({
      key: "country",
      label: (
        <span className="flex items-center gap-1.5">
          {flag && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={flag} alt="" className="h-2.5 w-3.5 rounded-[2px] object-cover" />
          )}
          {filters.country}
        </span>
      ),
      clear: () => setFilter("country", "all"),
    });
  }
  if (filters.ageMin != null || filters.ageMax != null) {
    chips.push({
      key: "age",
      label:
        filters.ageMin != null && filters.ageMax != null
          ? t("scoutingAgeRange", { min: filters.ageMin, max: filters.ageMax })
          : filters.ageMin != null
            ? t("scoutingAgeFrom", { min: filters.ageMin })
            : t("scoutingAgeUpTo", { max: filters.ageMax ?? 0 }),
      clear: () => setFilters((f) => ({ ...f, ageMin: null, ageMax: null })),
    });
  }
  if (filters.recommendation !== "all") {
    chips.push({
      key: "recommendation",
      label: t(`scoutingRecommendation_${filters.recommendation}`),
      clear: () => setFilter("recommendation", "all"),
    });
  }
  if (filters.status !== "all") {
    chips.push({
      key: "status",
      label: filters.status === "none" ? t("scoutingStatusNone") : t(`scoutingStatus_${filters.status}`),
      clear: () => setFilter("status", "all"),
    });
  }

  function parseAge(value: string): number | null {
    const n = Number(value);
    return value.trim() === "" || !Number.isFinite(n) ? null : Math.max(0, Math.min(60, Math.round(n)));
  }

  function toggleSelected(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= MAX_COMPARE ? prev : [...prev, id],
    );
  }

  function toggleStar(r: ScoutingListRow) {
    const next = !isStarred(r);
    setStarred((s) => ({ ...s, [r.id]: next }));
    setStarError(false);
    startTransition(async () => {
      try {
        await setScoutingPlayerShortlisted(r.id, next);
        router.refresh();
      } catch {
        setStarred((s) => ({ ...s, [r.id]: !next }));
        setStarError(true);
      }
    });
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

  const fieldClass = `${scoutingInputClass} h-9 bg-surface py-0`;
  // Desktop columns: [tick] player · rating · recommendation · [status] · [actions]
  const columns = [
    comparing ? "2rem" : null,
    "minmax(0,1fr)",
    "8.5rem",
    "9rem",
    isCoach ? "8.5rem" : null,
    isCoach ? "4.75rem" : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="mt-6">
      {/* Filters: search + sort on top, labelled filters below, active ones as chips. */}
      <div className="rounded-2xl border border-border bg-surface shadow-sm">
        <div className="flex flex-col gap-2 border-b border-border p-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
              <Icon name="search" />
            </span>
            <input
              type="search"
              value={filters.query}
              onChange={(e) => setFilter("query", e.target.value)}
              placeholder={t("scoutingSearchPlaceholder")}
              className={`${fieldClass} pl-9`}
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="flex flex-1 items-center gap-2 sm:flex-none">
              <span className="shrink-0 text-xs text-muted">{t("scoutingSortBy")}</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                className={`${fieldClass} sm:w-48`}
              >
                {SORT_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {t(`scoutingSort_${k}`)}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => {
                setComparing((v) => !v);
                setSelected([]);
              }}
              aria-pressed={comparing}
              aria-label={comparing ? t("scoutingCompareCancel") : t("scoutingCompareButton")}
              className={`flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-medium ring-1 transition-colors ${
                comparing ? "bg-accent/10 text-accent ring-accent/30" : "text-muted ring-border hover:text-foreground"
              }`}
            >
              <Icon name="compare" className="h-4 w-4" />
              <span className="hidden sm:inline">{comparing ? t("scoutingCompareCancel") : t("scoutingCompareButton")}</span>
            </button>
          </div>
        </div>

        <div className={`grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 ${isCoach ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
          <FilterField label={t("manualPlayerPositionLabel")}>
            <select
              value={filters.group}
              onChange={(e) => setFilter("group", e.target.value as PositionGroup | "all")}
              className={fieldClass}
            >
              <option value="all">{t("scoutingFilterAny")}</option>
              {POSITION_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {t(`scoutingGroup_${g}`)}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label={t("scoutingFilterCountry")}>
            <select value={filters.country} onChange={(e) => setFilter("country", e.target.value)} className={fieldClass}>
              <option value="all">{t("scoutingFilterAny")}</option>
              {countries.map((c) => (
                <option key={c.label} value={c.label}>
                  {c.label} ({c.count})
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label={t("scoutingStatAge")}>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={60}
                value={filters.ageMin ?? ""}
                onChange={(e) => setFilter("ageMin", parseAge(e.target.value))}
                placeholder={t("scoutingAgeMinPlaceholder")}
                aria-label={t("scoutingAgeMinLabel")}
                className={`${fieldClass} px-2 text-center`}
              />
              <span className="text-muted">–</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={60}
                value={filters.ageMax ?? ""}
                onChange={(e) => setFilter("ageMax", parseAge(e.target.value))}
                placeholder={t("scoutingAgeMaxPlaceholder")}
                aria-label={t("scoutingAgeMaxLabel")}
                className={`${fieldClass} px-2 text-center`}
              />
            </div>
          </FilterField>
          <FilterField label={t("scoutingLatestRecommendation")}>
            <select
              value={filters.recommendation}
              onChange={(e) => setFilter("recommendation", e.target.value as Recommendation | "all")}
              className={fieldClass}
            >
              <option value="all">{t("scoutingFilterAny")}</option>
              {RECOMMENDATIONS.map((r) => (
                <option key={r} value={r}>
                  {t(`scoutingRecommendation_${r}`)}
                </option>
              ))}
            </select>
          </FilterField>
          {isCoach && (
            <FilterField label={t("scoutingStatusLabel")}>
              <select
                value={filters.status}
                onChange={(e) => setFilter("status", e.target.value as PlayerStatus | "all" | "none")}
                className={fieldClass}
              >
                <option value="all">{t("scoutingFilterAny")}</option>
                <option value="none">{t("scoutingStatusNone")}</option>
                {PLAYER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {t(`scoutingStatus_${st}`)}
                  </option>
                ))}
              </select>
            </FilterField>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2">
          <span className="text-xs font-medium tabular-nums text-muted">
            {t("scoutingResultsCount", { count: visible.length, total: rows.length })}
          </span>
          {chips.map((chip) => (
            <span
              key={chip.key}
              className="flex items-center gap-1 rounded-full bg-accent/10 py-0.5 pl-2.5 pr-1 text-xs font-medium text-accent"
            >
              {chip.label}
              <button
                type="button"
                onClick={chip.clear}
                aria-label={t("scoutingRemoveFilter")}
                className="flex h-4 w-4 items-center justify-center rounded-full hover:bg-accent/20"
              >
                <Icon name="x" className="h-3 w-3" />
              </button>
            </span>
          ))}
          {activeCount > 0 && (
            <button
              type="button"
              onClick={() => setFilters(EMPTY_FILTERS)}
              className="ml-auto text-xs font-medium text-muted hover:text-foreground"
            >
              {t("scoutingClearFilters")}
            </button>
          )}
        </div>
      </div>

      {comparing && (
        <div className="sticky top-14 z-10 mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-accent/30 bg-surface px-4 py-2.5 shadow-sm md:top-2">
          <span className="flex-1 text-sm">{t("scoutingCompareHint", { count: selected.length, max: MAX_COMPARE })}</span>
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

      {(deleteError || starError) && (
        <div
          role="alert"
          className="mt-3 flex items-center gap-2 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400"
        >
          <span className="flex-1">
            {deleteError ? t("scoutingPlayerDeleteError", { name: deleteError }) : t("scoutingTrackingError")}
          </span>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setStarError(false);
            }}
            aria-label={t("cancelButton")}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md hover:bg-red-500/10"
          >
            <Icon name="x" className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {visible.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-border bg-surface p-6 text-center text-sm text-muted">
          {t("scoutingNoMatches")}
        </p>
      ) : (
        <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
          {/* Column headings (desktop) — what each column means, spelled out. */}
          <div
            className="hidden items-center gap-3 border-b border-border bg-background/60 px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted md:grid md:[grid-template-columns:var(--cols)]"
            style={{ ["--cols" as string]: columns }}
          >
            {comparing && <span />}
            <span>{t("scoutingColumnPlayer")}</span>
            <span title={t("scoutingColumnRatingHint")}>{t("scoutingStatAverage")}</span>
            <span title={t("scoutingColumnRecommendationHint")}>{t("scoutingLatestRecommendation")}</span>
            {isCoach && <span title={t("scoutingColumnStatusHint")}>{t("scoutingStatusLabel")}</span>}
            {isCoach && <span />}
          </div>

          <ul className="divide-y divide-border">
            {visible.map((r) => (
              <li
                key={r.id}
                className={`relative flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-background/60 md:grid md:items-center md:gap-x-3 md:[grid-template-columns:var(--cols)] ${
                  isCoach ? "pr-24 md:pr-4" : ""
                }`}
                style={{ ["--cols" as string]: columns }}
              >
                {comparing && (
                  <input
                    type="checkbox"
                    checked={selected.includes(r.id)}
                    disabled={!selected.includes(r.id) && selected.length >= MAX_COMPARE}
                    onChange={() => toggleSelected(r.id)}
                    aria-label={r.name}
                    className="relative z-[1] h-4 w-4 accent-[var(--accent)]"
                  />
                )}

                {/* Player — the whole row opens their page (stretched link). */}
                <div className="flex min-w-0 items-center gap-3">
                  {r.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.photoUrl} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-border" />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-border text-muted">
                      <Icon name="user" className="h-5 w-5" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/scouting/${r.id}`}
                        className="truncate text-sm font-semibold after:absolute after:inset-0 hover:underline"
                      >
                        {r.name}
                      </Link>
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
                </div>

                {/* On phones the three values sit on one labelled line. */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 md:contents">
                  <div className="flex flex-col">
                    <span className="text-[10px] uppercase tracking-wide text-muted md:hidden">{t("scoutingStatAverage")}</span>
                    <span className="flex items-center gap-2">
                      <RatingDots value={r.averageOverall} />
                      <span className="text-xs font-medium tabular-nums">{formatRating(r.averageOverall, locale)}</span>
                    </span>
                    <span className="mt-0.5 text-[11px] text-muted">
                      {r.reportCount === 0
                        ? t("scoutingNoReportsShort")
                        : `${t("scoutingReportsCount", { count: r.reportCount })} · ${formatDay(r.lastObservedOn!, locale)}`}
                    </span>
                  </div>
                  <div className="flex flex-col items-start">
                    <span className="text-[10px] uppercase tracking-wide text-muted md:hidden">
                      {t("scoutingLatestRecommendation")}
                    </span>
                    {r.latestRecommendation ? (
                      <RecommendationBadge value={r.latestRecommendation} size="xs" />
                    ) : (
                      <span className="text-xs text-muted">–</span>
                    )}
                  </div>
                  {isCoach && (
                    <div className="flex flex-col items-start">
                      <span className="text-[10px] uppercase tracking-wide text-muted md:hidden">{t("scoutingStatusLabel")}</span>
                      {r.tracking ? <StatusBadge value={r.tracking.status} size="xs" /> : <span className="text-xs text-muted">–</span>}
                    </div>
                  )}
                </div>

                {isCoach && (
                  <div className="absolute right-2 top-2 z-[1] flex items-center md:static md:justify-end">
                    <button
                      type="button"
                      onClick={() => toggleStar(r)}
                      disabled={isPending}
                      aria-pressed={isStarred(r)}
                      aria-label={`${isStarred(r) ? t("scoutingRemoveFromShortlist") : t("scoutingAddToShortlist")}: ${r.name}`}
                      title={isStarred(r) ? t("scoutingRemoveFromShortlist") : t("scoutingAddToShortlist")}
                      className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors hover:bg-background ${
                        isStarred(r) ? "text-amber-500" : "text-muted hover:text-foreground"
                      }`}
                    >
                      <Icon name="star" filled={isStarred(r)} className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(r)}
                      aria-label={`${t("deleteButton")} ${r.name}`}
                      title={t("deleteButton")}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-red-500/10 hover:text-red-600"
                    >
                      <Icon name="trash" className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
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

// A labelled filter control.
function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</span>
      {children}
    </label>
  );
}
