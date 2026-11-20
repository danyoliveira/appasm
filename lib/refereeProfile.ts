import "server-only";
import { getFixturesByIds, getFixtureEvents, getLeagueSeasonFixtures } from "./api-football/cache";
import type { FixtureDetail, FixtureFull } from "./api-football/client";
import { aggregateRefereeStats, findRefereeFixtures, refereeDisplayName, type RefereeStats } from "./referee";

export type RefereeProfile =
  | { status: "unassigned" }
  | { status: "noHistory"; name: string; competition: string }
  | { status: "ok"; name: string; competition: string; stats: RefereeStats };

// Below this many games in the match's own season, the previous season of
// the same competition is added so the averages mean something.
const MIN_GAMES = 5;
const MAX_GAMES = 10;

// The referee of a real (API-Football) fixture and their tendencies in the
// same competition. API-Football can't search by referee, so their games are
// found by scanning the competition's fixtures. Returns null when the data
// can't be fetched at all — the card is bonus information, like the rest of
// the scouting tab.
export async function loadRefereeProfile(fixture: FixtureDetail): Promise<RefereeProfile | null> {
  const rawName = fixture.fixture.referee;
  if (!rawName?.trim()) return { status: "unassigned" };
  const name = refereeDisplayName(rawName);
  const competition = fixture.league.name;

  try {
    const season = fixture.league.season ?? new Date(fixture.fixture.date).getFullYear();
    let games = findRefereeFixtures(
      await getLeagueSeasonFixtures(fixture.league.id, season),
      rawName,
      fixture.fixture.id,
      MAX_GAMES,
    );
    if (games.length < MIN_GAMES) {
      const previous = await getLeagueSeasonFixtures(fixture.league.id, season - 1).catch(() => []);
      games = [...games, ...findRefereeFixtures(previous, rawName, fixture.fixture.id, MAX_GAMES - games.length)];
    }
    if (games.length === 0) return { status: "noHistory", name, competition };

    const full = await getFixturesByIds(games.map((g) => g.fixture.id));
    // Should `ids` ever come back without the events, read them per game
    // (each one cached on its own) rather than show zero cards everywhere.
    const withEvents: FixtureFull[] = await Promise.all(
      full.map(async (fx) =>
        fx.events ? fx : { ...fx, events: await getFixtureEvents(fx.fixture.id).catch(() => []) },
      ),
    );

    const stats = aggregateRefereeStats(withEvents);
    return stats ? { status: "ok", name, competition, stats } : { status: "noHistory", name, competition };
  } catch {
    return null;
  }
}
