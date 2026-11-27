"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import Icon from "@/components/Icon";
import TeamCrest from "@/components/TeamCrest";
import type { ComboboxCountry } from "@/components/CountryCombobox";
import type { ClubRef } from "@/lib/scouting";
import { countryDisplayName } from "@/lib/api-football/flags";
import { searchOpponentClubs } from "../actions";
import CountryClubList, { type ApiTeam } from "./CountryClubList";
import { scoutingInputClass as inputClass } from "./scoutingUi";

type Mode = "search" | "country" | "manual";

// Links a club from API-Football (by name, or country › club), with its
// crest. Typing a name by hand is the last resort, for a club the API
// doesn't have.
export default function ClubPicker({
  value,
  onChange,
  countries,
  loading = false,
}: {
  value: ClubRef | null;
  onChange: (club: ClubRef | null) => void;
  countries: ComboboxCountry[];
  // The value is still on its way (e.g. the player's club from the API).
  loading?: boolean;
}) {
  const t = useTranslations("dashboard");
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("search");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<ApiTeam[] | null>(null);
  const [manualName, setManualName] = useState("");

  // Debounced club search by name.
  useEffect(() => {
    if (!open || mode !== "search") return;
    const q = query.trim();
    if (q.length < 3) return;
    const handle = setTimeout(async () => {
      setSearching(true);
      try {
        setResults((await searchOpponentClubs(q)).results.map((r) => r.team));
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 450);
    return () => clearTimeout(handle);
  }, [query, open, mode]);

  function pick(club: ClubRef | null) {
    onChange(club);
    setOpen(false);
    setQuery("");
    setResults(null);
    setManualName("");
    setMode("search");
  }

  const pickTeam = (team: ApiTeam) => pick({ id: team.id, name: team.name, logo: team.logo || null });

  if (!open) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2">
        {loading ? (
          <span className="flex-1 text-sm text-muted">{t("manualPlayerSearching")}</span>
        ) : value ? (
          <>
            <TeamCrest logo={value.logo} className="h-6 w-6" />
            <span className="min-w-0 flex-1 truncate text-sm">
              {value.name}
              {value.id == null && <span className="ml-1.5 text-[11px] text-muted">({t("scoutingClubNotInApi")})</span>}
            </span>
          </>
        ) : (
          <span className="flex-1 text-sm text-muted">{t("scoutingClubNone")}</span>
        )}
        {value && !loading && (
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label={t("scoutingClubClear")}
            title={t("scoutingClubClear")}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted hover:bg-surface hover:text-foreground"
          >
            <Icon name="x" className="h-3.5 w-3.5" />
          </button>
        )}
        <button
          type="button"
          disabled={loading}
          onClick={() => setOpen(true)}
          className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-accent hover:bg-accent/10 disabled:opacity-50"
        >
          {value ? t("scoutingBrowseChangeClub") : t("scoutingClubPick")}
        </button>
      </div>
    );
  }

  const tab = (m: Mode, label: string) => (
    <button
      type="button"
      onClick={() => setMode(m)}
      className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
        mode === m ? "bg-surface text-foreground shadow-sm" : "text-muted"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="rounded-xl border border-border bg-background/60 p-3">
      <div className="mb-3 flex items-center gap-2">
        <div className="grid flex-1 grid-cols-3 gap-1 rounded-lg border border-border bg-background p-0.5">
          {tab("search", t("scoutingClubTabSearch"))}
          {tab("country", t("scoutingClubTabCountry"))}
          {tab("manual", t("scoutingClubTabManual"))}
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label={t("cancelButton")}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface hover:text-foreground"
        >
          <Icon name="x" className="h-4 w-4" />
        </button>
      </div>

      {mode === "search" && (
        <>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
              <Icon name="search" />
            </span>
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (e.target.value.trim().length < 3) setResults(null);
              }}
              placeholder={t("scoutingClubSearchPlaceholder")}
              className={`${inputClass} bg-surface pl-9`}
            />
          </div>
          {searching && <p className="py-2 text-center text-xs text-muted">{t("manualPlayerSearching")}</p>}
          {!searching && results && results.length === 0 && (
            <p className="py-2 text-center text-xs text-muted">{t("scoutingClubNoResults")}</p>
          )}
          {!searching && results && results.length > 0 && (
            <div className="mt-2 max-h-64 space-y-0.5 overflow-y-auto">
              {results.map((team) => (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => pickTeam(team)}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface"
                >
                  <TeamCrest logo={team.logo} className="h-6 w-6" />
                  <span className="min-w-0 flex-1 truncate">{team.name}</span>
                  {/* The API leaves the country empty for some clubs. */}
                  {team.country && (
                    <span className="shrink-0 text-xs text-muted">{countryDisplayName(team.country)}</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {mode === "country" && <CountryClubList countries={countries} onPick={pickTeam} listClassName="max-h-64" />}

      {mode === "manual" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const name = manualName.trim();
            if (name) pick({ id: null, name, logo: null });
          }}
        >
          <p className="mb-2 text-xs text-muted">{t("scoutingClubManualHint")}</p>
          <div className="flex gap-2">
            <input
              type="text"
              autoFocus
              value={manualName}
              maxLength={120}
              onChange={(e) => setManualName(e.target.value)}
              placeholder={t("scoutingClubPlaceholder")}
              className={`${inputClass} bg-surface`}
            />
            <button
              type="submit"
              disabled={!manualName.trim()}
              className="shrink-0 rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-foreground disabled:opacity-50"
            >
              {t("scoutingClubUse")}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
