"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import Icon from "@/components/Icon";
import type { ScoutingCriterion } from "@/lib/scouting";
import {
  addScoutingCriterion,
  moveScoutingCriterion,
  renameScoutingCriterion,
  setScoutingCriterionArchived,
} from "../actions";
import { scoutingInputClass as inputClass } from "../scoutingUi";

// The coach's own list of what players are rated on: add, rename, reorder,
// archive (kept on old reports) and restore.
export default function CriteriaManager({ criteria }: { criteria: ScoutingCriterion[] }) {
  const t = useTranslations("dashboard");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const active = criteria.filter((c) => !c.archivedAt);
  const archived = criteria.filter((c) => c.archivedAt);

  function run(action: () => Promise<void>, after?: () => void) {
    setError(null);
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
    const name = newName.trim();
    if (!name) return;
    run(() => addScoutingCriterion(name), () => setNewName(""));
  }

  function saveRename() {
    const name = editingName.trim();
    if (!editingId || !name) return;
    const id = editingId;
    run(() => renameScoutingCriterion(id, name), () => setEditingId(null));
  }

  const iconButton =
    "flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-background hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <div className="mt-6 space-y-6">
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={newName}
            maxLength={60}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={t("scoutingCriterionPlaceholder")}
            className={inputClass}
          />
          <button
            type="submit"
            disabled={isPending || !newName.trim()}
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-foreground shadow-sm disabled:opacity-50"
          >
            <Icon name="plus" className="h-3.5 w-3.5" />
            {t("scoutingCriterionAdd")}
          </button>
        </form>

        {active.length === 0 ? (
          <p className="mt-4 text-center text-sm text-muted">{t("scoutingCriteriaEmpty")}</p>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {active.map((c, i) => (
              <li key={c.id} className="flex items-center gap-2 py-2">
                {editingId === c.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveRename();
                    }}
                    className="flex flex-1 gap-2"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={editingName}
                      maxLength={60}
                      onChange={(e) => setEditingName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      className={inputClass}
                    />
                    <button type="submit" disabled={isPending} aria-label={t("saveNoteButton")} className={iconButton}>
                      <Icon name="check" />
                    </button>
                    <button type="button" onClick={() => setEditingId(null)} aria-label={t("cancelButton")} className={iconButton}>
                      <Icon name="x" />
                    </button>
                  </form>
                ) : (
                  <>
                    <span className="flex-1 truncate text-sm">{c.name}</span>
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
                      disabled={isPending || i === active.length - 1}
                      onClick={() => run(() => moveScoutingCriterion(c.id, "down"))}
                      aria-label={t("scoutingCriterionMoveDown")}
                      className={iconButton}
                    >
                      <Icon name="chevron" className="h-4 w-4 rotate-90" />
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        setEditingId(c.id);
                        setEditingName(c.name);
                      }}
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
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        {error && <p className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
      </section>

      {archived.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold">{t("scoutingCriteriaArchivedTitle")}</h2>
          <p className="mt-1 text-xs text-muted">{t("scoutingCriteriaArchivedHint")}</p>
          <ul className="mt-3 divide-y divide-border rounded-2xl border border-border bg-surface px-5">
            {archived.map((c) => (
              <li key={c.id} className="flex items-center gap-2 py-2">
                <span className="flex-1 truncate text-sm text-muted">{c.name}</span>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => run(() => setScoutingCriterionArchived(c.id, false))}
                  className="rounded-full px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent/10 disabled:opacity-50"
                >
                  {t("scoutingCriterionRestore")}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
