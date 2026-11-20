import type { Fixture, FixtureFull } from "./api-football/client";

// Pure helpers behind the referee card — no fetching here, so they can be
// tested on plain fixture objects (the loader lives in refereeProfile.ts).

const FINISHED = new Set(["FT", "AET", "PEN"]);

// API-Football writes the referee as "Name, Country", "Name" or with
// accents dropped in some games — compare on a plain lowercase name only.
export function normalizeRefereeName(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const name = raw
    .split(",")[0]
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\./g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  return name || null;
}

// Display form: the name without the trailing country.
export function refereeDisplayName(raw: string): string {
  return raw.split(",")[0].trim();
}

// The referee's other finished games in `fixtures`, newest first.
export function findRefereeFixtures(
  fixtures: Fixture[],
  referee: string,
  excludeFixtureId: number | null,
  limit = 10,
): Fixture[] {
  const target = normalizeRefereeName(referee);
  if (!target) return [];
  return fixtures
    .filter(
      (fx) =>
        fx.fixture.id !== excludeFixtureId &&
        FINISHED.has(fx.fixture.status?.short ?? "") &&
        normalizeRefereeName(fx.fixture.referee) === target,
    )
    .sort((a, b) => new Date(b.fixture.date).getTime() - new Date(a.fixture.date).getTime())
    .slice(0, limit);
}

export interface RefereeGame {
  fixtureId: number;
  date: string;
  leagueName: string;
  home: { id: number; name: string; logo: string };
  away: { id: number; name: string; logo: string };
  goals: { home: number | null; away: number | null };
  yellow: number;
  red: number;
  penalties: number;
}

