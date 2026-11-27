import { useTranslations } from "next-intl";
import type { PlayerStatus, Recommendation } from "@/lib/scouting";

// Presentational bits shared by the scouting pages (server and client).

export const RECOMMENDATION_CLASSES: Record<Recommendation, string> = {
  sign: "bg-green-500/10 text-green-700 ring-green-500/30 dark:text-green-400",
  follow: "bg-accent/10 text-accent ring-accent/30",
  review: "bg-amber-500/10 text-amber-700 ring-amber-500/30 dark:text-amber-400",
  discard: "bg-red-500/10 text-red-600 ring-red-500/30 dark:text-red-400",
};

export function RecommendationBadge({ value, size = "sm" }: { value: Recommendation; size?: "sm" | "xs" }) {
  const t = useTranslations("dashboard");
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full font-medium ring-1 ${RECOMMENDATION_CLASSES[value]} ${
        size === "xs" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      }`}
    >
      {t(`scoutingRecommendation_${value}`)}
    </span>
  );
}

// Status pills (coach only). Always shown with their label, never as color
// alone.
export const STATUS_CLASSES: Record<PlayerStatus, string> = {
  observed: "bg-background text-muted ring-border",
  following: "bg-accent/10 text-accent ring-accent/30",
  priority: "bg-amber-500/10 text-amber-700 ring-amber-500/30 dark:text-amber-400",
  negotiating: "bg-violet-500/10 text-violet-700 ring-violet-500/30 dark:text-violet-300",
  signed: "bg-green-500/10 text-green-700 ring-green-500/30 dark:text-green-400",
  discarded: "bg-red-500/10 text-red-600 ring-red-500/30 dark:text-red-400",
};

export function StatusBadge({ value, size = "sm" }: { value: PlayerStatus | null; size?: "sm" | "xs" }) {
  const t = useTranslations("dashboard");
  if (value == null) {
    // No status yet (no report written).
    return <span className={`text-muted ${size === "xs" ? "text-[11px]" : "text-xs"}`}>{t("scoutingStatusNone")}</span>;
  }
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full font-medium ring-1 ${STATUS_CLASSES[value]} ${
        size === "xs" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      }`}
    >
      {t(`scoutingStatus_${value}`)}
    </span>
  );
}

// Comparison series colors: the first three categorical slots (validated
// all-pairs, light and dark), set as local CSS variables on the comparison
// wrapper so they follow the theme. Light orange/aqua sit under 3:1 on white,
// so every value is also in the table below the chart.
export const COMPARE_COLORS_CLASS =
  "[--cmp-0:#257de0] [--cmp-1:#f47230] [--cmp-2:#00b894] dark:[--cmp-0:#338ced] dark:[--cmp-1:#e76624] dark:[--cmp-2:#00a888]";

export const compareColor = (index: number) => `var(--cmp-${index})`;

// On a search/squad result that's already being scouted.
export function AlreadyScoutedBadge() {
  const t = useTranslations("dashboard");
  return (
    <span className="shrink-0 rounded-full bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-accent">
      {t("scoutingAlreadyScouted")}
    </span>
  );
}

// Five dots, the first `value` filled (rounded to the nearest whole dot for
// averages). Read-only — the form has its own picker.
export function RatingDots({ value, size = "h-2.5 w-2.5" }: { value: number | null; size?: string }) {
  const filled = value == null ? 0 : Math.round(value);
  return (
    <span className="inline-flex items-center gap-1" aria-label={value == null ? undefined : `${value.toFixed(1)} / 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={`${size} rounded-full ${n <= filled ? "bg-accent" : "bg-border"}`} />
      ))}
    </span>
  );
}

export function formatRating(value: number | null, locale: string): string {
  if (value == null) return "–";
  return value.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function formatDay(date: string, locale: string): string {
  // "YYYY-MM-DD" as a calendar day, not shifted by the viewer's timezone.
  return new Date(`${date}T12:00:00Z`).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export const scoutingInputClass =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors focus:border-accent";
