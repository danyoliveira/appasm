import type { FixtureLineup } from "./api-football/client";

// Some competitions (the Botola, for one) publish the starting eleven with
// neither a pitch position (`grid`) nor a role (`pos`) per player, so the
// pitch drawing had nobody to place and came out empty. The squad lists
// each player's position, which is enough for an approximate drawing:
// keeper, then defenders, midfielders and forwards, in the order the
// lineup lists them.

const ROW_BY_POSITION: Record<string, number> = {
  Goalkeeper: 1,
  Defender: 2,
  Midfielder: 3,
  Attacker: 4,
};

// More players than this without a known position and the drawing would be
// more guess than lineup — show the plain list instead.
const MAX_UNKNOWN = 2;

export type LineupLayout =
  | { kind: "exact"; lineup: FixtureLineup }
  | { kind: "approximate"; lineup: FixtureLineup }
  | { kind: "listOnly"; lineup: FixtureLineup };

export function layoutLineup(lineup: FixtureLineup, positionById: Map<number, string>): LineupLayout {
  if (lineup.startXI.length > 0 && lineup.startXI.every((p) => p.player.grid)) {
    return { kind: "exact", lineup };
  }

  const rowOf = lineup.startXI.map((p) => ROW_BY_POSITION[positionById.get(p.player.id) ?? ""] ?? null);
  if (rowOf.filter((r) => r == null).length > MAX_UNKNOWN) return { kind: "listOnly", lineup };

  // Exactly one keeper: lineups list the keeper first, so with none known
  // the first player takes the gloves; extra "keepers" can't all be in goal.
  let keeperIndex = rowOf.indexOf(1);
  if (keeperIndex === -1) keeperIndex = 0;
  const rows = rowOf.map((row, i) => (i === keeperIndex ? 1 : row === 1 || row == null ? 3 : row));

  const nextColumn = new Map<number, number>();
  const startXI = lineup.startXI.map((p, i) => {
    const row = rows[i];
    const column = (nextColumn.get(row) ?? 0) + 1;
    nextColumn.set(row, column);
    return { player: { ...p.player, grid: `${row}:${column}` } };
  });

  const count = (row: number) => rows.filter((r) => r === row).length;
  const formation = lineup.formation || [count(2), count(3), count(4)].filter((n) => n > 0).join("-");

  return { kind: "approximate", lineup: { ...lineup, startXI, formation } };
}