export interface RefereeStats {
  games: number;
  yellowPerGame: number;
  redTotal: number;
  redPerGame: number;
  penaltiesTotal: number;
  penaltiesPerGame: number;
  // Only over the games that came with a "Fouls" statistic.
  foulsPerGame: number | null;
  homeWins: number;
  draws: number;
  awayWins: number;
  list: RefereeGame[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;

const isFinished = (fx: { fixture: { status?: { short: string } } }) => FINISHED.has(fx.fixture.status?.short ?? "");

// How much there is to work with in one season of a competition: the
// referees page shows it so nobody reads 3 games as a trend.
export interface RefereeCoverage {
  season: number;
  finished: number;
  withReferee: number;
  referees: number;
}

export function refereeCoverage(season: number, fixtures: Fixture[]): RefereeCoverage {
  const finished = fixtures.filter(isFinished);
  const names = finished.map((fx) => normalizeRefereeName(fx.fixture.referee)).filter((n): n is string => n != null);
  return { season, finished: finished.length, withReferee: names.length, referees: new Set(names).size };
}

// The finished games that name a referee — the ones worth fetching in full.
export function refereedFixtures(fixtures: Fixture[]): Fixture[] {
  return fixtures.filter((fx) => isFinished(fx) && normalizeRefereeName(fx.fixture.referee) != null);
}

export interface RefereeRow {
  key: string;
  name: string;
  stats: RefereeStats;
  lastDate: string;
  // Our club's games with this referee, from our side.
  ours: { played: number; won: number; drawn: number; lost: number };
}

// One row per referee over a competition's games (one or more seasons),
// plus the same numbers for the whole competition as a reference line.
export function groupByReferee(
  fixtures: FixtureFull[],
  teamId: number | null,
): { rows: RefereeRow[]; overall: RefereeStats | null } {
  const byKey = new Map<string, FixtureFull[]>();
  for (const fx of fixtures) {
    const key = normalizeRefereeName(fx.fixture.referee);
    if (!key) continue;
    byKey.set(key, [...(byKey.get(key) ?? []), fx]);
  }

  const rows: RefereeRow[] = [];
  for (const [key, games] of byKey) {
    const stats = aggregateRefereeStats(games);
    if (!stats) continue;
    // stats.list is newest first: name the referee as the latest game does.
    const latest = games.find((g) => g.fixture.id === stats.list[0].fixtureId)!;
    const ours = { played: 0, won: 0, drawn: 0, lost: 0 };
    if (teamId != null) {
      for (const g of stats.list) {
        const side = g.home.id === teamId ? "home" : g.away.id === teamId ? "away" : null;
        if (!side || g.goals.home == null || g.goals.away == null) continue;
        const [mine, theirs] = side === "home" ? [g.goals.home, g.goals.away] : [g.goals.away, g.goals.home];
        ours.played += 1;
        if (mine > theirs) ours.won += 1;
        else if (mine < theirs) ours.lost += 1;
        else ours.drawn += 1;
      }
    }
    rows.push({
      key,
      name: refereeDisplayName(latest.fixture.referee ?? key),
      stats,
      lastDate: stats.list[0].date,
      ours,
    });
  }

  return { rows, overall: aggregateRefereeStats(fixtures.filter((fx) => normalizeRefereeName(fx.fixture.referee))) };
}

export type RefereeSortKey = "games" | "yellow" | "red" | "penalties" | "fouls" | "last" | "name";

export function sortRefereeRows(rows: RefereeRow[], sort: RefereeSortKey): RefereeRow[] {
  const value = (r: RefereeRow): number | string => {
    switch (sort) {
      case "name":
        return r.name;
      case "yellow":
        return r.stats.yellowPerGame;
      case "red":
        return r.stats.redPerGame;
      case "penalties":
        return r.stats.penaltiesPerGame;
      case "fouls":
        return r.stats.foulsPerGame ?? -1;
      case "last":
        return new Date(r.lastDate).getTime();
      default:
        return r.stats.games;
    }
  };
  return [...rows].sort((a, b) => {
    const va = value(a);
    const vb = value(b);
    if (typeof va === "string" && typeof vb === "string") return va.localeCompare(vb);
    // Numbers: biggest first; ties broken by games played.
    return (vb as number) - (va as number) || b.stats.games - a.stats.games;
  });
}

export function aggregateRefereeStats(fixtures: FixtureFull[]): RefereeStats | null {
  if (fixtures.length === 0) return null;

  let foulsTotal = 0;
  let gamesWithFouls = 0;
  let homeWins = 0;
  let draws = 0;
  let awayWins = 0;

  const list: RefereeGame[] = fixtures.map((fx) => {
    // Shoot-out kicks aren't the referee's calls.
    const events = (fx.events ?? []).filter((e) => !/shootout/i.test(e.comments ?? ""));
    const yellow = events.filter((e) => e.type === "Card" && e.detail === "Yellow Card").length;
    // A second yellow is a sending-off too.
    const red = events.filter(
      (e) => e.type === "Card" && (e.detail === "Red Card" || /second yellow/i.test(e.detail)),
    ).length;
    const penalties = events.filter(
      (e) => e.type === "Goal" && (e.detail === "Penalty" || e.detail === "Missed Penalty"),
    ).length;

    const fouls = (fx.statistics ?? []).map(
      (team) => team.statistics.find((s) => s.type === "Fouls")?.value,
    );
    if (fouls.length === 2 && fouls.every((v) => v != null && !Number.isNaN(Number(v)))) {
      foulsTotal += fouls.reduce<number>((sum, v) => sum + Number(v), 0);
      gamesWithFouls += 1;
    }

    const { home, away } = fx.goals;
    if (home != null && away != null) {
      if (home > away) homeWins += 1;
      else if (home < away) awayWins += 1;
      else draws += 1;
    }

    return {
      fixtureId: fx.fixture.id,
      date: fx.fixture.date,
      leagueName: fx.league.name,
      home: { id: fx.teams.home.id, name: fx.teams.home.name, logo: fx.teams.home.logo },
      away: { id: fx.teams.away.id, name: fx.teams.away.name, logo: fx.teams.away.logo },
      goals: fx.goals,
      yellow,
      red,
      penalties,
    };
  });

  list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const games = list.length;
  const sum = (key: "yellow" | "red" | "penalties") => list.reduce((s, g) => s + g[key], 0);
  const redTotal = sum("red");
  const penaltiesTotal = sum("penalties");

  return {
    games,
    yellowPerGame: round1(sum("yellow") / games),
    redTotal,
    redPerGame: round1(redTotal / games),
    penaltiesTotal,
    penaltiesPerGame: round1(penaltiesTotal / games),
    foulsPerGame: gamesWithFouls > 0 ? round1(foulsTotal / gamesWithFouls) : null,
    homeWins,
    draws,
    awayWins,
    list,
  };
}
