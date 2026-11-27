import { describe, expect, it } from "vitest";
import type { ScoutingCriterion, ScoutingPlayer, ScoutingReport } from "@/lib/scouting";
import { buildPlayerPdfData } from "./playerPdfData";

// Echoes the key (and values) so the output shows what was asked for.
const t = (key: string, values?: Record<string, string | number>) =>
  values ? `${key}(${Object.values(values).join(",")})` : key;

const player: ScoutingPlayer = {
  id: "p",
  apiPlayerId: null,
  name: "João Silva",
  photoUrl: null,
  birthDate: null,
  nationality: "Portugal",
  position: "central_mid",
  preferredFoot: "left",
  clubId: null,
  clubName: "Benfica B",
  clubLogo: null,
  createdAt: "2026-01-01T00:00:00Z",
};

const criteria: ScoutingCriterion[] = [
  { id: "pass", name: "Passe", presetKey: "passing", area: "technical", positions: [], sortOrder: 0, archivedAt: null },
  { id: "own", name: "Jogo entre linhas", presetKey: null, area: "tactical", positions: [], sortOrder: 1, archivedAt: null },
];

function report(overrides: Partial<ScoutingReport>): ScoutingReport {
  return {
    id: "r",
    playerId: "p",
    stintId: null,
    reportType: "match",
    observedOn: "2026-10-01",
    matchLabel: null,
    competition: null,
    viewing: null,
    minutesWatched: null,
    positionPlayed: null,
    clubId: null,
    clubName: null,
    clubLogo: null,
    overallRating: 3,
    recommendation: "follow",
    ratings: {},
    strengths: null,
    weaknesses: null,
    summary: null,
    videoLinks: [],
    createdAt: "2026-10-01T20:00:00Z",
    updatedAt: "2026-10-01T20:00:00Z",
    ...overrides,
  };
}

describe("buildPlayerPdfData", () => {
  const reports = [
    report({ id: "old", observedOn: "2026-09-01", overallRating: 2, recommendation: "review", matchLabel: "A 0-0 B" }),
    report({ id: "new", observedOn: "2026-11-01", overallRating: 4, recommendation: "sign", ratings: { pass: 5, own: 4 }, strengths: "Visão" }),
  ];

  it("puts the newest report in full and the rest as lines", () => {
    const data = buildPlayerPdfData({ player, reports, criteria, age: 20, nationality: "Portugal" }, t, "pt");
    expect(data.latest?.overall).toBe(4);
    expect(data.latest?.strengths).toBe("Visão");
    expect(data.latest?.ratings.map((r) => r.label)).toEqual(["scoutingPreset_passing", "Jogo entre linhas"]);
    expect(data.previous).toHaveLength(1);
    expect(data.previous[0].match).toBe("A 0-0 B");
  });

  it("shows the player's facts and the latest recommendation", () => {
    const data = buildPlayerPdfData({ player, reports, criteria, age: 20, nationality: "Portugal" }, t, "pt");
    expect(data.factsLine).toContain("detailedPosition_central_mid");
    expect(data.clubLine).toBe("Benfica B  ·  Portugal");
    expect(data.tiles[2].pill?.label).toBe("scoutingRecommendation_sign");
  });

  it("only adds the status tile for the coach", () => {
    expect(buildPlayerPdfData({ player, reports, criteria, age: null, nationality: null }, t, "pt").tiles).toHaveLength(3);
    const coach = buildPlayerPdfData({ player, reports, criteria, age: null, nationality: null, status: "priority" }, t, "pt");
    expect(coach.tiles).toHaveLength(4);
    expect(coach.tiles[3].pill?.label).toBe("scoutingStatus_priority");
  });

  it("copes with a player without reports", () => {
    const data = buildPlayerPdfData({ player, reports: [], criteria, age: null, nationality: null }, t, "pt");
    expect(data.latest).toBeNull();
    expect(data.previous).toEqual([]);
    expect(data.radar).toBeNull();
  });

  it("doesn't repeat a criterion named like its own area", () => {
    const areaNamed: ScoutingCriterion[] = [
      { id: "tec", name: "Técnico", presetKey: "technical", area: "technical", positions: [], sortOrder: 0, archivedAt: null },
      { id: "pass", name: "Passe", presetKey: "passing", area: "technical", positions: [], sortOrder: 1, archivedAt: null },
    ];
    // Both translate to the same text as the area ("Técnico") vs a real criterion.
    const tr = (key: string, values?: Record<string, string | number>) =>
      key === "scoutingPreset_technical" || key === "scoutingArea_technical" ? "Técnico" : t(key, values);
    const data = buildPlayerPdfData(
      { player, reports: [report({ ratings: { tec: 3, pass: 4 } })], criteria: areaNamed, age: null, nationality: null },
      tr,
      "pt",
    );
    expect(data.areaGroups).toHaveLength(1);
    expect(data.areaGroups[0].items.map((i) => i.label)).toEqual(["scoutingPreset_passing"]);
  });

  it("uses a short date for earlier reports", () => {
    const data = buildPlayerPdfData({ player, reports, criteria, age: null, nationality: null }, t, "pt");
    expect(data.previous[0].date).toBe("01/09/2026");
  });
});
