"use client";

import { useTranslations } from "next-intl";
import Icon from "@/components/Icon";
import CountryCombobox, { type ComboboxCountry } from "@/components/CountryCombobox";
import { findCountryForNationality } from "@/lib/api-football/flags";
import type { ClubRef, ScoutingPlayer } from "@/lib/scouting";
import { DETAILED_POSITIONS, PREFERRED_FEET, type DetailedPosition, type PreferredFoot } from "../club/playerProfile";
import type { ScoutingPlayerInput } from "./actions";
import ClubPicker from "./ClubPicker";
import { scoutingInputClass as inputClass } from "./scoutingUi";

// What the coach can edit about an observed player, as form state.
export interface PlayerDraft {
  name: string;
  photoUrl: string | null;
  birthDate: string;
  nationality: string | null;
  position: DetailedPosition | "";
  foot: PreferredFoot | "";
  club: ClubRef | null;
}

export const EMPTY_DRAFT: PlayerDraft = {
  name: "",
  photoUrl: null,
  birthDate: "",
  nationality: null,
  position: "",
  foot: "",
  club: null,
};

export function draftFromPlayer(player: ScoutingPlayer, countries: ComboboxCountry[]): PlayerDraft {
  return {
    name: player.name,
    photoUrl: player.photoUrl,
    birthDate: player.birthDate ?? "",
    nationality: findCountryForNationality(countries, player.nationality)?.name ?? player.nationality,
    position: player.position ?? "",
    foot: player.preferredFoot ?? "",
    club: player.clubName ? { id: player.clubId, name: player.clubName, logo: player.clubLogo } : null,
  };
}

export function draftToInput(draft: PlayerDraft): ScoutingPlayerInput {
  return {
    name: draft.name.trim(),
    photoUrl: draft.photoUrl,
    birthDate: draft.birthDate || null,
    nationality: draft.nationality,
    position: draft.position || null,
    preferredFoot: draft.foot || null,
    club: draft.club,
  };
}

export default function PlayerDetailsForm({
  draft,
  onChange,
  countries,
  loadingExtra = false,
}: {
  draft: PlayerDraft;
  onChange: (next: PlayerDraft) => void;
  countries: ComboboxCountry[];
  // Club / birth date / nationality still on their way from the API.
  loadingExtra?: boolean;
}) {
  const t = useTranslations("dashboard");
  const set = <K extends keyof PlayerDraft>(key: K, value: PlayerDraft[K]) => onChange({ ...draft, [key]: value });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-background text-muted">
          {draft.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={draft.photoUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <Icon name="user" className="h-6 w-6" />
          )}
        </span>
        <label className="block flex-1">
          <span className="mb-1.5 block text-xs font-medium text-muted">{t("manualPlayerNameLabel")}</span>
          <input
            type="text"
            value={draft.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder={t("manualPlayerNamePlaceholder")}
            className={inputClass}
          />
        </label>
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-medium text-muted">{t("scoutingClubLabel")}</span>
        <ClubPicker
          value={draft.club}
          onChange={(club) => set("club", club)}
          countries={countries}
          loading={loadingExtra && !draft.club}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-muted">{t("manualPlayerPositionLabel")}</span>
          <select
            value={draft.position}
            onChange={(e) => set("position", e.target.value as DetailedPosition | "")}
            className={inputClass}
          >
            <option value="">–</option>
            {DETAILED_POSITIONS.map((p) => (
              <option key={p} value={p}>
                {t(`detailedPosition_${p}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-muted">{t("preferredFootLabel")}</span>
          <select
            value={draft.foot}
            onChange={(e) => set("foot", e.target.value as PreferredFoot | "")}
            className={inputClass}
          >
            <option value="">–</option>
            {PREFERRED_FEET.map((f) => (
              <option key={f} value={f}>
                {t(`preferredFoot_${f}`)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-muted">{t("manualPlayerBirthLabel")}</span>
        <input
          type="date"
          value={draft.birthDate}
          onChange={(e) => set("birthDate", e.target.value)}
          className={inputClass}
        />
      </label>

      <div>
        <span className="mb-1.5 block text-xs font-medium text-muted">{t("manualPlayerNationalityLabel")}</span>
        <CountryCombobox
          countries={countries}
          value={draft.nationality}
          onChange={(v) => set("nationality", v)}
          placeholder={t("manualPlayerNationalityPlaceholder")}
          noResultsLabel={t("manualPlayerNoCountry")}
        />
      </div>
    </div>
  );
}
