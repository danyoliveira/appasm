"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import Icon from "@/components/Icon";
import ConfirmDialog from "@/components/ConfirmDialog";
import type { ComboboxCountry } from "@/components/CountryCombobox";
import type { ScoutingPlayer } from "@/lib/scouting";
import { deleteScoutingPlayer, updateScoutingPlayer } from "./actions";
import PlayerDetailsForm, { draftFromPlayer, draftToInput, type PlayerDraft } from "./PlayerDetailsForm";

// Edit or delete an observed player. (Adding one is the step-by-step page
// at /scouting/new.)
export default function ScoutingPlayerDialog({
  player,
  countries,
  onClose,
}: {
  player: ScoutingPlayer;
  countries: ComboboxCountry[];
  onClose: () => void;
}) {
  const t = useTranslations("dashboard");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [draft, setDraft] = useState<PlayerDraft>(() => draftFromPlayer(player, countries));
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !confirmDelete) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, confirmDelete]);

  const canSave = !isPending && draft.name.trim().length > 0;

  function save() {
    if (!canSave) return;
    setError(null);
    startTransition(async () => {
      try {
        await updateScoutingPlayer(player.id, draftToInput(draft));
        router.refresh();
        onClose();
      } catch {
        setError(t("scoutingPlayerSaveError"));
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-border bg-surface shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h3 className="text-base font-semibold">{t("scoutingPlayerEditTitle")}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("cancelButton")}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-background hover:text-foreground"
          >
            <Icon name="x" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <PlayerDetailsForm draft={draft} onChange={setDraft} countries={countries} />
          {error && (
            <p className="mt-4 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">{error}</p>
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-border px-5 py-3">
          <button
            type="button"
            disabled={isPending}
            onClick={() => setConfirmDelete(true)}
            className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-500/10 disabled:opacity-50"
          >
            <Icon name="trash" className="h-3.5 w-3.5" />
            {t("deleteButton")}
          </button>
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={onClose}
              className="rounded-full px-4 py-2 text-sm font-medium text-muted hover:text-foreground disabled:opacity-50"
            >
              {t("cancelButton")}
            </button>
            <button
              type="button"
              disabled={!canSave}
              onClick={save}
              className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-accent-foreground shadow-sm disabled:opacity-50"
            >
              {t("saveNoteButton")}
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        message={t("scoutingPlayerDeleteConfirm")}
        isPending={isPending}
        onConfirm={() =>
          startTransition(async () => {
            try {
              await deleteScoutingPlayer(player.id);
              router.push("/scouting");
            } catch {
              setConfirmDelete(false);
              setError(t("scoutingPlayerSaveError"));
            }
          })
        }
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
