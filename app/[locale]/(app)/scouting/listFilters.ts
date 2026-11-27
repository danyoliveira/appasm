// Filtering and sorting the scouting list — pure, so it's testable.
import { normalize } from "@/lib/text";
import type { PlayerStatus, PositionGroup, Recommendation } from "@/lib/scouting";
import type { ScoutingListRow } from "./ScoutingList";

export const SORT_KEYS = ["recent", "rating", "youngest", "reports", "name"] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export interface ListFilters {
  query: string;
  group: PositionGroup | "all";
  // The nationality as shown (localized label); "all" = any.
  country: string;
  ageMin: number | null;
  ageMax: number | null;
  recommendation: Recommendation | "all";
  // "none" = no status yet (no report written).
  status: PlayerStatus | "all" | "none";
}

export const EMPTY_FILTERS: ListFilters = {
  query: "",
  group: "all",
  country: "all",
  ageMin: null,
  ageMax: null,
  recommendation: "all",
  status: "all",
};

export function filterRows(rows: ScoutingListRow[], f: ListFilters): ScoutingListRow[] {
  const q = normalize(f.query.trim());
  const ageFiltered = f.ageMin != null || f.ageMax != null;
  return rows.filter((r) => {
    if (f.group !== "all" && r.group !== f.group) return false;
    if (f.country !== "all" && r.nationalityLabel !== f.country) return false;
    if (ageFiltered) {
      // No known age: can't say it's in range.
      if (r.age == null) return false;
      if (f.ageMin != null && r.age < f.ageMin) return false;
      if (f.ageMax != null && r.age > f.ageMax) return false;
    }
    if (f.recommendation !== "all" && r.latestRecommendation !== f.recommendation) return false;
    if (f.status === "none" && r.tracking?.status != null) return false;
    if (f.status !== "all" && f.status !== "none" && r.tracking?.status !== f.status) return false;
    if (q && !normalize(r.name).includes(q) && !(r.clubName != null && normalize(r.clubName).includes(q))) return false;
    return true;
  });
}

export function sortRows(rows: ScoutingListRow[], sort: SortKey, locale: string): ScoutingListRow[] {
  const byName = (a: ScoutingListRow, b: ScoutingListRow) => a.name.localeCompare(b.name, locale);
  return [...rows].sort((a, b) => {
    switch (sort) {
      case "name":
        return byName(a, b);
      case "rating":
        return (b.averageOverall ?? 0) - (a.averageOverall ?? 0) || byName(a, b);
      case "youngest":
        // Unknown ages last.
        return (a.age ?? Infinity) - (b.age ?? Infinity) || byName(a, b);
      case "reports":
        return b.reportCount - a.reportCount || byName(a, b);
      default:
        // Most recently watched first; players without reports by when added.
        return (b.lastObservedOn ?? b.createdAt).localeCompare(a.lastObservedOn ?? a.createdAt);
    }
  });
}

// The countries the observed players come from, with their flag and how
// many players each — the country filter only offers these.
export function countryOptions(rows: ScoutingListRow[], locale: string): { label: string; flagUrl: string | null; count: number }[] {
  const byLabel = new Map<string, { label: string; flagUrl: string | null; count: number }>();
  for (const r of rows) {
    if (!r.nationalityLabel) continue;
    const entry = byLabel.get(r.nationalityLabel) ?? { label: r.nationalityLabel, flagUrl: r.flagUrl, count: 0 };
    entry.count += 1;
    byLabel.set(r.nationalityLabel, entry);
  }
  return [...byLabel.values()].sort((a, b) => a.label.localeCompare(b.label, locale));
}

// Filters set beyond the defaults (the search box counts as one).
export function activeFilterCount(f: ListFilters): number {
  return [
    f.query.trim() !== "",
    f.group !== "all",
    f.country !== "all",
    f.ageMin != null || f.ageMax != null,
    f.recommendation !== "all",
    f.status !== "all",
  ].filter(Boolean).length;
}
