"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Icon from "@/components/Icon";
import { normalize } from "@/lib/text";
import type { ScoutingListRow } from "../ScoutingList";
import { StatusBadge, scoutingInputClass } from "../scoutingUi";

// "+ Adicionar ao quadro": a searchable list of the players not on the board
// yet (no status, or only observed). Picking one puts them in "following".
export default function AddToBoard({
  players,
  onAdd,
}: {
  players: ScoutingListRow[];
  onAdd: (player: ScoutingListRow) => void;
}) {
  const t = useTranslations("dashboard");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);

  // Close on a click outside or Escape.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const matches = useMemo(() => {
    const q = normalize(query.trim());
    return q
      ? players.filter((p) => normalize(p.name).includes(q) || (p.clubName != null && normalize(p.clubName).includes(q)))
      : players;
  }, [players, query]);

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setQuery("");
        }}
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-foreground shadow-sm transition-opacity hover:opacity-90"
      >
        <Icon name="plus" className="h-3.5 w-3.5" />
        {t("scoutingBoardAdd")}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t("scoutingBoardAdd")}
          className="absolute right-0 z-20 mt-2 w-80 max-w-[calc(100vw-3rem)] overflow-hidden rounded-2xl border border-border bg-surface shadow-xl"
        >
          <div className="border-b border-border p-3">
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
                <Icon name="search" />
              </span>
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("scoutingSearchPlaceholder")}
                className={`${scoutingInputClass} pl-9`}
              />
            </div>
            <p className="mt-2 text-[11px] text-muted">{t("scoutingBoardAddHint")}</p>
          </div>

          {players.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted">{t("scoutingBoardAddEmpty")}</p>
          ) : matches.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted">{t("scoutingNoMatches")}</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto p-1.5">
              {matches.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onAdd(p);
                      setOpen(false);
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-background"
                  >
                    {p.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.photoUrl} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-border" />
                    ) : (
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-border text-muted">
                        <Icon name="user" className="h-4 w-4" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{p.name}</span>
                      <span className="flex items-center gap-1 truncate text-xs text-muted">
                        {p.clubLogo && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.clubLogo} alt="" className="h-3 w-3 shrink-0 object-contain" />
                        )}
                        <span className="truncate">
                          {[p.position ? t(`detailedPositionShort_${p.position}`) : null, p.clubName]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                    </span>
                    <StatusBadge value={p.tracking?.status ?? null} size="xs" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
