"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import Icon from "@/components/Icon";
import ConfirmDialog from "@/components/ConfirmDialog";
import {
  CRITERION_AREAS,
  POSITION_GROUPS,
  criterionLabel,
  sortCriteria,
  type CriterionArea,
  type PositionGroup,
  type ScoutingCriterion,
} from "@/lib/scouting";
import {
  addScoutingCriterion,
  addSuggestedScoutingCriteria,
  deleteScoutingCriterion,
  moveScoutingCriterion,
  setScoutingCriterionArchived,
  updateScoutingCriterion,
  type ScoutingCriterionInput,
} from "../actions";
import { scoutingInputClass as inputClass } from "../scoutingUi";

const AREA_GROUPS: (CriterionArea | null)[] = [...CRITERION_AREAS, null];

// Form state: the name field always holds text.
type CriterionForm = Omit<ScoutingCriterionInput, "name"> & { name: string };

// Area select + position chips — shared by "add" and "edit".
function CriterionFields({
  value,
  onChange,
}: {
  value: CriterionForm;
  onChange: (next: CriterionForm) => void;
}) {
  const t = useTranslations("dashboard");
  const togglePosition = (g: PositionGroup) =>
    onChange({
      ...value,
      positions: value.positions.includes(g) ? value.positions.filter((p) => p !== g) : [...value.positions, g],
    });

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={value.area ?? ""}
        onChange={(e) => onChange({ ...value, area: (e.target.value || null) as CriterionArea | null })}
        aria-label={t("scoutingCriterionAreaLabel")}
        className={`${inputClass} w-auto py-1.5 text-xs`}
      >
        {CRITERION_AREAS.map((a) => (
          <option key={a} value={a}>
            {t(`scoutingArea_${a}`)}
          </option>
        ))}
        <option value="">{t("scoutingAreaNone")}</option>
      </select>
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label={t("scoutingCriterionPositionsLabel")}>
        {POSITION_GROUPS.map((g) => {
          const on = value.positions.includes(g);
          return (
            <button
              key={g}
              type="button"
              aria-pressed={on}
              onClick={() => togglePosition(g)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 transition-colors ${
                on ? "bg-accent/10 text-accent ring-accent/30" : "text-muted ring-border hover:text-foreground"
              }`}
            >
              {t(`scoutingGroupShort_${g}`)}
            </button>
          );
        })}
        <span className="ml-1 text-[11px] text-muted">
          {value.positions.length === 0 ? t("scoutingCriterionAllPositions") : ""}
        </span>
      </div>
    </div>
  );
}

// The coach's own list of what players are rated on, grouped by area: add,
// edit (name, area, positions), reorder within an area, archive (kept on
// old reports) and restore.
export default function CriteriaManager({ criteria }: { criteria: ScoutingCriterion[] }) {
  const t = useTranslations("dashboard");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [draft, setDraft] = useState<CriterionForm>({ name: "", area: "technical", positions: [] });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editing, setEditing] = useState<CriterionForm>({ name: "", area: null, positions: [] });
  // The name as shown when editing started (to tell a rename apart).
  const [editingLabel, setEditingLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Archived criterion waiting for "delete for good" confirmation.
  const [deleting, setDeleting] = useState<ScoutingCriterion | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const active = sortCriteria(criteria.filter((c) => !c.archivedAt));
  const archived = criteria.filter((c) => c.archivedAt);

  function run(action: () => Promise<void>, after?: () => void) {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      try {
        await action();
        after?.();
        router.refresh();
      } catch {
        setError(t("scoutingCriteriaSaveError"));
      }
    });
  }

  function add() {
    if (!draft.name.trim()) return;
    const input = draft;
    run(() => addScoutingCriterion(input), () => setDraft({ ...input, name: "" }));
  }

  function startEdit(c: ScoutingCriterion) {
    setEditingId(c.id);
    setEditing({ name: criterionLabel(c, t), area: c.area, positions: c.positions });
    setEditingLabel(criterionLabel(c, t));
  }

  function saveEdit() {
    if (!editingId || !editing.name.trim()) return;
    const id = editingId;
    // Name left as shown: keep it (a preset criterion stays translated).
    const input = { ...editing, name: editing.name.trim() === editingLabel ? null : editing.name };
    run(() => updateScoutingCriterion(id, input), () => setEditingId(null));
  }

  function loadSuggested() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      try {
        const added = await addSuggestedScoutingCriteria();
        setNotice(added === 0 ? t("scoutingSuggestedNoneAdded") : t("scoutingSuggestedAdded", { count: added }));
        router.refresh();
      } catch {
        setError(t("scoutingCriteriaSaveError"));
      }
    });
  }

  const positionsLabel = (c: ScoutingCriterion) =>
    c.positions.length === 0
      ? t("scoutingCriterionAllPositions")
      : c.positions.map((g) => t(`scoutingGroupShort_${g}`)).join(" · ");

  const iconButton =
    "flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-background hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <div className="mt-6 space-y-6">
      {/* Add */}
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
          className="space-y-3"
        >
          <div className="flex gap-2">
            <input
              type="text"
              value={draft.name}
              maxLength={60}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder={t("scoutingCriterionPlaceholder")}
              className={inputClass}
            />
            <button
              type="submit"
              disabled={isPending || !draft.name.trim()}
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-foreground shadow-sm disabled:opacity-50"
            >
              <Icon name="plus" className="h-3.5 w-3.5" />
              {t("scoutingCriterionAdd")}
            </button>
          </div>
          <CriterionFields value={draft} onChange={setDraft} />
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <p className="text-xs text-muted">{t("scoutingSuggestedHint")}</p>
          <button
            type="button"
            disabled={isPending}
            onClick={loadSuggested}
            className="rounded-full border border-border px-3.5 py-1.5 text-xs font-medium text-muted transition-colors hover:border-accent hover:text-foreground disabled:opacity-50"
          >
            {t("scoutingSuggestedButton")}
          </button>
        </div>
        {notice && <p className="mt-3 rounded-lg bg-accent/10 px-3 py-2 text-sm text-accent">{notice}</p>}
        {error && <p className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
      </section>

      {/* Active, by area */}
      {active.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border bg-surface p-6 text-center text-sm text-muted">
          {t("scoutingCriteriaEmpty")}
        </p>
      ) : (
        AREA_GROUPS.map((area) => {
          const items = active.filter((c) => c.area === area);
          if (items.length === 0) return null;
          return (
            <section key={area ?? "none"}>
              <h2 className="text-sm font-semibold">{area ? t(`scoutingArea_${area}`) : t("scoutingAreaNone")}</h2>
              <ul className="mt-2 divide-y divide-border rounded-2xl border border-border bg-surface px-4 shadow-sm">
                {items.map((c, i) => (
                  <li key={c.id} className="py-2.5">
                    {editingId === c.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          saveEdit();
                        }}
                        className="space-y-2"
                      >
                        <div className="flex gap-2">
                          <input
                            type="text"
                            autoFocus
                            value={editing.name}
                            maxLength={60}
                            onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.key === "Escape") setEditingId(null);
                            }}
                            className={inputClass}
                          />
                          <button type="submit" disabled={isPending} aria-label={t("saveNoteButton")} className={iconButton}>
                            <Icon name="check" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            aria-label={t("cancelButton")}
                            className={iconButton}
                          >
                            <Icon name="x" />
                          </button>
                        </div>
                        <CriterionFields value={editing} onChange={setEditing} />
                      </form>
                    ) : (
                      <div className="flex items-center gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm">{criterionLabel(c, t)}</div>
                          <div className="truncate text-[11px] text-muted">{positionsLabel(c)}</div>
                        </div>
                        <button
                          type="button"
                          disabled={isPending || i === 0}
                          onClick={() => run(() => moveScoutingCriterion(c.id, "up"))}
                          aria-label={t("scoutingCriterionMoveUp")}
                          className={iconButton}
                        >
                          <Icon name="chevron" className="h-4 w-4 -rotate-90" />
                        </button>
                        <button
                          type="button"
                          disabled={isPending || i === items.length - 1}
                          onClick={() => run(() => moveScoutingCriterion(c.id, "down"))}
                          aria-label={t("scoutingCriterionMoveDown")}
                          className={iconButton}
                        >
                          <Icon name="chevron" className="h-4 w-4 rotate-90" />
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => startEdit(c)}
                          aria-label={t("editButton")}
                          className={iconButton}
                        >
                          <Icon name="pencil" className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => run(() => setScoutingCriterionArchived(c.id, true))}
                          aria-label={t("scoutingCriterionArchive")}
                          title={t("scoutingCriterionArchive")}
                          className={iconButton}
                        >
                          <Icon name="trash" className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}

      {archived.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold">{t("scoutingCriteriaArchivedTitle")}</h2>
          <p className="mt-1 text-xs text-muted">{t("scoutingCriteriaArchivedHint")}</p>
          <ul className="mt-3 divide-y divide-border rounded-2xl border border-border bg-surface px-5">
            {archived.map((c) => (
              <li key={c.id} className="flex items-center gap-2 py-2">
                <span className="flex-1 truncate text-sm text-muted">
                  {criterionLabel(c, t)}
                  {c.area && <span className="ml-1.5 text-[11px]">· {t(`scoutingArea_${c.area}`)}</span>}
                </span>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => run(() => setScoutingCriterionArchived(c.id, false))}
                  className="rounded-full px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent/10 disabled:opacity-50"
                >
                  {t("scoutingCriterionRestore")}
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setDeleting(c)}
                  aria-label={`${t("deleteButton")} ${criterionLabel(c, t)}`}
                  title={t("deleteButton")}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-red-500/10 hover:text-red-600 disabled:opacity-50"
                >
                  <Icon name="trash" className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
          {deleteError && (
            <p role="alert" className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">
              {deleteError}
            </p>
          )}
        </section>
      )}

      <ConfirmDialog
        open={deleting != null}
        title={deleting ? criterionLabel(deleting, t) : undefined}
        message={t("scoutingCriterionDeleteConfirm")}
        isPending={isPending}
        onConfirm={() => {
          if (!deleting) return;
          const id = deleting.id;
          setDeleteError(null);
          startTransition(async () => {
            try {
              await deleteScoutingCriterion(id);
              setDeleting(null);
              router.refresh();
            } catch {
              // Close the dialog so the error underneath the archive shows.
              setDeleting(null);
              setDeleteError(t("scoutingCriterionDeleteError"));
            }
          });
        }}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
