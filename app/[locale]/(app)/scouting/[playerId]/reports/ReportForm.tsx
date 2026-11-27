"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter as useNextRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import Icon from "@/components/Icon";
import ConfirmDialog from "@/components/ConfirmDialog";
import type { ComboboxCountry } from "@/components/CountryCombobox";
import {
  CRITERION_AREAS,
  criterionAppliesTo,
  criterionLabel,
  positionGroup,
  sortCriteria,
  MAX_VIDEO_LINKS,
  RECOMMENDATIONS,
  REPORT_TYPES,
  VIEWINGS,
  type ClubRef,
  type Recommendation,
  type ReportType,
  type ScoutingCriterion,
  type ScoutingReport,
  type Viewing,
} from "@/lib/scouting";
import { DETAILED_POSITIONS, type DetailedPosition } from "../../../club/playerProfile";
import { saveScoutingReport } from "../../actions";
import ClubPicker from "../../ClubPicker";
import { RECOMMENDATION_CLASSES, scoutingInputClass as inputClass } from "../../scoutingUi";

// 1–5 picker; clicking the current score again clears it (when allowed).
function ScorePicker({
  value,
  onChange,
  allowClear,
  label,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  allowClear: boolean;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => {
        const active = value != null && n <= value;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n}`}
            onClick={() => onChange(allowClear && value === n ? null : n)}
            className={`flex h-8 w-8 items-center justify-center rounded-lg text-sm font-semibold tabular-nums transition-colors ${
              active ? "bg-accent text-accent-foreground" : "bg-background text-muted ring-1 ring-border hover:text-foreground"
            }`}
          >
            {n}
          </button>
        );
      })}
    </div>
  );
}

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}

function todayIso() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export default function ReportForm({
  playerId,
  report,
  criteria,
  defaults,
  countries,
  backLabel,
  children,
}: {
  playerId: string;
  report: ScoutingReport | null;
  // Active criteria, plus any archived ones this report already rated.
  criteria: ScoutingCriterion[];
  // For a new report: the player's usual position and current club.
  defaults: { position: DetailedPosition | null; club: ClubRef | null };
  countries: ComboboxCountry[];
  // The "← back" link above the page title, guarded like every other way out.
  backLabel: string;
  // Page title, between the back link and the form.
  children: React.ReactNode;
}) {
  const t = useTranslations("dashboard");
  const router = useRouter();
  const nextRouter = useNextRouter();
  const [isPending, startTransition] = useTransition();

  const [reportType, setReportType] = useState<ReportType>(report?.reportType ?? "match");
  const [observedOn, setObservedOn] = useState(report?.observedOn ?? todayIso());
  const [viewing, setViewing] = useState<Viewing | null>(report?.viewing ?? null);
  const [matchLabel, setMatchLabel] = useState(report?.matchLabel ?? "");
  const [competition, setCompetition] = useState(report?.competition ?? "");
  const [minutes, setMinutes] = useState(report?.minutesWatched != null ? String(report.minutesWatched) : "");
  const [position, setPosition] = useState<DetailedPosition | "">(report ? (report.positionPlayed ?? "") : (defaults.position ?? ""));
  // The player's club when the report is written (defaults to their club now).
  const [club, setClub] = useState<ClubRef | null>(
    report ? (report.clubName ? { id: report.clubId, name: report.clubName, logo: report.clubLogo } : null) : defaults.club,
  );
  const [overall, setOverall] = useState<number | null>(report?.overallRating ?? null);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(report?.recommendation ?? null);
  const [ratings, setRatings] = useState<Record<string, number>>(report?.ratings ?? {});
  const [strengths, setStrengths] = useState(report?.strengths ?? "");
  const [weaknesses, setWeaknesses] = useState(report?.weaknesses ?? "");
  const [summary, setSummary] = useState(report?.summary ?? "");
  const [videoLinks, setVideoLinks] = useState<string[]>(report?.videoLinks.length ? report.videoLinks : [""]);
  const [error, setError] = useState<string | null>(null);

  const missing = !observedOn || overall == null || recommendation == null;
  const backHref = `/scouting/${playerId}`;

  // Unsaved changes: the form compared with how it started.
  const snapshot = JSON.stringify([
    reportType, observedOn, viewing, matchLabel, competition, minutes, position, club,
    overall, recommendation, ratings, strengths, weaknesses, summary, videoLinks,
  ]);
  const [initialSnapshot] = useState(snapshot);
  const dirty = snapshot !== initialSnapshot;
  // Set once leaving is confirmed (or after saving), so the guard lets go.
  const leaving = useRef(false);
  // Where the coach asked to go while there were unsaved changes: an in-app
  // href, or "back" for this form's own back/cancel buttons.
  const [pendingLeave, setPendingLeave] = useState<string | null>(null);

  // Closing the tab or reloading.
  useEffect(() => {
    if (!dirty) return;
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (leaving.current) return;
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  // Any in-app link (sidebar, header…): ask first.
  useEffect(() => {
    if (!dirty) return;
    function onClick(e: MouseEvent) {
      if (leaving.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const anchor = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      e.preventDefault();
      e.stopPropagation();
      setPendingLeave(url.pathname + url.search + url.hash);
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [dirty]);

  function goBack() {
    if (dirty && !leaving.current) setPendingLeave("back");
    else router.push(backHref);
  }

  function confirmLeave() {
    const target = pendingLeave;
    leaving.current = true;
    setPendingLeave(null);
    if (target === "back" || target == null) router.push(backHref);
    // Already a full, localized path — the plain Next router takes it as is.
    else nextRouter.push(target);
  }

  // Criteria for the position the player is rated in: where they played
  // (match report), else their usual position. Scored ones always stay.
  const [showAllCriteria, setShowAllCriteria] = useState(false);
  const group = positionGroup((reportType === "match" && position) || defaults.position);
  const applicable = criteria.filter((c) => criterionAppliesTo(c, group) || ratings[c.id] != null);
  const hiddenCount = criteria.length - applicable.length;
  const shownCriteria = showAllCriteria ? criteria : applicable;
  const criteriaByArea = [...CRITERION_AREAS, null]
    .map((area) => ({ area, items: sortCriteria(shownCriteria.filter((c) => c.area === area)) }))
    .filter((g) => g.items.length > 0);

  function setRating(id: string, value: number | null) {
    setRatings((prev) => {
      const next = { ...prev };
      if (value == null) delete next[id];
      else next[id] = value;
      return next;
    });
  }

  function save() {
    if (missing || isPending) {
      setError(t("scoutingReportMissing"));
      return;
    }
    setError(null);
    const minutesNumber = minutes.trim() === "" ? null : Number(minutes);
    startTransition(async () => {
      try {
        await saveScoutingReport(playerId, report?.id ?? null, {
          reportType,
          observedOn,
          viewing,
          matchLabel: matchLabel || null,
          competition: competition || null,
          minutesWatched: minutesNumber != null && Number.isFinite(minutesNumber) ? Math.round(minutesNumber) : null,
          positionPlayed: position || null,
          club,
          overallRating: overall!,
          recommendation: recommendation!,
          ratings,
          strengths: strengths || null,
          weaknesses: weaknesses || null,
          summary: summary || null,
          videoLinks,
        });
        leaving.current = true;
        router.push(backHref);
        router.refresh();
      } catch {
        setError(t("scoutingReportSaveError"));
      }
    });
  }

  const card = "rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6";
  const cardTitle = "text-sm font-semibold";

  return (
    <div>
      <button type="button" onClick={goBack} className="text-sm text-muted hover:text-foreground">
        ← {backLabel}
      </button>
      {children}
    <div className="mt-6 space-y-5">
      {/* Context */}
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={cardTitle}>{t("scoutingContextTitle")}</h2>
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-background p-0.5">
            {REPORT_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setReportType(type)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  reportType === type ? "bg-surface text-foreground shadow-sm" : "text-muted"
                }`}
              >
                {t(`scoutingReportType_${type}`)}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-1 text-xs text-muted">{t(`scoutingReportTypeHint_${reportType}`)}</p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label={t("scoutingObservedOnLabel")}>
            <input type="date" value={observedOn} onChange={(e) => setObservedOn(e.target.value)} className={inputClass} />
          </Field>
          <div>
            <span className="mb-1.5 block text-xs font-medium text-muted">{t("scoutingClubAtTimeLabel")}</span>
            <ClubPicker value={club} onChange={setClub} countries={countries} />
          </div>

          {reportType === "match" && (
            <>
              <Field label={t("scoutingMatchLabel")} className="sm:col-span-2">
                <input
                  type="text"
                  value={matchLabel}
                  onChange={(e) => setMatchLabel(e.target.value)}
                  placeholder={t("scoutingMatchPlaceholder")}
                  className={inputClass}
                />
              </Field>
              <Field label={t("scoutingCompetitionLabel")}>
                <input
                  type="text"
                  value={competition}
                  onChange={(e) => setCompetition(e.target.value)}
                  placeholder={t("scoutingCompetitionPlaceholder")}
                  className={inputClass}
                />
              </Field>
              <Field label={t("scoutingMinutesLabel")}>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={200}
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <div>
                <span className="mb-1.5 block text-xs font-medium text-muted">{t("scoutingViewingLabel")}</span>
                <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-background p-0.5">
                  {VIEWINGS.map((v) => (
                    <button
                      key={v}
                      type="button"
                      // Clicking the selected option again clears it (optional).
                      onClick={() => setViewing(viewing === v ? null : v)}
                      className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                        viewing === v ? "bg-surface text-foreground shadow-sm" : "text-muted"
                      }`}
                    >
                      {t(`scoutingViewing_${v}`)}
                    </button>
                  ))}
                </div>
              </div>
              <Field label={t("scoutingPositionPlayedLabel")}>
                <select
                  value={position}
                  onChange={(e) => setPosition(e.target.value as DetailedPosition | "")}
                  className={inputClass}
                >
                  <option value="">–</option>
                  {DETAILED_POSITIONS.map((p) => (
                    <option key={p} value={p}>
                      {t(`detailedPosition_${p}`)}
                    </option>
                  ))}
                </select>
              </Field>
            </>
          )}
        </div>
      </section>

      {/* Verdict */}
      <section className={card}>
        <h2 className={cardTitle}>{t("scoutingVerdictTitle")}</h2>
        <div className="mt-4 space-y-4">
          <div>
            <span className="mb-1.5 block text-xs font-medium text-muted">{t("scoutingOverallLabel")} *</span>
            <ScorePicker value={overall} onChange={setOverall} allowClear={false} label={t("scoutingOverallLabel")} />
          </div>
          <div>
            <span className="mb-1.5 block text-xs font-medium text-muted">{t("scoutingStatRecommendation")} *</span>
            <div className="flex flex-wrap gap-2">
              {RECOMMENDATIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRecommendation(r)}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 transition-colors ${
                    recommendation === r
                      ? RECOMMENDATION_CLASSES[r]
                      : "text-muted ring-border hover:bg-background hover:text-foreground"
                  }`}
                >
                  {t(`scoutingRecommendation_${r}`)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Criteria */}
      {criteria.length > 0 && (
        <section className={card}>
          <h2 className={cardTitle}>{t("scoutingCriteriaTitle")}</h2>
          <p className="mt-1 text-xs text-muted">{t("scoutingCriteriaOptionalHint")}</p>
          {group && hiddenCount > 0 && (
            <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-muted">
              <span>{t("scoutingCriteriaForPosition", { group: t(`scoutingGroup_${group}`) })}</span>
              <button
                type="button"
                onClick={() => setShowAllCriteria((v) => !v)}
                className="font-medium text-accent hover:underline"
              >
                {showAllCriteria ? t("scoutingCriteriaShowPosition") : t("scoutingCriteriaShowAll", { count: hiddenCount })}
              </button>
            </p>
          )}
          <div className="mt-2 space-y-4">
            {criteriaByArea.map(({ area, items }) => (
              <div key={area ?? "none"}>
                <h3 className="mt-2 text-[11px] font-semibold uppercase tracking-wide text-muted">
                  {area ? t(`scoutingArea_${area}`) : t("scoutingAreaNone")}
                </h3>
                <div className="divide-y divide-border">
                  {items.map((c) => (
                    <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span className={`text-sm ${c.archivedAt ? "text-muted" : ""}`}>
                        {criterionLabel(c, t)}
                        {c.archivedAt && <span className="ml-1.5 text-[11px]">({t("scoutingCriterionArchived")})</span>}
                      </span>
                      <ScorePicker
                        value={ratings[c.id] ?? null}
                        onChange={(v) => setRating(c.id, v)}
                        allowClear
                        label={criterionLabel(c, t)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Notes */}
      <section className={card}>
        <h2 className={cardTitle}>{t("scoutingNotesTitle")}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label={t("scoutingStrengthsLabel")}>
            <textarea rows={4} value={strengths} onChange={(e) => setStrengths(e.target.value)} className={inputClass} />
          </Field>
          <Field label={t("scoutingWeaknessesLabel")}>
            <textarea rows={4} value={weaknesses} onChange={(e) => setWeaknesses(e.target.value)} className={inputClass} />
          </Field>
          <Field label={t("scoutingSummaryLabel")} className="sm:col-span-2">
            <textarea
              rows={5}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder={t("scoutingSummaryPlaceholder")}
              className={inputClass}
            />
          </Field>
        </div>
      </section>

      {/* Video */}
      <section className={card}>
        <h2 className={cardTitle}>{t("scoutingVideoTitle")}</h2>
        <div className="mt-4 space-y-2">
          {videoLinks.map((link, i) => (
            <div key={i} className="flex gap-2">
              <input
                type="url"
                value={link}
                onChange={(e) => setVideoLinks((prev) => prev.map((l, j) => (j === i ? e.target.value : l)))}
                placeholder="https://"
                className={inputClass}
              />
              <button
                type="button"
                onClick={() =>
                  setVideoLinks((prev) => (prev.length === 1 ? [""] : prev.filter((_, j) => j !== i)))
                }
                aria-label={t("deleteButton")}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-red-500/10 hover:text-red-600"
              >
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>
          ))}
          {videoLinks.length < MAX_VIDEO_LINKS && (
            <button
              type="button"
              onClick={() => setVideoLinks((prev) => [...prev, ""])}
              className="flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
            >
              <Icon name="plus" className="h-3.5 w-3.5" />
              {t("scoutingAddVideoLink")}
            </button>
          )}
        </div>
      </section>

      {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          disabled={isPending}
          onClick={goBack}
          className="rounded-full px-4 py-2 text-sm font-medium text-muted hover:text-foreground disabled:opacity-50"
        >
          {t("cancelButton")}
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={save}
          className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-accent-foreground shadow-sm disabled:opacity-50"
        >
          {isPending ? t("savingClub") : t("saveNoteButton")}
        </button>
      </div>
    </div>

      <ConfirmDialog
        open={pendingLeave != null}
        title={t("scoutingLeaveConfirmTitle")}
        message={t("scoutingLeaveConfirmMessage")}
        confirmLabel={t("scoutingLeaveConfirmButton")}
        cancelLabel={t("scoutingKeepEditing")}
        onConfirm={confirmLeave}
        onCancel={() => setPendingLeave(null)}
      />
    </div>
  );
}
