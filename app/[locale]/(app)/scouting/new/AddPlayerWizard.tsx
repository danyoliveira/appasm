"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import Icon from "@/components/Icon";
import PlayerAvatar from "@/components/PlayerAvatar";
import type { ComboboxCountry } from "@/components/CountryCombobox";
import { findCountryForNationality } from "@/lib/api-football/flags";
import type { TeamSearchResult } from "@/lib/api-football/client";
import { detailedPositionFromApi } from "@/lib/scouting";
import { searchApiPlayers, type ApiPlayerSearchResult } from "../../actions";
import {
  createScoutingPlayer,
  getScoutingPlayerDetails,
  getScoutingPrefill,
  type ScoutingSquadPlayer,
} from "../actions";
import PlayerDetailsForm, { EMPTY_DRAFT, draftToInput, type PlayerDraft } from "../PlayerDetailsForm";
import SquadBrowser from "../SquadBrowser";
import { AlreadyScoutedBadge, scoutingInputClass as inputClass } from "../scoutingUi";

type Step = "name" | "browse" | "details";
const STEPS: Step[] = ["name", "browse", "details"];

// Adding a player to scouting, one step at a time: look them up by name;
// if that fails, by country › club › squad; if that fails too, type them
// in by hand. Whichever way they're found, the last step shows their
// details to confirm (and complete) before saving.
export default function AddPlayerWizard({
  countries,
  scouted,
}: {
  countries: ComboboxCountry[];
  // API player id → scouting player id, for players already being scouted.
  scouted: Record<number, string>;
}) {
  const t = useTranslations("dashboard");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [step, setStep] = useState<Step>("name");
  // Where the details step was reached from (for "back").
  const [cameFrom, setCameFrom] = useState<Exclude<Step, "details">>("name");

  const [search, setSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<ApiPlayerSearchResult[] | null>(null);

  const [apiPlayerId, setApiPlayerId] = useState<number | null>(null);
  const [draft, setDraft] = useState<PlayerDraft>(EMPTY_DRAFT);
  const [loadingExtra, setLoadingExtra] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Bumped on every pick/back, so a slow API answer for a player picked
  // earlier never lands on the current one.
  const pickToken = useRef(0);

  const scoutedIds = useMemo(() => new Set(Object.keys(scouted).map(Number)), [scouted]);

  // Debounced name search.
  useEffect(() => {
    const q = search.trim();
    if (q.length < 3) return;
    const handle = setTimeout(async () => {
      setSearching(true);
      try {
        setResults((await searchApiPlayers(q)).results);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 450);
    return () => clearTimeout(handle);
  }, [search]);

  function openExisting(apiId: number) {
    router.push(`/scouting/${scouted[apiId]}`);
  }

  function goToDetails(from: Exclude<Step, "details">) {
    setCameFrom(from);
    setError(null);
    setStep("details");
  }

  async function pickFromSearch(result: ApiPlayerSearchResult) {
    if (scoutedIds.has(result.id)) return openExisting(result.id);
    const token = ++pickToken.current;
    setApiPlayerId(result.id);
    setDraft({
      ...EMPTY_DRAFT,
      name: result.name,
      photoUrl: result.photo,
      birthDate: result.birthDate ?? "",
      nationality: findCountryForNationality(countries, result.nationality)?.name ?? result.nationality ?? null,
      position: detailedPositionFromApi(result.position) ?? "",
    });
    goToDetails("name");
    // Current club (and a goalkeeper's position) from the season stats.
    setLoadingExtra(true);
    try {
      const prefill = await getScoutingPrefill(result.id);
      if (token !== pickToken.current) return;
      setDraft((d) => ({
        ...d,
        club: d.club ?? prefill.club,
        position: d.position || prefill.position || "",
      }));
    } catch {
      // Not essential — the coach can type the club.
    } finally {
      if (token === pickToken.current) setLoadingExtra(false);
    }
  }

  async function pickFromSquad(player: ScoutingSquadPlayer, team: TeamSearchResult["team"]) {
    if (scoutedIds.has(player.id)) return openExisting(player.id);
    const token = ++pickToken.current;
    setApiPlayerId(player.id);
    setDraft({
      ...EMPTY_DRAFT,
      name: player.name,
      photoUrl: player.photo,
      position: detailedPositionFromApi(player.position) ?? "",
      club: { id: team.id, name: team.name, logo: team.logo || null },
    });
    goToDetails("browse");
    // The squad list has no birth date or nationality: the profile does.
    setLoadingExtra(true);
    try {
      const details = await getScoutingPlayerDetails(player.id);
      if (token !== pickToken.current) return;
      setDraft((d) => ({
        ...d,
        birthDate: d.birthDate || details.birthDate || "",
        nationality:
          d.nationality ??
          (details.nationality
            ? (findCountryForNationality(countries, details.nationality)?.name ?? details.nationality)
            : null),
      }));
    } catch {
      // Not essential — the coach can fill these in.
    } finally {
      if (token === pickToken.current) setLoadingExtra(false);
    }
  }

  function enterManually() {
    pickToken.current++;
    setLoadingExtra(false);
    setApiPlayerId(null);
    // Start from the name that was searched for.
    setDraft({ ...EMPTY_DRAFT, name: search.trim() });
    goToDetails("browse");
  }

  function back() {
    setError(null);
    if (step === "details") {
      pickToken.current++;
      setApiPlayerId(null);
      setLoadingExtra(false);
      setStep(cameFrom);
    } else if (step === "browse") {
      setStep("name");
    } else {
      router.push("/scouting");
    }
  }

  const canSave = !isPending && draft.name.trim().length > 0;

  function save() {
    if (!canSave) return;
    setError(null);
    startTransition(async () => {
      try {
        const { id } = await createScoutingPlayer(draftToInput(draft), apiPlayerId);
        router.push(`/scouting/${id}`);
      } catch {
        setError(t("scoutingPlayerSaveError"));
      }
    });
  }

  const stepIndex = STEPS.indexOf(step);
  const stepLabel = (s: Step) =>
    s === "name"
      ? t("scoutingStepName")
      : s === "browse"
        ? t("scoutingStepBrowse")
        : t("scoutingStepDetails");
  const heading =
    step !== "details" ? stepLabel(step) : apiPlayerId != null ? t("scoutingStepConfirm") : t("scoutingStepManual");

  const secondaryButton =
    "flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium text-muted hover:text-foreground disabled:opacity-50";
  const primaryButton =
    "flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-sm font-medium text-accent-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50";
  const outlineButton =
    "flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm font-medium text-muted transition-colors hover:border-accent hover:text-foreground";

  return (
    <div className="mt-6">
      {/* Steps */}
      <ol className="flex items-center gap-2">
        {STEPS.map((s, i) => {
          const done = i < stepIndex;
          const current = i === stepIndex;
          return (
            <li key={s} className="flex min-w-0 flex-1 items-center gap-2">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                  current
                    ? "bg-accent text-accent-foreground"
                    : done
                      ? "bg-accent/15 text-accent"
                      : "bg-background text-muted ring-1 ring-border"
                }`}
              >
                {done ? <Icon name="check" className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span
                className={`hidden truncate text-xs sm:block ${current ? "font-semibold text-foreground" : "text-muted"}`}
              >
                {stepLabel(s)}
              </span>
              {i < STEPS.length - 1 && <span className="h-px min-w-4 flex-1 bg-border" />}
            </li>
          );
        })}
      </ol>

      <section className="mt-5 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
        <h2 className="text-base font-semibold">{heading}</h2>

        {step === "name" && (
          <>
            <p className="mt-1 text-sm text-muted">{t("scoutingStepNameHint")}</p>
            <div className="relative mt-4">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
                <Icon name="search" />
              </span>
              <input
                type="search"
                autoFocus
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (e.target.value.trim().length < 3) setResults(null);
                }}
                placeholder={t("manualPlayerSearchPlaceholder")}
                className={`${inputClass} pl-9`}
              />
            </div>
            {searching && <p className="mt-3 text-sm text-muted">{t("manualPlayerSearching")}</p>}
            {!searching && results && results.length === 0 && (
              <p className="mt-3 rounded-lg bg-background px-3 py-2.5 text-sm text-muted">
                {t("scoutingStepNameNoResults")}
              </p>
            )}
            {!searching && results && results.length > 0 && (
              <div className="mt-3 max-h-96 space-y-0.5 overflow-y-auto">
                {results.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => pickFromSearch(r)}
                    className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm hover:bg-background"
                  >
                    <PlayerAvatar photo={r.photo} size="h-9 w-9" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{r.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {[r.age != null ? t("scoutingAgeShort", { age: r.age }) : null, r.nationality]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    {scoutedIds.has(r.id) && <AlreadyScoutedBadge />}
                    <Icon name="chevron" className="h-4 w-4 text-muted" />
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {step === "browse" && (
          <>
            <p className="mb-4 mt-1 text-sm text-muted">{t("scoutingBrowseHint")}</p>
            <SquadBrowser countries={countries} scoutedApiIds={scoutedIds} onPick={pickFromSquad} />
          </>
        )}

        {step === "details" && (
          <>
            {apiPlayerId != null ? (
              <div className="mb-4 mt-2 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400">
                <Icon name="check" className="h-3.5 w-3.5" />
                <span className="flex-1">{t("scoutingStepConfirmHint")}</span>
              </div>
            ) : (
              <p className="mb-4 mt-1 text-sm text-muted">{t("scoutingStepManualHint")}</p>
            )}
            <PlayerDetailsForm draft={draft} onChange={setDraft} countries={countries} loadingExtra={loadingExtra} />
          </>
        )}

        {error && <p className="mt-4 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
      </section>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <button type="button" disabled={isPending} onClick={back} className={secondaryButton}>
          {step === "name" ? (
            t("cancelButton")
          ) : (
            <>
              <Icon name="chevronLeft" className="h-4 w-4" />
              {t("scoutingStepBack")}
            </>
          )}
        </button>

        {step === "name" && (
          <button
            type="button"
            onClick={() => setStep("browse")}
            className={results?.length === 0 ? primaryButton : outlineButton}
          >
            {t("scoutingStepNotFoundBrowse")}
            <Icon name="chevron" className="h-4 w-4" />
          </button>
        )}
        {step === "browse" && (
          <button type="button" onClick={enterManually} className={outlineButton}>
            {t("scoutingStepNotFoundManual")}
            <Icon name="chevron" className="h-4 w-4" />
          </button>
        )}
        {step === "details" && (
          <button type="button" disabled={!canSave} onClick={save} className={primaryButton}>
            {isPending ? t("savingClub") : t("manualPlayerAddButton")}
          </button>
        )}
      </div>
    </div>
  );
}
