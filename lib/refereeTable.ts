import "server-only";
import { getFixturesByIds, getLeagueSeasonFixtures } from "./api-football/cache";
import type { FixtureFull } from "./api-football/client";
import {
  groupByReferee,
  refereeCoverage,
  refereedFixtures,
  type RefereeCoverage,
  type RefereeRow,
  type RefereeStats,
} from "./referee";

const BATCH = 20;

export interface RefereeTable {
  coverage: RefereeCoverage[];
  rows: RefereeRow[];
  overall: RefereeStats | null;
  // Games whose full data (events) couldn't be fetched and were left out.
  missing: number;
}

// Every referee of one competition over the given seasons. API-Football
// can't list referees, so their games come from the competition's fixture
// list; cards and penalties need each game in full, fetched 20 at a time.
export async function loadRefereeTable(
  league: number,
  seasons: number[],
  teamId: number | null,
): Promise<RefereeTable> {
  const perSeason = await Promise.all(
    seasons.map(async (season) => ({
      season,
      fixtures: await getLeagueSeasonFixtures(league, season).catch(() => []),
    })),
  );

  const coverage = perSeason.map(({ season, fixtures }) => refereeCoverage(season, fixtures));
  // Ascending ids keep the batches (and so their cache keys) stable as new
  // rounds are played: new games land in the last batch only.
  const ids = perSeason
    .flatMap(({ fixtures }) => refereedFixtures(fixtures))
    .map((fx) => fx.fixture.id)
    .sort((a, b) => a - b);

  const batches: number[][] = [];
  for (let i = 0; i < ids.length; i += BATCH) batches.push(ids.slice(i, i + BATCH));
  const results = await Promise.all(batches.map((batch) => getFixturesByIds(batch).catch(() => [] as FixtureFull[])));
  const full = results.flat().filter((fx) => fx.events != null);

  const { rows, overall } = groupByReferee(full, teamId);
  return { coverage, rows, overall, missing: ids.length - full.length };
}
