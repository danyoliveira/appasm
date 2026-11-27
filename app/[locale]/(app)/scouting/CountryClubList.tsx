"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Icon from "@/components/Icon";
import TeamCrest from "@/components/TeamCrest";
import CountryCombobox, { type ComboboxCountry } from "@/components/CountryCombobox";
import { normalize } from "@/lib/text";
import type { TeamSearchResult } from "@/lib/api-football/client";
import { getClubsForCountry, getOpponentPickerData } from "../actions";
import { scoutingInputClass as inputClass } from "./scoutingUi";

export type ApiTeam = TeamSearchResult["team"];

// A country (starting on the coach's own club's), then a filterable list of
// its clubs. Used to find a player through their club, and to link a club.
export default function CountryClubList({
  countries,
  onPick,
  showChevron = false,
  listClassName = "max-h-96",
}: {
  countries: ComboboxCountry[];
  onPick: (team: ApiTeam) => void;
  // A chevron on each club, when picking it leads somewhere else.
  showChevron?: boolean;
  listClassName?: string;
}) {
  const t = useTranslations("dashboard");
  const [country, setCountry] = useState<string | null>(null);
  const [clubs, setClubs] = useState<ApiTeam[] | null>(null);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  // Only the latest country's clubs are kept (a slow answer for a country
  // picked earlier is dropped).
  const latestCountry = useRef<string | null>(null);

  function selectCountry(next: string | null) {
    latestCountry.current = next;
    setCountry(next);
    setFilter("");
    setClubs(null);
    setFailed(false);
    if (!next) {
      setLoading(false);
      return;
    }
    setLoading(true);
    getClubsForCountry(next)
      .then((res) => {
        if (latestCountry.current !== next) return;
        setClubs(res.results.map((r) => r.team).sort((a, b) => a.name.localeCompare(b.name)));
        setFailed(Boolean(res.error));
      })
      .catch(() => latestCountry.current === next && setFailed(true))
      .finally(() => latestCountry.current === next && setLoading(false));
  }

  // Start on the country of the coach's own club.
  useEffect(() => {
    let cancelled = false;
    getOpponentPickerData()
      .then(({ defaultCountry }) => {
        if (!cancelled && defaultCountry && latestCountry.current == null) selectCountry(defaultCountry);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const visible = useMemo(() => {
    const needle = normalize(filter.trim());
    return (clubs ?? []).filter((c) => !needle || normalize(c.name).includes(needle));
  }, [clubs, filter]);

  return (
    <div className="space-y-2">
      <CountryCombobox
        countries={countries}
        value={country}
        onChange={selectCountry}
        placeholder={t("manualPlayerNationalityPlaceholder")}
        noResultsLabel={t("manualPlayerNoCountry")}
      />
      {country && (
        <>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
              <Icon name="search" />
            </span>
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={t("scoutingBrowseClubPlaceholder")}
              className={`${inputClass} bg-surface pl-9`}
            />
          </div>
          {loading ? (
            <p className="py-2 text-center text-xs text-muted">{t("manualPlayerSearching")}</p>
          ) : failed && visible.length === 0 ? (
            <p className="py-2 text-center text-xs text-red-600 dark:text-red-400">{t("scoutingBrowseError")}</p>
          ) : visible.length === 0 ? (
            <p className="py-2 text-center text-xs text-muted">{t("scoutingBrowseNoClubs")}</p>
          ) : (
            <div className={`${listClassName} space-y-0.5 overflow-y-auto`}>
              {visible.map((club) => (
                <button
                  key={club.id}
                  type="button"
                  onClick={() => onPick(club)}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface"
                >
                  <TeamCrest logo={club.logo} className="h-6 w-6" />
                  <span className="min-w-0 flex-1 truncate">{club.name}</span>
                  {showChevron && <Icon name="chevron" className="h-3.5 w-3.5 text-muted" />}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
