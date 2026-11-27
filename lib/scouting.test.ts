import { describe, expect, it } from "vitest";
import {
  areaAverages,
  compareAssessments,
  parseCompareIds,
  reorderShortlist,
  rowToTracking,
  statusAfterNewReport,
  cleanPositions,
  cleanRatings,
  cleanVideoLinks,
  criterionAppliesTo,
  criterionAverages,
  criterionLabel,
  DEFAULT_CRITERIA,
  SUGGESTED_CRITERIA,
  overallTimeline,
  sortCriteria,
  detailedPositionFromApi,
  matchContextFor,
  pickCurrentClub,
  parseRatings,
  positionGroup,
  reorderCriteria,
  seasonForDate,
  sortReportsNewestFirst,
  summarizeReports,
  type ScoutingCriterion,
  type ScoutingReport,
} from "./scouting";

function report(overrides: Partial<ScoutingReport>): ScoutingReport {
  return {
    id: "r",
    playerId: "p",
    stintId: null,
    reportType: "match",
    observedOn: "2026-10-01",
    matchLabel: null,
    competition: null,
    viewing: "live",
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

function criterion(
  id: string,
  sortOrder: number,
  archivedAt: string | null = null,
  extra: Partial<ScoutingCriterion> = {},
): ScoutingCriterion {
  return { id, name: id, presetKey: null, area: null, positions: [], sortOrder, archivedAt, ...extra };
}

describe("parseRatings / cleanRatings", () => {
  it("keeps only integer scores between 1 and 5", () => {
    expect(parseRatings({ a: 1, b: 5, c: 0, d: 6, e: 2.5, f: "3" })).toEqual({ a: 1, b: 5 });
  });

  it("returns an empty object for anything that isn't a plain object", () => {
    expect(parseRatings(null)).toEqual({});
    expect(parseRatings([3])).toEqual({});
    expect(parseRatings("x")).toEqual({});
  });

  it("drops criteria that don't exist", () => {
    expect(cleanRatings({ a: 3, gone: 4 }, ["a", "b"])).toEqual({ a: 3 });
  });
});

describe("cleanVideoLinks", () => {
  it("keeps trimmed http(s) links once each", () => {
    expect(
      cleanVideoLinks([" https://youtu.be/x ", "https://youtu.be/x", "ftp://a.b/c", "not a url", "", "http://a.pt"]),
    ).toEqual(["https://youtu.be/x", "http://a.pt"]);
  });

  it("caps the number of links", () => {
    const links = Array.from({ length: 15 }, (_, i) => `https://v.pt/${i}`);
    expect(cleanVideoLinks(links)).toHaveLength(10);
  });
});

describe("positions", () => {
  it("groups detailed positions", () => {
    expect(positionGroup("goalkeeper")).toBe("goalkeeper");
    expect(positionGroup("left_back")).toBe("defender");
    expect(positionGroup("attacking_mid")).toBe("midfielder");
    expect(positionGroup("left_winger")).toBe("attacker");
    expect(positionGroup(null)).toBeNull();
  });

  it("only maps the goalkeeper from the API's broad position", () => {
    expect(detailedPositionFromApi("Goalkeeper")).toBe("goalkeeper");
    expect(detailedPositionFromApi("Defender")).toBeNull();
    expect(detailedPositionFromApi(null)).toBeNull();
  });
});

describe("summaries", () => {
  const reports = [
    report({ id: "old", observedOn: "2026-09-01", overallRating: 2, recommendation: "review", ratings: { a: 2 } }),
    report({ id: "new", observedOn: "2026-11-01", overallRating: 4, recommendation: "sign", ratings: { a: 4, b: 5 } }),
  ];

  it("sorts newest first, by day watched then by creation", () => {
    const sameDay = [
      report({ id: "first", observedOn: "2026-11-01", createdAt: "2026-11-01T10:00:00Z" }),
      report({ id: "second", observedOn: "2026-11-01", createdAt: "2026-11-01T12:00:00Z" }),
      report({ id: "older", observedOn: "2026-10-01" }),
    ];
    expect(sortReportsNewestFirst(sameDay).map((r) => r.id)).toEqual(["second", "first", "older"]);
  });

  it("takes the recommendation from the latest report and averages the overall rating", () => {
    expect(summarizeReports(reports)).toEqual({
      reportCount: 2,
      averageOverall: 3,
      lastObservedOn: "2026-11-01",
      latestRecommendation: "sign",
      latestOverall: 4,
    });
  });

  it("summarizes no reports as empty", () => {
    expect(summarizeReports([])).toEqual({
      reportCount: 0,
      averageOverall: null,
      lastObservedOn: null,
      latestRecommendation: null,
      latestOverall: null,
    });
  });

  it("averages each criterion over the reports that rated it, in the coach's order", () => {
    const result = criterionAverages(reports, [criterion("b", 0), criterion("a", 1), criterion("unused", 2)]);
    expect(result.map((r) => [r.criterion.id, r.average, r.count])).toEqual([
      ["b", 5, 1],
      ["a", 3, 2],
    ]);
  });
});

describe("reorderCriteria", () => {
  const criteria = [criterion("a", 0), criterion("b", 1), criterion("old", 2, "2026-01-01"), criterion("c", 5)];

  it("swaps with the neighbour and renumbers the active criteria", () => {
    expect(reorderCriteria(criteria, "c", "up")).toEqual([
      { id: "a", sortOrder: 0 },
      { id: "c", sortOrder: 1 },
      { id: "b", sortOrder: 2 },
    ]);
  });

  it("leaves the order alone at the edges", () => {
    expect(reorderCriteria(criteria, "a", "up").map((c) => c.id)).toEqual(["a", "b", "c"]);
    expect(reorderCriteria(criteria, "c", "down").map((c) => c.id)).toEqual(["a", "b", "c"]);
  });
});

describe("seasonForDate", () => {
  it("starts a new season in July", () => {
    expect(seasonForDate(new Date("2026-11-27T00:00:00Z"))).toBe(2026);
    expect(seasonForDate(new Date("2027-03-01T00:00:00Z"))).toBe(2026);
    expect(seasonForDate(new Date("2027-07-01T00:00:00Z"))).toBe(2027);
  });
});

describe("matchContextFor", () => {
  const context = {
    matchLabel: "A 1-0 B",
    competition: "Liga 2",
    viewing: "video" as const,
    minutesWatched: 90,
    positionPlayed: "striker" as const,
  };

  it("drops every match detail from a general report", () => {
    expect(matchContextFor("general", context)).toEqual({
      matchLabel: null,
      competition: null,
      viewing: null,
      minutesWatched: null,
      positionPlayed: null,
    });
  });

  it("keeps a match report's details as they are", () => {
    expect(matchContextFor("match", context)).toEqual(context);
  });
});

describe("pickCurrentClub", () => {
  const a = { id: 1, name: "A", logo: "https://a.png" };
  const b = { id: 2, name: "B", logo: "https://b.png" };
  const c = { id: 3, name: "C", logo: null };

  it("prefers a transfer made since the start of the stats' season", () => {
    expect(
      pickCurrentClub([{ ...a, minutes: 900 }], 2026, [
        { date: "2025-01-10", team: a },
        { date: "2027-01-15", team: b },
      ]),
    ).toEqual(b);
  });

  it("counts the summer window as part of the season", () => {
    expect(pickCurrentClub([{ ...a, minutes: 300 }], 2026, [{ date: "2026-06-20", team: b }])).toEqual(b);
  });

  it("uses the club with the most minutes when the last transfer is older", () => {
    expect(
      pickCurrentClub(
        [
          { ...a, minutes: 200 },
          { ...b, minutes: 1500 },
        ],
        2026,
        [{ date: "2024-08-01", team: c }],
      ),
    ).toEqual(b);
  });

  it("falls back to the last transfer when there are no stats", () => {
    expect(pickCurrentClub([], null, [{ date: "2023-07-01", team: c }])).toEqual(c);
  });

  it("returns null with nothing to go on", () => {
    expect(pickCurrentClub([], null, [])).toBeNull();
  });
});

describe("criteria by area and position", () => {
  const tech = criterion("tech", 1, null, { area: "technical" });
  const tech2 = criterion("tech2", 0, null, { area: "technical" });
  const mental = criterion("mental", 0, null, { area: "mental" });
  const general = criterion("general", 0);
  const gk = criterion("gk", 2, null, { area: "technical", positions: ["goalkeeper"] });

  it("sorts by area first, then the coach's order, criteria without an area last", () => {
    expect(sortCriteria([general, mental, tech, tech2]).map((c) => c.id)).toEqual([
      "tech2",
      "tech",
      "mental",
      "general",
    ]);
  });

  it("only reorders within the same area", () => {
    // "mental" is first in its area: moving it up must not jump into technical.
    expect(reorderCriteria([tech, tech2, mental], "mental", "up").map((c) => c.id)).toEqual([
      "tech2",
      "tech",
      "mental",
    ]);
    expect(reorderCriteria([tech, tech2, mental], "tech", "up").map((c) => c.id)).toEqual([
      "tech",
      "tech2",
      "mental",
    ]);
  });

  it("applies a criterion to its positions, or to everyone when it has none", () => {
    expect(criterionAppliesTo(gk, "goalkeeper")).toBe(true);
    expect(criterionAppliesTo(gk, "attacker")).toBe(false);
    expect(criterionAppliesTo(tech, "attacker")).toBe(true);
    // Unknown position: show everything rather than hide criteria.
    expect(criterionAppliesTo(gk, null)).toBe(true);
  });

  it("keeps only known position groups, in a fixed order", () => {
    expect(cleanPositions(["attacker", "nope", "goalkeeper"])).toEqual(["goalkeeper", "attacker"]);
    expect(cleanPositions(null)).toEqual([]);
  });

  it("averages every score given in each area", () => {
    const reports = [
      report({ id: "r1", ratings: { tech: 4, tech2: 2, mental: 5 } }),
      report({ id: "r2", ratings: { tech: 3, general: 1, unknown: 5 } }),
    ];
    expect(areaAverages(reports, [tech, tech2, mental, general])).toEqual([
      { area: "technical", average: 3, count: 3 },
      { area: "mental", average: 5, count: 1 },
      { area: null, average: 1, count: 1 },
    ]);
  });

  it("lists the overall rating oldest first", () => {
    const reports = [
      report({ id: "new", observedOn: "2026-11-01", overallRating: 4 }),
      report({ id: "old", observedOn: "2026-09-01", overallRating: 2 }),
    ];
    expect(overallTimeline(reports)).toEqual([
      { reportId: "old", observedOn: "2026-09-01", rating: 2 },
      { reportId: "new", observedOn: "2026-11-01", rating: 4 },
    ]);
  });
});

describe("criterionLabel", () => {
  const translate = (key: string) => `[${key}]`;

  it("translates a criterion that comes from the app", () => {
    expect(criterionLabel({ name: "Passe", presetKey: "passing" }, translate)).toBe("[scoutingPreset_passing]");
  });

  it("shows the coach's own name as typed", () => {
    expect(criterionLabel({ name: "Jogo entre linhas", presetKey: null }, translate)).toBe("Jogo entre linhas");
  });

  it("gives every built-in criterion its own key", () => {
    const keys = [...DEFAULT_CRITERIA, ...SUGGESTED_CRITERIA].map((c) => c.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("tracking", () => {
  it("treats an empty or unknown status as no status", () => {
    expect(
      rowToTracking({
        scouting_player_id: "p",
        status: "weird",
        status_changed_at: null,
        shortlisted: true,
        shortlist_order: 2,
      }),
    ).toEqual({ playerId: "p", status: null, statusChangedAt: null, shortlisted: true, shortlistOrder: 2 });
  });

  it("makes a player without a status 'observed' on a new report, never overriding one", () => {
    expect(statusAfterNewReport(null)).toBe("observed");
    expect(statusAfterNewReport("priority")).toBe("priority");
    expect(statusAfterNewReport("discarded")).toBe("discarded");
  });

  it("reorders the shortlist within a position only", () => {
    const entries = [
      { playerId: "lb1", order: 0, position: "left_back" },
      { playerId: "lb2", order: 1, position: "left_back" },
      { playerId: "st1", order: 0, position: "striker" },
    ];
    const result = reorderShortlist(entries, "lb2", "up");
    expect(result.find((e) => e.playerId === "lb2")?.order).toBe(0);
    expect(result.find((e) => e.playerId === "lb1")?.order).toBe(1);
    expect(result.find((e) => e.playerId === "st1")?.order).toBe(0);
    // First in its position: moving up changes nothing.
    expect(reorderShortlist(entries, "st1", "up").find((e) => e.playerId === "st1")?.order).toBe(0);
  });
});

describe("comparison", () => {
  const id = (n: number) => `00000000-0000-0000-0000-00000000000${n}`;

  it("keeps up to three distinct, valid ids", () => {
    expect(parseCompareIds(`${id(1)},${id(2)},nope,${id(1)},${id(3)},${id(4)}`)).toEqual([id(1), id(2), id(3)]);
    expect(parseCompareIds(undefined)).toEqual([]);
  });

  it("lines up averages and marks the best (ties included)", () => {
    const tech = criterion("tech", 0, null, { area: "technical" });
    const pace = criterion("pace", 1, null, { area: "physical" });
    const unused = criterion("unused", 2, null, { area: "mental" });
    const result = compareAssessments(
      [
        { reports: [report({ ratings: { tech: 4, pace: 3 } })] },
        { reports: [report({ ratings: { tech: 4 } })] },
        { reports: [report({ ratings: { pace: 5 } })] },
      ],
      [tech, pace, unused],
    );
    expect(result.criteria.map((r) => [r.key.id, r.values, r.best])).toEqual([
      ["tech", [4, 4, null], [0, 1]],
      ["pace", [3, null, 5], [2]],
    ]);
    expect(result.areas.map((r) => r.key)).toEqual(["technical", "physical"]);
  });
});
