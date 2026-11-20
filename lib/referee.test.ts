import { describe, expect, it } from "vitest";
import {
  aggregateRefereeStats,
  findRefereeFixtures,
  groupByReferee,
  normalizeRefereeName,
  refereeCoverage,
  refereeDisplayName,
  sortRefereeRows,
} from "./referee";
import type { Fixture, FixtureEvent, FixtureFull } from "./api-football/client";

function fixture(id: number, referee: string | null, date: string, status = "FT"): Fixture {
  return {
    fixture: { id, date, venue: { name: null }, status: { short: status }, referee },
    league: { id: 1, name: "Botola Pro", logo: "" },
    teams: {
      home: { id: 10, name: "Home", logo: "" },
      away: { id: 20, name: "Away", logo: "" },
    },
    goals: { home: 1, away: 0 },
  };
}

function event(type: string, detail: string, comments: string | null = null): FixtureEvent {
  return {
    time: { elapsed: 10, extra: null },
    team: { id: 10, name: "Home", logo: "" },
    player: { id: 1, name: "P" },
    assist: { id: null, name: null },
    type,
    detail,
    comments,
  };
}

function full(
  id: number,
  goals: { home: number; away: number },
  events: FixtureEvent[],
  fouls: [number | null, number | null] | null = null,
): FixtureFull {
  return {
    fixture: {
      id,
      date: `2026-10-${String(id).padStart(2, "0")}T18:00:00+00:00`,
      venue: { name: null, city: null },
      referee: "A. Ref",
      status: { long: "Match Finished", short: "FT", elapsed: 90 },
    },
    league: { id: 1, name: "Botola Pro", logo: "", round: "R1" },
    teams: {
      home: { id: 10, name: "Home", logo: "", winner: null },
      away: { id: 20, name: "Away", logo: "", winner: null },
    },
    goals,
    events,
    statistics: fouls
      ? fouls.map((value, i) => ({
          team: { id: i === 0 ? 10 : 20, name: "", logo: "" },
          statistics: [{ type: "Fouls", value }],
        }))
      : [],
  };
}

describe("normalizeRefereeName", () => {
  it("drops the country, accents, dots and case", () => {
    expect(normalizeRefereeName("Rédouane  Jiyed, Morocco")).toBe("redouane jiyed");
    expect(normalizeRefereeName("R. Jiyed")).toBe("r jiyed");
  });

  it("returns null for an empty referee", () => {
    expect(normalizeRefereeName(null)).toBeNull();
    expect(normalizeRefereeName("  ")).toBeNull();
  });
});

describe("refereeDisplayName", () => {
  it("keeps the name without the country", () => {
    expect(refereeDisplayName("Redouane Jiyed, Morocco")).toBe("Redouane Jiyed");
  });
});

describe("findRefereeFixtures", () => {
  const fixtures = [
    fixture(1, "Redouane Jiyed, Morocco", "2026-09-01T18:00:00Z"),
    fixture(2, "Rédouane Jiyed", "2026-10-01T18:00:00Z"),
    fixture(3, "Someone Else", "2026-10-05T18:00:00Z"),
    fixture(4, "Redouane Jiyed", "2026-11-30T18:00:00Z", "NS"),
    fixture(5, "Redouane Jiyed", "2026-10-10T18:00:00Z"),
  ];

  it("keeps only the referee's finished games, newest first, without the current one", () => {
    expect(findRefereeFixtures(fixtures, "Redouane Jiyed", 5).map((f) => f.fixture.id)).toEqual([2, 1]);
  });

  it("respects the limit", () => {
    expect(findRefereeFixtures(fixtures, "Redouane Jiyed", null, 1).map((f) => f.fixture.id)).toEqual([5]);
  });
});

describe("aggregateRefereeStats", () => {
  it("returns null without games", () => {
    expect(aggregateRefereeStats([])).toBeNull();
  });

  it("counts cards, penalties, fouls and results", () => {
    const stats = aggregateRefereeStats([
      full(
        1,
        { home: 2, away: 1 },
        [
          event("Card", "Yellow Card"),
          event("Card", "Yellow Card"),
          event("Card", "Second Yellow card"),
          event("Goal", "Penalty"),
        ],
        [12, 14],
      ),
      full(2, { home: 0, away: 0 }, [event("Card", "Yellow Card"), event("Goal", "Missed Penalty")], [10, null]),
      full(3, { home: 0, away: 1 }, [event("Card", "Red Card"), event("Goal", "Penalty", "Penalty Shootout")]),
    ])!;

    expect(stats.games).toBe(3);
    expect(stats.yellowPerGame).toBe(1);
    expect(stats.redTotal).toBe(2);
    expect(stats.penaltiesTotal).toBe(2);
    // Only game 1 has both teams' fouls.
    expect(stats.foulsPerGame).toBe(26);
    expect([stats.homeWins, stats.draws, stats.awayWins]).toEqual([1, 1, 1]);
    expect(stats.list.map((g) => g.fixtureId)).toEqual([3, 2, 1]);
  });
});

describe("refereeCoverage", () => {
  it("counts finished games, those with a referee and distinct referees", () => {
    const coverage = refereeCoverage(2026, [
      fixture(1, "A. Ref, Morocco", "2026-09-01T18:00:00Z"),
      fixture(2, "A. Ref", "2026-09-02T18:00:00Z"),
      fixture(3, "B. Other", "2026-09-03T18:00:00Z"),
      fixture(4, null, "2026-09-04T18:00:00Z"),
      fixture(5, "C. Later", "2026-12-01T18:00:00Z", "NS"),
    ]);
    expect(coverage).toEqual({ season: 2026, finished: 4, withReferee: 3, referees: 2 });
  });
});

describe("groupByReferee", () => {
  const withRef = (fx: FixtureFull, referee: string): FixtureFull => ({
    ...fx,
    fixture: { ...fx.fixture, referee },
  });
  const games = [
    withRef(full(1, { home: 2, away: 0 }, [event("Card", "Yellow Card")]), "A. Ref"),
    withRef(full(2, { home: 0, away: 1 }, [event("Card", "Yellow Card"), event("Card", "Yellow Card")]), "A. Ref, Morocco"),
    withRef(full(3, { home: 1, away: 1 }, [event("Card", "Red Card")]), "B. Other"),
  ];

  it("builds one row per referee and the competition average", () => {
    const { rows, overall } = groupByReferee(games, 20);
    const a = rows.find((r) => r.key === "a ref")!;
    expect(a.stats.games).toBe(2);
    expect(a.stats.yellowPerGame).toBe(1.5);
    expect(a.name).toBe("A. Ref");
    // Team 20 is always away: lost game 1, won game 2.
    expect(a.ours).toEqual({ played: 2, won: 1, drawn: 0, lost: 1 });
    expect(overall?.games).toBe(3);
    expect(overall?.yellowPerGame).toBe(1);
  });

  it("sorts by games, then by a chosen stat", () => {
    const { rows } = groupByReferee(games, null);
    expect(sortRefereeRows(rows, "games").map((r) => r.key)).toEqual(["a ref", "b other"]);
    expect(sortRefereeRows(rows, "red").map((r) => r.key)).toEqual(["b other", "a ref"]);
    expect(sortRefereeRows(rows, "name").map((r) => r.key)).toEqual(["a ref", "b other"]);
  });
});
