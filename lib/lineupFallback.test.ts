import { describe, expect, it } from "vitest";
import { layoutLineup } from "./lineupFallback";
import type { FixtureLineup } from "./api-football/client";

function lineup(players: { id: number; grid?: string }[], formation: string | null = null): FixtureLineup {
  return {
    team: { id: 1, name: "Team", logo: "" },
    coach: { id: 1, name: "Coach", photo: null },
    formation: formation as string,
    startXI: players.map((p) => ({
      player: { id: p.id, name: `P${p.id}`, number: p.id, pos: null, grid: p.grid ?? null },
    })),
    substitutes: [],
  };
}

const ids = Array.from({ length: 11 }, (_, i) => ({ id: i + 1 }));
// 1 keeper, 4 defenders, 4 midfielders, 2 attackers.
const positions = new Map<number, string>([
  [1, "Goalkeeper"],
  [2, "Defender"],
  [3, "Defender"],
  [4, "Defender"],
  [5, "Defender"],
  [6, "Midfielder"],
  [7, "Midfielder"],
  [8, "Midfielder"],
  [9, "Midfielder"],
  [10, "Attacker"],
  [11, "Attacker"],
]);

describe("layoutLineup", () => {
  it("keeps a lineup that already has pitch positions", () => {
    const exact = lineup(ids.map((p, i) => ({ ...p, grid: `1:${i + 1}` })), "4-4-2");
    expect(layoutLineup(exact, new Map()).kind).toBe("exact");
  });

  it("places players by their squad position when the lineup has none", () => {
    const result = layoutLineup(lineup(ids), positions);
    expect(result.kind).toBe("approximate");
    expect(result.lineup.formation).toBe("4-4-2");
    expect(result.lineup.startXI.map((p) => p.player.grid)).toEqual([
      "1:1", "2:1", "2:2", "2:3", "2:4", "3:1", "3:2", "3:3", "3:4", "4:1", "4:2",
    ]);
  });

  it("puts up to two unknown players in midfield", () => {
    const partial = new Map(positions);
    partial.delete(9);
    partial.delete(11);
    const result = layoutLineup(lineup(ids), partial);
    expect(result.kind).toBe("approximate");
    expect(result.lineup.formation).toBe("4-5-1");
  });

  it("falls back to a plain list when too many positions are unknown", () => {
    expect(layoutLineup(lineup(ids), new Map([[1, "Goalkeeper"]])).kind).toBe("listOnly");
  });

  it("makes the first listed player the keeper when none is known", () => {
    const noKeeper = new Map(positions);
    noKeeper.delete(1);
    const result = layoutLineup(lineup(ids), noKeeper);
    expect(result.lineup.startXI[0].player.grid).toBe("1:1");
  });
});
