"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import Icon from "@/components/Icon";
import type { ComboboxCountry } from "@/components/CountryCombobox";
import type { ScoutingPlayer } from "@/lib/scouting";
import ScoutingPlayerDialog from "./ScoutingPlayerDialog";

// "Editar" on an observed player's page.
export default function ScoutingPlayerButton({
  player,
  countries,
}: {
  player: ScoutingPlayer;
  countries: ComboboxCountry[];
}) {
  const t = useTranslations("dashboard");
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm font-medium text-muted transition-colors hover:border-accent hover:text-foreground"
      >
        <Icon name="pencil" className="h-3.5 w-3.5" />
        {t("editButton")}
      </button>
      {open && <ScoutingPlayerDialog player={player} countries={countries} onClose={() => setOpen(false)} />}
    </>
  );
}
