"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import PlayerAvatar from "@/components/PlayerAvatar";
import TeamCrest from "@/components/TeamCrest";
import type { ComboboxCountry } from "@/components/CountryCombobox";
import { normalize } from "@/lib/text";
import { getScoutingSquad, type ScoutingSquadPlayer } from "./actions";
import CountryClubList, { type ApiTeam } from "./CountryClubList";
import { AlreadyScoutedBadge, scoutingInputClass as inputClass } from "./scoutingUi";

const POSITION_ORDER = ["Goalkeeper", "Defender", "Midfielder", "Attacker"];
const POSITION_LABEL: Record<string, string> = {
  Goalkeeper: "positionGoalkeeper",
  Defender: "positionDefender",
  Midfielder: "positionMidfielder",
  Attacker: "positionAttacker",
};

// When a name search finds nothing: pick a country, then a club, then the
// player from that club's squad.
export default function SquadBrowser({
  countries,
  scoutedApiIds,
  onPick,
}: {
  countries: ComboboxCountry[];
  // API players already in scouting (picking one opens their page).
  scoutedApiIds: Set<number>;
  onPick: (player: ScoutingSquadPlayer, team: ApiTeam) => void;
}) {
  const t = useTranslations("dashboard");
  const [team, setTeam] = useState<ApiTeam | null>(null);
  const [squad, setSquad] = useState<ScoutingSquadPlayer[] | null>(null);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const latestTeamId = useRef<number | null>(null);

  function openTeam(next: ApiTeam) {
    latestTeamId.current = next.id;
    setTeam(next);
    setSquad(null);
    setFilter("");
    setLoading(true);
    setFailed(false);
    const isLatest = () => latestTeamId.current === next.id;
    getScoutingSquad(next.id)
      .then((res) => {
        if (!isLatest()) return;
        const order = (p: ScoutingSquadPlayer) => {
          const i = POSITION_ORDER.indexOf(p.position ?? "");
          return i === -1 ? POSITION_ORDER.length : i;
        };
        setSquad([...res.players].sort((a, b) => order(a) - order(b) || (a.number ?? 999) - (b.number ?? 999)));
        setFailed(Boolean(res.error));
      })
      .catch(() => isLatest() && setFailed(true))
      .finally(() => isLatest() && setLoading(false));
  }

  function closeTeam() {
    latestTeamId.current = null;
    setTeam(null);
    setLoading(false);
    setFailed(false);
  }

  const visible = useMemo(() => {
    const needle = normalize(filter.trim());
    return (squad ?? []).filter((p) => !needle || normalize(p.name).includes(needle));
  }, [squad, filter]);

  return (
    <div>
      {/* Kept mounted while a squad is open, so "change club" comes back to
          the same country and filter. */}
      <div className={team ? "hidden" : ""}>
        <CountryClubList countries={countries} onPick={openTeam} showChevron />
      </div>

      {team && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 rounded-lg bg-background px-2 py-1.5">
            <TeamCrest logo={team.logo} className="h-6 w-6" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{team.name}</span>
            <button type="button" onClick={closeTeam} className="shrink-0 text-xs font-medium text-accent hover:underline">
              {t("scoutingBrowseChangeClub")}
            </button>
          </div>
          {squad && squad.length > 8 && (
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={t("scoutingBrowseSquadPlaceholder")}
              className={`${inputClass} bg-surface`}
            />
          )}
          {loading ? (
            <p className="py-2 text-center text-xs text-muted">{t("manualPlayerSearching")}</p>
          ) : failed && visible.length === 0 ? (
            <p className="py-2 text-center text-xs text-red-600 dark:text-red-400">{t("scoutingBrowseError")}</p>
          ) : visible.length === 0 ? (
            <p className="py-2 text-center text-xs text-muted">{t("scoutingBrowseEmptySquad")}</p>
          ) : (
            <div className="max-h-96 space-y-0.5 overflow-y-auto">
              {visible.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onPick(p, team)}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface"
                >
                  <PlayerAvatar photo={p.photo} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.name}</span>
                    <span className="block truncate text-xs text-muted">
                      {[
                        p.position && POSITION_LABEL[p.position] ? t(POSITION_LABEL[p.position]) : null,
                        p.age != null ? t("scoutingAgeShort", { age: p.age }) : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  {scoutedApiIds.has(p.id) && <AlreadyScoutedBadge />}
                  {p.number != null && <span className="shrink-0 text-xs tabular-nums text-muted">#{p.number}</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
